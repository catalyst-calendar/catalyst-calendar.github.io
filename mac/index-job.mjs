// Reads the S&P index news on this Mac, because S&P refuses GitHub's servers, and publishes the result. No AI, no keys.
//   node mac/index-job.mjs install     copies the repository into its own folder and starts the timer
//   node mac/index-job.mjs status      shows the timer, the last run and the log
//   node mac/index-job.mjs uninstall   stops the timer and removes its copy
//   node mac/index-job.mjs dry-run     does one check and shows what would be published, without publishing
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { lookup } from 'node:dns/promises'
import { availableParallelism, homedir, loadavg, tmpdir, uptime } from 'node:os'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const LABEL = 'com.catalyst-calendar.index'
const REMOTE = 'https://github.com/catalyst-calendar/catalyst-calendar.github.io.git'
const HOME = join(homedir(), 'Library/Application Support/catalyst-calendar-index')
const REPO = join(HOME, 'repo')
const STATE = join(HOME, 'state.json')
const LOG = join(HOME, 'job.log')
const PLIST = join(homedir(), 'Library/LaunchAgents', `${LABEL}.plist`)
const DAYS = [1, 3, 5] // Monday, Wednesday and Friday
const HOUR = 20 // in New York
const DATA = 'src/data/fetched.json'
// The sign-in of the gh tool renews itself. A password that the Mac saved for git can be out of date.
const PUSH = ['-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential', 'push', '--quiet', 'origin', 'main']

/** The latest planned time that is not after `now`. New York's clock changes are taken from the system. */
export function latestSlot(now) {
  const clock = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', hourCycle: 'h23' })
  for (let back = 0; back < 8; back++) {
    const ny = Object.fromEntries(clock.formatToParts(new Date(now.valueOf() - back * 864e5)).map(({ type, value }) => [type, Number(value)]))
    if (!DAYS.includes(new Date(Date.UTC(ny.year, ny.month - 1, ny.day)).getUTCDay())) continue
    // New York is 4 or 5 hours behind UTC.
    const slot = [4, 5].map((gap) => new Date(Date.UTC(ny.year, ny.month - 1, ny.day, HOUR + gap))).find((time) => clock.formatToParts(time).find(({ type }) => type === 'hour').value === String(HOUR))
    if (slot <= now) return slot
  }
}

/** Every planned time is used once, also when several were missed. */
export const due = (now, done) => !done || new Date(done) < latestSlot(now)

/** When the last check counts from. One that a shutdown cut off did not count. */
export const doneAt = ({ done, result }, bootedAt) => (result === 'started' && new Date(done) < bootedAt ? undefined : done)

/** True when the Mac should not start heavy work yet, for example just after it was turned on. Memory pressure 4 is critical. */
export const busy = (load, cores, pressure) => pressure >= 4 || load > cores

/** Puts our index results on top of a newer list, so that nothing else from that list is lost. */
export function graft(theirs, ours) {
  const isIndex = ({ kind }) => kind === 'index'
  const { index: _, ...failed } = theirs.failed ?? {}
  return {
    ...theirs,
    checkedOn: [theirs.checkedOn, ours.checkedOn].sort().at(-1),
    checks: { ...theirs.checks, index: ours.checks.index },
    events: [...theirs.events.filter((event) => !isIndex(event)), ...ours.events.filter(isIndex)].sort((a, b) => a.date.localeCompare(b.date) || a.ticker.localeCompare(b.ticker)),
    updates: [...theirs.updates.filter(({ category }) => category !== 'index'), ...ours.updates.filter(({ category }) => category === 'index')],
    failed: { ...failed, ...(ours.failed?.index && { index: ours.failed.index }) },
    quarters: ours.quarters,
  }
}

/** The index changes that the older list did not have. */
export function news(before, after) {
  const key = (event) => `${event.ticker}:${event.index}:${event.action}:${event.date}`
  const old = new Set(before.events.filter(({ kind }) => kind === 'index').map(key))
  return after.events.filter((event) => event.kind === 'index' && !old.has(key(event)))
}

const read = (file, other) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : other)
const call = (repo) => (command, ...args) => execFileSync(command, args, { cwd: repo, encoding: 'utf8', stdio: 'pipe', timeout: 600000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } })
const log = (text) => {
  console.log(text)
  mkdirSync(HOME, { recursive: true })
  const lines = existsSync(LOG) ? readFileSync(LOG, 'utf8').trim().split('\n').slice(-199) : []
  writeFileSync(LOG, `${[...lines, `${new Date().toISOString()} ${text}`].join('\n')}\n`)
}
const notify = (text) => {
  try {
    execFileSync('osascript', ['-e', 'on run argv', '-e', 'display notification (item 1 of argv) with title "Catalyst Calendar"', '-e', 'end run', text])
  } catch {
    log('The notification could not be shown.')
  }
}

