// Finds scheduled merger votes and estimated IPO lockup ends in the SEC's public search.
// The search is asked for exact wordings, because www.sec.gov does not serve the filings themselves to this script.
const DAY = 864e5
const iso = (time) => new Date(time).toISOString().slice(0, 10)
export const add = (date, days) => iso(Date.parse(date) + days * DAY)
export const spoken = (date) => new Date(date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

/** Asks the SEC slowly and tries again for about 100 seconds when it is busy, waiting twice as long each time. Throws when an answer stays missing, so a gap is never taken for "no events". */
export async function askSec(url, { wait = 400, tries = 8, empty } = {}) {
  for (let turn = 1; ; turn++) {
    await new Promise((done) => setTimeout(done, wait * 2 ** (turn - 1)))
    const response = await fetch(url, { headers: { 'user-agent': 'catalyst-calendar-updater/1.0' }, signal: AbortSignal.timeout(20000) }).catch(() => null)
    if (response?.ok) return response.json()
    if (empty && response?.status === empty) return {}
    if (turn === tries) throw new Error(`No answer from ${new URL(url).host} (${response?.status ?? 'no connection'})`)
  }
}

const weekday = (date) => new Date(date).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })
const isWeekend = (date) => [0, 6].includes(new Date(date).getUTCDay())

/** The days from `from` to `to`, without weekends unless asked for. */
export function days(from, to, { weekends = false } = {}) {
  const list = []
  for (let date = from; date <= to; date = add(date, 1)) if (weekends || !isWeekend(date)) list.push(date)
  return list
}

/** A search for any of the wordings next to any of the dates, such as "postponed to February 18, 2027". "DATE" stands for the date. */
export const anyOf = (wordings, dates) =>
  dates.flatMap((date) => wordings.flatMap((words) => [spoken(date), `${weekday(date)} ${spoken(date)}`].map((day) => `"${words.replace('DATE', day)}"`))).join(' OR ')

/** Finds which dates the filings name with one of the wordings. Asks for a few days together first, because the search does not say which words it found. */
export async function namedDates(ask, wordings, dates, forms, from, to, cik) {
  const found = []
  const size = Math.max(1, Math.floor(35 / wordings.length)) // The search refuses very long questions.
  for (let at = 0; at < dates.length; at += size) {
    const group = dates.slice(at, at + size)
    if (!(await search(ask, anyOf(wordings, group), forms, from, to, cik)).some((row) => row.ticker)) continue
    for (const date of group) for (const row of await search(ask, anyOf(wordings, [date]), forms, from, to, cik)) if (row.ticker) found.push({ ...row, date })
  }
  return found
}

export async function search(ask, words, forms, from, to, cik) {
  const found = []
  for (let start = 0; start < 1000; start += 100) {
    const query = new URLSearchParams({ q: words, ...(forms && { forms }), dateRange: 'custom', startdt: from, enddt: to, ...(cik && { ciks: cik }), ...(start && { from: start }) })
    const { hits } = await ask(`https://efts.sec.gov/LATEST/search-index?${query}`)
    found.push(...hits.hits.map(filing))
    if (start + 100 >= hits.total.value) break
  }
  return found
}

const WORD = (word) => (/^(LLC|LP|PLC|NV|SA|AG|II|III|IV|USA|US|PBC)$/.test(word) ? word : word[0] + word.slice(1).toLowerCase())

