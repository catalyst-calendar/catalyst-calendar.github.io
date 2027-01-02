import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { busy, check, doneAt, due, graft, latestSlot, news, plist } from '../mac/index-job.mjs'

const at = (text) => new Date(text)
const index = (ticker) => ({ kind: 'index', ticker, index: 'S&P 500', action: 'Addition', date: '2027-01-11' })
const list = (more) => ({ checkedOn: '2027-01-04', checks: { index: '2026-12-31', fda: '2027-01-04' }, events: [], updates: [], quarters: { estimates: [] }, ...more })

test('planned times are 20:00 in New York, in winter and in summer', () => {
  assert.equal(latestSlot(at('2027-01-05T00:59:00Z')).toISOString(), '2027-01-02T01:00:00.000Z') // Monday 19:59: still Friday's
  assert.equal(latestSlot(at('2027-01-05T01:00:00Z')).toISOString(), '2027-01-05T01:00:00.000Z')
  assert.equal(latestSlot(at('2027-07-08T12:00:00Z')).toISOString(), '2027-07-08T00:00:00.000Z')
})

test('a missed time is made up once, and one evening has one check', () => {
  const friday = '2027-01-02T01:00:10Z'
  assert.equal(due(at('2027-01-04T20:00:00Z'), friday), false)
  assert.equal(due(at('2027-01-11T12:00:00Z'), friday), true) // Three times were missed.
  assert.equal(due(at('2027-01-11T12:30:00Z'), '2027-01-11T12:00:00Z'), false)
  assert.match(plist(), /StartInterval<\/key><integer>1800/)
  assert.equal(plist().match(/<key>Weekday/g).length, 3)
})

test('a check that a shutdown cut off is made up, and a busy Mac waits', () => {
  const state = { done: '2027-01-05T01:00:05Z', result: 'started' }
  assert.equal(doneAt(state, at('2027-01-05T02:00:00Z')), undefined)
  assert.equal(doneAt(state, at('2027-01-04T02:00:00Z')), state.done)
  assert.equal(doneAt({ ...state, result: 'ok' }, at('2027-01-05T02:00:00Z')), state.done)
  assert.deepEqual([busy(2, 8, 2), busy(9, 8, 1), busy(2, 8, 4)], [false, true, true])
})

test('only the index part is put on a newer list', () => {
  const vote = { kind: 'vote', ticker: 'NEW', date: '2027-01-08' }
  const theirs = list({ events: [vote, index('OLD')], failed: { index: '2027-01-01', fda: '2027-01-04' } })
  const ours = list({ checks: { index: '2027-01-04' }, events: [index('AAA')], quarters: { estimates: [1] } })
  const both = graft(theirs, ours)
  assert.deepEqual([both.events.map(({ ticker }) => ticker), both.checks, both.failed, both.quarters], [['NEW', 'AAA'], { index: '2027-01-04', fda: '2027-01-04' }, { fda: '2027-01-04' }, { estimates: [1] }])
  assert.deepEqual(news(theirs, ours).map(({ ticker }) => ticker), ['AAA'])
})

/** Real git in temporary folders. npm and the S&P check are replaced. */
function folders(update) {
  const root = mkdtempSync(join(tmpdir(), 'index-job-test-'))
  const git = (folder, ...args) => execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.invalid', ...args], { cwd: join(root, folder), encoding: 'utf8', stdio: 'pipe' })
  const data = (folder) => join(root, folder, 'src/data/fetched.json')
  const save = (folder, value) => writeFileSync(data(folder), `${JSON.stringify(value, null, 1)}\n`)
  git('.', 'init', '--quiet', '--bare', '-b', 'main', 'origin.git')
  git('.', 'clone', '--quiet', 'origin.git', 'github')
  mkdirSync(join(root, 'github/src/data'), { recursive: true })
  save('github', list())
  for (const args of [['checkout', '--quiet', '-B', 'main'], ['add', '.'], ['commit', '--quiet', '-m', 'first'], ['push', '--quiet', 'origin', 'main']]) git('github', ...args)
  git('.', 'clone', '--quiet', 'origin.git', 'mac')
  const ran = []
  const run = (command, ...args) => {
    ran.push([command, ...args].join(' '))
    if (command === 'git') return execFileSync(command, args, { cwd: join(root, 'mac'), encoding: 'utf8', stdio: 'pipe' })
    if (command === 'node') update({ save, git, run: ran })
    if (args.includes(run.broken)) throw new Error('broken')
    return ''
  }
  return { root, run, ran, published: () => JSON.parse(git('origin.git', 'show', 'main:src/data/fetched.json')), commits: () => Number(git('origin.git', 'rev-list', '--count', 'main')) }
}

test('it publishes after the tests, keeps what GitHub published meanwhile, and asks S&P once', () => {
  const vote = { kind: 'vote', ticker: 'GIT', date: '2027-01-08' }
  const { root, run, ran, published, commits } = folders(({ save, git }) => {
    save('mac', list({ checks: { index: '2027-01-04' }, events: [index('AAA')] }))
    save('github', list({ events: [vote] }))
    git('github', 'commit', '--quiet', '-am', 'faster')
    git('github', 'push', '--quiet', 'origin', 'main')
  })
  try {
    assert.deepEqual(check(join(root, 'mac'), { publish: true, run }).found.map(({ ticker }) => ticker), ['AAA'])
    assert.deepEqual([published().events.map(({ ticker }) => ticker), published().checks.index, commits()], [['GIT', 'AAA'], '2027-01-04', 3])
    assert.equal(ran.filter((line) => line.startsWith('node')).length, 1)
    assert.ok(ran.indexOf('npm run test') < ran.findIndex((line) => /^git .*push --quiet/.test(line)))
    assert.ok(!ran.some((line) => /^git .*push --quiet/.test(line) && /force|-f\b|\+/.test(line)))
  } finally {
    rmSync(root, { recursive: true })
  }
})

test('nothing is published after failed tests, without a change, or in a dry run', () => {
  const answer = ({ save }) => save('mac', list({ checks: { index: '2027-01-04' } }))
  for (const [update, broken, publish] of [[answer, 'test', true], [() => {}, '', true], [answer, '', false]]) {
    const { root, run, commits } = folders(update)
    run.broken = broken
    try {
      if (broken) assert.throws(() => check(join(root, 'mac'), { publish, run }), /broken/)
      else check(join(root, 'mac'), { publish, run })
      assert.equal(commits(), 1)
    } finally {
      rmSync(root, { recursive: true })
    }
  }
})

test('a refusal is written on the page', () => {
  const { root, run, published } = folders(({ save }) => {
    save('mac', list({ failed: { index: '2027-01-04' } }))
    throw new Error('exit 1')
  })
  try {
    assert.equal(check(join(root, 'mac'), { publish: true, run }).refused, true)
    assert.deepEqual([published().failed, published().checks.index], [{ index: '2027-01-04' }, '2026-12-31'])
  } finally {
    rmSync(root, { recursive: true })
  }
})