/** One check. Publishes only after the tests and the build pass. */
export function check(repo, { publish, run = call(repo) }) {
  const file = join(repo, DATA)
  const newest = () => {
    run('git', 'fetch', '--quiet', 'origin', 'main')
    run('git', 'checkout', '--quiet', '--force', '-B', 'main', 'origin/main')
  }
  const verify = () => {
    for (const script of ['lint', 'test', 'build']) run('npm', 'run', script)
  }
  if (publish) newest()
  const before = read(file)
  run('npm', 'ci', '--no-audit', '--no-fund')
  try {
    run('node', 'scripts/update.mjs', 'index')
  } catch (error) {
    // When S&P does not answer, the update writes that down and stops with an error. Anything else is a real one.
    if (!read(file).failed?.index) throw error
  }
  const ours = read(file)
  const result = { refused: !!ours.failed?.index, found: news(before, ours), changed: run('git', 'diff', '--name-only', '--', DATA).trim() !== '' }
  if (publish && !result.changed) return result
  verify()
  if (!publish) return { ...result, diff: run('git', 'diff', '--', DATA) }
  const commit = () => {
    run('git', 'add', DATA)
    run('git', '-c', 'user.name=Catalyst Calendar', '-c', 'user.email=noreply@catalyst-calendar.invalid', 'commit', '--quiet', '-m', result.refused ? 'Note that S&P did not answer' : 'Check S&P index news')
  }
  commit()
  try {
    run('git', ...PUSH)
  } catch {
    // GitHub's own update was faster. Takes its list once, without asking S&P again. Never forces a push.
    newest()
    writeFileSync(file, `${JSON.stringify(graft(read(file), ours), null, 1)}\n`)
    run('npm', 'ci', '--no-audit', '--no-fund')
    verify()
    commit()
    run('git', ...PUSH)
  }
  return result
}

async function ifDue() {
  const now = new Date()
  const state = read(STATE, {})
  if (!due(now, doneAt(state, new Date(now - uptime() * 1000)))) return
  // The timer looks again in half an hour.
  if (busy(loadavg()[0], availableParallelism(), Number(quietly('/usr/sbin/sysctl', '-n', 'kern.memorystatus_vm_pressure_level')) || 1)) return
  try {
    await Promise.all([lookup('github.com'), lookup('press.spglobal.com')])
  } catch {
    return // Offline. The timer looks again in half an hour.
  }
  // Written down first, so that a failure waits for the next planned time too.
  const save = (more) => writeFileSync(STATE, `${JSON.stringify({ ...state, done: now.toISOString(), ...more }, null, 1)}\n`)
  save({ result: 'started' })
  let failure
  try {
    const { refused, found, changed } = check(REPO, { publish: true })
    if (refused) failure = 'S&P did not answer. The page says so.'
    else log(`Checked. ${found.length} new changes. ${changed ? 'Published.' : 'Nothing to publish.'}`)
    const slot = latestSlot(now)
    const late = now - slot > 15 * 60000 ? `Caught up on the ${slot.toLocaleString('en-US', { weekday: 'short', hour: 'numeric', minute: '2-digit' })} check. ` : ''
    if (!refused) notify(`${late}${found.length ? 'New S&P index changes: ' : 'S&P index news checked. Nothing new.'}${found.map(({ ticker, action, index }) => `${ticker} ${action === 'Addition' ? 'joins' : 'leaves'} ${index}`).join(', ')}`)
  } catch (error) {
    failure = `Failed: ${String(error.stderr || error.message).trim().split('\n').slice(-3).join(' ')}`
  }
  const failures = failure ? (state.failures ?? 0) + 1 : 0
  if (failure) log(failure)
  save({ result: failure ?? 'ok', failures })
  if (failure) notify(`The S&P index check did not work${failures > 1 ? `, ${failures} times in a row` : ''}. ${failure}`)
}