/** Company names come as "ADT Inc.  (ADT)  (CIK 0001703056)" and sometimes in capitals. */
function filing({ _id, _source: row }) {
  const [, name, , tickers] = row.display_names[0].match(/^(.*?)\s*(\(([^()]*)\)\s*)?\(CIK/) ?? []
  const [accession, file] = _id.split(':')
  const clean = (name ?? '').replace(/\s*\/[A-Z]{2}\/?\s*/g, ' ').trim()
  return {
    cik: row.ciks[0],
    ticker: tickers?.split(',')[0].trim() ?? '',
    name: clean === clean.toUpperCase() ? clean.replace(/[A-Z]+/g, WORD) : clean,
    filed: row.file_date,
    accession,
    items: row.items ?? [],
    source: `https://www.sec.gov/Archives/edgar/data/${Number(row.ciks[0])}/${accession.replaceAll('-', '')}/${file}`,
  }
}

const MOVED = ['postponed to DATE', 'postponed until DATE', 'adjourned to DATE', 'adjourned until DATE', 'rescheduled to DATE', 'rescheduled for DATE', 'now scheduled for DATE']
const NOTICES = '8-K,DEFA14A,DEFR14A,6-K'

/** Looks in later filings for a postponed meeting and its new date. */
export async function movedMeeting(ask, { cik, filed, date }, today) {
  const later = []
  // The search has no working OR next to other words, so each wording is asked on its own.
  for (const words of ['"adjourned to"', '"postponed"']) later.push(...(await search(ask, `"special meeting" ${words}`, NOTICES, add(filed, 1), today, cik)))
  if (!later.length) return {}
  const rows = (await namedDates(ask, MOVED, days(add(date, 1), add(today, 120)), NOTICES, add(filed, 1), today, cik)).sort((a, b) => b.filed.localeCompare(a.filed))
  const newest = rows.filter((row) => row.filed === rows[0].filed)
  if (newest.length && newest.every((row) => row.date === newest[0].date)) return { date: newest[0].date, was: date, notice: newest[0].source, noticeFiled: newest[0].filed }
  const last = later.sort((a, b) => b.filed.localeCompare(a.filed))[0]
  return { doubt: newest.length ? 'A later filing names more than one new meeting date.' : 'A later filing talks about moving the meeting.', notice: last.source, noticeFiled: last.filed }
}

const HEARING = ['Final Order is expected to be held on DATE', 'Final Order is scheduled to be held on DATE', 'Final Order will be held on DATE', 'hearing is expected to be held on DATE', 'hearing is scheduled to be held on DATE', 'hearing will be held on DATE', 'hearing to be held on DATE']
const MEETING = ['meeting on DATE', 'meeting to be held on DATE', 'meeting will be held on DATE', 'be held on DATE']

/** A Canadian deal also needs a court hearing a few days after the vote. When the filing's "held on" date is that hearing, looks for the day of the meeting itself. */
async function notTheHearing(ask, { cik, filed, date }, today) {
  if (!(await search(ask, anyOf(HEARING, [date]), 'DEFM14A,DEFM14C', filed, filed, cik)).length) return {}
  const rows = await namedDates(ask, MEETING, days(add(date, -21), add(date, -1)), `DEFM14A,DEFM14C,${NOTICES}`, filed, today, cik)
  const named = new Set(rows.map((row) => row.date))
  return named.size === 1 ? { date: rows[0].date } : { doubt: 'This may be the day of the court hearing and not of the vote.' }
}

/** Votes on the dates that merger filings name with the words "held on". `before` holds the last list, so a meeting that was moved long ago is not lost. */
export async function findVotes(today, { ask = askSec, ahead = 75, before = [] } = {}) {
  const votes = new Map()
  // A meeting can be adjourned on its own day, so the last two weeks are looked at too.
  for (const date of days(add(today, -14), add(today, ahead))) {
    for (const row of await search(ask, `"held on ${spoken(date)}"`, 'DEFM14A,DEFM14C', add(today, -150), today)) {
      if (!row.ticker) continue
      const vote = votes.get(row.cik)
      if (vote) vote.dates.add(date)
      else votes.set(row.cik, { ...row, dates: new Set([date]) })
    }
  }
  if (!votes.size) throw new Error('No merger votes found, which is not believable')
  for (const { kind, cik, was, date, ticker, name, filed, source } of before) {
    if (kind === 'vote' && cik && date >= today && !votes.has(cik)) votes.set(cik, { cik, ticker, name, filed, source, dates: new Set([was ?? date]) })
  }
  const events = []
  for (const { cik, ticker, name, filed, source, dates } of votes.values()) {
    // A filing can name an earlier meeting too, so the last date of the upcoming ones counts only when it is alone.
    const upcoming = [...dates].filter((date) => date >= today)
    const first = upcoming[0] ?? [...dates].at(-1)
    const meeting = await notTheHearing(ask, { cik, filed, date: first }, today)
    const date = meeting.date ?? first
    const moved = await movedMeeting(ask, { cik, filed, date }, today)
    const doubt = moved.doubt ?? meeting.doubt ?? (!moved.date && upcoming.length > 1 ? 'The filing names more than one meeting date.' : undefined)
    const event = { kind: 'vote', cik, ticker, name, filed, source, date, ...moved, ...(doubt && { doubt }) }
    if (event.date >= today) events.push(event)
  }
  return events
}

const BLANK_CHECK = '6770'

/** New stocks whose prospectus has a 180-day lockup. The date is counted from the prospectus and is an estimate. */
export async function findLockups(today, { ask = askSec } = {}) {
  const first = new Map()
  for (const row of await search(ask, '"lock-up" "180 days" "initial public offering"', '424B4', add(today, -182), today)) {
    if (row.ticker && !(first.get(row.cik)?.filed <= row.filed)) first.set(row.cik, row)
  }
  if (!first.size) throw new Error('No prospectuses found, which is not believable')
  const events = []
  for (const { cik, accession: _, items: __, ...row } of first.values()) {
    // The 180 days start at the pricing, which is usually the day before the filing.
    const date = add(row.filed, 179)
    if (date < today) continue
    const company = await ask(`https://data.sec.gov/submissions/CIK${cik}.json`)
    if (company.sic === BLANK_CHECK || /\bacquisition corp/i.test(row.name)) continue
    // A stock is registered for trading (form 8-A) just before its first sale. Later offerings have no such form.
    const { form, filingDate } = company.filings.recent
    const listed = form.some((name, at) => name.startsWith('8-A12B') && filingDate[at] <= row.filed && filingDate[at] >= add(row.filed, -21))
    if (listed) events.push({ kind: 'lockup', ...row, date })
  }
  return events
}

/** Remembers when each event was first seen and notes a changed date. */
export function merge(before, found, today) {
  // A new company has no ticker at first, so a spin-off is known by its SEC number.
  const key = (event) => `${event.kind}:${event.kind === 'spinoff' ? event.cik : event.ticker}${event.kind === 'fda' || event.kind === 'index' ? `:${event.date}${event.index ?? ''}` : ''}`
  const old = new Map(before.map((event) => [key(event), event]))
  return found
    .map((event) => {
      const known = old.get(key(event))
      const from = known ? known.date !== event.date && known.date !== 'conditional' && known.date : event.was
      const moved = from ? { movedFrom: from, movedOn: today } : known?.movedFrom && { movedFrom: known.movedFrom, movedOn: known.movedOn }
      return { ...event, firstSeen: known?.firstSeen ?? today, ...moved }
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.ticker.localeCompare(b.ticker))
}