/** The settings of the timer. It starts at the planned time, and looks every half hour for a missed one. */
export function plist(now = new Date()) {
  const text = (value) => `<string>${value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')}</string>`
  const slots = [...new Set(Array.from({ length: 7 }, (_, at) => latestSlot(new Date(now.valueOf() + at * 864e5)).valueOf()))].slice(-3).map((time) => new Date(time))
  const times = slots.map((slot) => `<dict><key>Weekday</key><integer>${slot.getDay()}</integer><key>Hour</key><integer>${slot.getHours()}</integer><key>Minute</key><integer>${slot.getMinutes()}</integer></dict>`)
  const path = [dirname(process.execPath), join(homedir(), '.local/bin'), '/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin'].join(':')
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key>${text(LABEL)}
<key>ProgramArguments</key><array>${[process.execPath, join(REPO, 'mac/index-job.mjs'), 'if-due'].map(text).join('')}</array>
<key>EnvironmentVariables</key><dict><key>PATH</key>${text(path)}</dict>
<key>StartCalendarInterval</key><array>${times.join('')}</array>
<key>StartInterval</key><integer>1800</integer>
<key>RunAtLoad</key><true/>
<key>StandardOutPath</key>${text('/dev/null')}
<key>StandardErrorPath</key>${text(join(HOME, 'error.log'))}
</dict></plist>
`
}

const domain = `gui/${process.getuid?.()}`
const quietly = (...args) => {
  try {
    return execFileSync(args[0], args.slice(1), { encoding: 'utf8', stdio: 'pipe' })
  } catch {
    return ''
  }
}
const commands = {
  'if-due': ifDue,
  'show-config': () => console.log(plist()),
  install() {
    mkdirSync(HOME, { recursive: true })
    if (!existsSync(REPO)) execFileSync('git', ['clone', '--quiet', REMOTE, REPO], { stdio: 'inherit' })
    call(REPO)('git', 'fetch', '--quiet', 'origin', 'main')
    call(REPO)('git', 'checkout', '--quiet', '--force', '-B', 'main', 'origin/main')
    // The timer has fewer folders to look in than a terminal, so its sign-in is tried the same way.
    const path = plist().match(/<key>PATH<\/key><string>([^<]*)/)[1]
    execFileSync('git', [...PUSH.slice(0, 4), 'push', '--dry-run', '--quiet', 'origin', 'HEAD:refs/heads/sign-in-test'], { cwd: REPO, stdio: 'pipe', env: { HOME: homedir(), USER: process.env.USER, PATH: path, GIT_TERMINAL_PROMPT: '0' } })
    if (!existsSync(join(REPO, 'mac/index-job.mjs'))) throw new Error('This job is not on main yet. Publish it first.')
    // The first check is at the next planned time, not now.
    if (!existsSync(STATE)) writeFileSync(STATE, `${JSON.stringify({ done: new Date().toISOString(), result: 'installed', failures: 0 })}\n`)
    mkdirSync(dirname(PLIST), { recursive: true })
    writeFileSync(PLIST, plist())
    quietly('launchctl', 'bootout', `${domain}/${LABEL}`)
    execFileSync('launchctl', ['bootstrap', domain, PLIST], { stdio: 'inherit' })
    log('Installed.')
  },
  status() {
    console.log(quietly('launchctl', 'print', `${domain}/${LABEL}`) ? 'The timer is on.' : 'The timer is off.')
    console.log(`Latest planned time: ${latestSlot(new Date()).toLocaleString()}`)
    console.log('Last run:', read(STATE, 'none'))
    if (existsSync(LOG)) console.log(readFileSync(LOG, 'utf8').trim().split('\n').slice(-10).join('\n'))
  },
  uninstall() {
    quietly('launchctl', 'bootout', `${domain}/${LABEL}`)
    rmSync(PLIST, { force: true })
    rmSync(HOME, { recursive: true, force: true })
    console.log('The timer, its copy of the repository and its log are gone.')
  },
  'dry-run'() {
    // A copy of the branch this file is on, in a temporary folder, so that it can be tried before it is published.
    const copy = mkdtempSync(join(tmpdir(), 'catalyst-index-'))
    try {
      execFileSync('git', ['clone', '--quiet', '--no-hardlinks', join(import.meta.dirname, '..'), copy], { stdio: 'inherit' })
      const { refused, found, changed, diff } = check(copy, { publish: false })
      console.log(refused ? 'S&P did not answer.' : `S&P answered. ${found.length} new changes.`)
      for (const { ticker, name, action, index, date } of found) console.log(`  ${date} ${name} (${ticker}): ${action}, ${index}`)
      console.log(`Lint, tests and build passed. ${changed ? `This would be published:\n${diff}` : 'Nothing would be published, because nothing changed.'}`)
    } finally {
      rmSync(copy, { recursive: true, force: true })
    }
  },
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const command = commands[process.argv[2]]
  if (!command) console.error(`Use one of: ${Object.keys(commands).join(', ')}`)
  else await command()
}
