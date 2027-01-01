// Rechecks the researched events against public sources, and finds new ones. Plain word searches: no AI, no keys.
// Each function returns `events` (new ones) and `updates` (notes on researched ones):
// "moved" has a new date, "check" is a doubt, "done" is a decision or a finished deal, "ok" was confirmed, "unconfirmed" was not found.
import { add, anyOf, askSec, days, movedMeeting, namedDates, search, spoken } from './sec.mjs'

/** The researched list was checked by hand on this day, so only later filings are news. */
export const SNAPSHOT = '2026-12-30'
const latest = (rows) => [...rows].sort((a, b) => b.filed.localeCompare(a.filed))[0]
const note = (event, ticker, state, text, row) => ({ id: event.id, ticker, state, text, ...(row && { source: row.source, filed: row.filed }) })
const each = (known, type) => known.filter((event) => event.type === type).flatMap((event) => event.companies.map(({ ticker, detail }) => ({ event, ticker, detail })))

/** Looks up a company's SEC number once and remembers it. Companies that do not file with the SEC get null. */
export async function cikOf(ask, ciks, ticker) {
  if (!(ticker in ciks)) {
    const { hits } = await ask(`https://efts.sec.gov/LATEST/search-index?keysTyped=${encodeURIComponent(ticker)}`)
    const row = hits.hits.find(({ _source }) => _source.tickers?.split(',').some((name) => name.trim() === ticker))
    ciks[ticker] = row ? row._id.padStart(10, '0') : null
  }
  return ciks[ticker]
}

/** Researched deals: moved meetings that the vote search did not see, and closed or ended deals. */
export async function recheckDeals(known, votes, today, { ask = askSec, ciks = {} } = {}) {
  const updates = []
  const deals = each(known, 'deal')
  for (const { event, ticker } of deals) {
    const vote = votes.find((vote) => vote.ticker === ticker && [vote.was, vote.date].includes(event.date))
    if (!vote && event.date < add(today, -14)) continue
    const cik = vote?.cik ?? (await cikOf(ask, ciks, ticker))
    if (!cik) continue
    const filed = vote?.filed ?? add(SNAPSHOT, -14)
    const later = await search(ask, '"merger agreement"', '8-K', add(filed, 1), today, cik)
    const closed = latest(later.filter((row) => row.items.includes('2.01')))
    const ended = latest(later.filter((row) => row.items.includes('1.02')))
    if (closed) updates.push(note(event, ticker, 'done', `An 8-K filed ${closed.filed} reports a completed deal.`, closed))
    else if (ended) updates.push(note(event, ticker, 'check', `An 8-K filed ${ended.filed} reports an ended agreement. Read whether it is the merger agreement.`, ended))
    else if (!vote) {
      const moved = await movedMeeting(ask, { cik, filed, date: event.date }, today)
      const alone = deals.filter((deal) => deal.ticker === ticker).length === 1 && event.companies.length === 1
      const row = { source: moved.notice, filed: moved.noticeFiled }
      if (moved.date && alone) updates.push({ ...note(event, ticker, 'moved', `A filing of ${row.filed} moved the meeting.`, row), date: moved.date })
      else if (moved.date || moved.doubt) updates.push(note(event, ticker, 'check', moved.doubt ?? `A filing of ${row.filed} names ${moved.date} as a new meeting date.`, row))
    }
  }
  return updates
}

const GOAL = ['goal date of DATE', 'action date of DATE', 'PDUFA date of DATE']
const GOAL_MOVED = ['goal date to DATE', 'action date to DATE', 'PDUFA date to DATE']
const APPROVED = '"FDA approves" OR "FDA approved" OR "FDA has approved" OR "FDA approval of" OR "approved by the FDA"'
const REPORTS = '8-K,10-Q,10-K,6-K,20-F'
const DRUG = /^(?:Oral )?([\w-]{5,})/

/** New approvals in openFDA, which has no goal dates and no gene or cell therapies. */
async function approvals(ask, today) {
  const from = add(today, -45) > SNAPSHOT ? add(today, -45) : SNAPSHOT
  const range = `[${from}+TO+${today}]`.replaceAll('-', '')
  // openFDA answers "not found" when there is no approval in the range.
  const { results = [] } = await ask(`https://api.fda.gov/drug/drugsfda.json?search=submissions.submission_status_date:${range}&limit=1000`, { empty: 404 })
  return results.flatMap((drug) => {
    const names = (drug.products ?? []).flatMap((product) => [product.brand_name, ...(product.active_ingredients ?? []).map(({ name }) => name)]).join(' ').toLowerCase()
    return (drug.submissions ?? [])
      .filter((row) => row.submission_status === 'AP' && (row.submission_type === 'ORIG' || row.submission_class_code === 'EFFICACY') && row.submission_status_date >= from.replaceAll('-', ''))
      .map((row) => ({ names, filed: row.submission_status_date.replace(/(....)(..)(..)/, '$1-$2-$3'), source: `https://www.accessdata.fda.gov/scripts/cder/daf/index.cfm?event=overview.process&ApplNo=${drug.application_number.replace(/\D/g, '')}` }))
  })
}

/** FDA goal dates that companies name in their own filings, and decisions. */
export async function checkFda(known, today, { ask = askSec, ciks = {}, ahead = 155 } = {}) {
  const updates = []
  const open = each(known, 'fda').filter(({ event }) => event.date >= today)
  const from = add(today, -330)
  const named = []
  for (const date of days(today, add(today, ahead), { weekends: true })) {
    for (const row of await search(ask, anyOf(GOAL, [date]), REPORTS, from, today)) if (row.ticker) named.push({ ...row, date })
  }
  if (!named.length) throw new Error('No FDA dates found, which is not believable')
  const approved = await approvals(ask, today)
  const recent = add(today, -30) > SNAPSHOT ? add(today, -30) : add(SNAPSHOT, 1)
  const decided = []
  for (const words of ['"complete response letter"', '"FDA has approved"', '"approved by the FDA"']) {
    for (const row of await search(ask, words, '8-K,6-K', recent, today)) if (!row.items.includes('2.02')) decided.push({ ...row, words })
  }
  /** What the company said after it last named this date: another date, or a quarterly report without it. */
  const afterwards = async ({ cik, date, filed }) => {
    const firstNamed = (other) => named.filter((row) => row.cik === cik && row.date === other).map((row) => row.filed).sort()[0]
    const newer = latest(named.filter((row) => row.cik === cik && row.date !== date && firstNamed(row.date) > filed))
    if (newer) return { text: `A later filing, of ${newer.filed}, names ${newer.date}.`, row: newer }
    const report = latest(await search(ask, 'FDA', '10-Q,10-K,20-F', add(filed, 1), today, cik))
    return report && { text: `The company named this date in a filing of ${filed}, but not in its report of ${report.filed}.`, row: report }
  }
  for (const { event, ticker, detail } of open) {
    const drug = detail?.match(DRUG)?.[1]
    const yes = drug && approved.find(({ names }) => names.includes(drug.toLowerCase()))
    if (yes) {
      updates.push(note(event, ticker, 'done', `openFDA lists an approval for ${drug} on ${yes.filed}. Read whether it is this use.`, yes))
      continue
    }
    const cik = named.find((row) => row.ticker === ticker)?.cik ?? (await cikOf(ask, ciks, ticker))
    if (!cik) {
      updates.push(note(event, ticker, 'unconfirmed', 'This company does not file with the SEC, so the date was not rechecked.'))
      continue
    }
    let news
    // Result reports repeat old approvals, so they do not count.
    for (const words of drug ? new Set(decided.filter((row) => row.cik === cik).map((row) => row.words)) : []) {
      news ??= latest((await search(ask, `"${drug}" ${words}`, '8-K,6-K', recent, today, cik)).filter((row) => !row.items.includes('2.02')))
    }
    if (news) {
      updates.push(note(event, ticker, 'check', `A filing of ${news.filed} talks about an FDA decision.`, news))
      continue
    }
    const others = open.filter((other) => other.ticker === ticker && other.event !== event)
    const different = named.filter((row) => row.cik === cik && row.date !== event.date && !others.some((other) => other.event.date === row.date))
    const moved = different.length ? latest(await namedDates(ask, GOAL_MOVED, [...new Set(different.map((row) => row.date))], REPORTS, from, today, cik)) : undefined
    const same = latest(named.filter((row) => row.cik === cik && row.date === event.date)) ?? latest(await search(ask, `PDUFA "${spoken(event.date)}"`, '', from, today, cik))
    if (moved && !others.length && !(same?.filed > moved.filed)) updates.push({ ...note(event, ticker, 'moved', `A filing of ${moved.filed} moved the FDA date.`, moved), date: moved.date })
    else if (same) {
      const later = await afterwards({ cik, date: event.date, filed: same.filed })
      updates.push(later ? note(event, ticker, 'check', later.text, later.row) : note(event, ticker, 'ok', `The company named this date in a filing of ${same.filed}.`, same))
    } else if (different.length) updates.push(note(event, ticker, 'check', `A filing of ${latest(different).filed} names ${latest(different).date}, not this date.`, latest(different)))
    else updates.push(note(event, ticker, 'unconfirmed', 'This date was not found in the company\'s SEC filings.'))
  }
  // A date that only a partner names is still a date, so the text says to check whose drug it is.
  const events = new Map()
  for (const { cik, ticker, name, filed, source, date } of named.sort((a, b) => a.filed.localeCompare(b.filed))) {
    const researched = open.some((item) => item.ticker === ticker && (item.event.date === date || updates.some((update) => update.id === item.event.id && update.date === date)))
    if (!researched) events.set(`${ticker}:${date}`, { kind: 'fda', cik, ticker, name, filed, source, date })
  }
  for (const [key, event] of events) {
    const later = await afterwards(event)
    // A researched date that the company first named after this one has replaced it.
    const newer = updates.find((update) => update.state === 'ok' && update.ticker === event.ticker && update.filed > event.filed)
    const date = newer && open.find((item) => item.event.id === newer.id).event.date
    if (date && !(await search(ask, `PDUFA "${spoken(date)}"`, '', from, event.filed, event.cik)).length) {
      events.delete(key)
      continue
    }
    // A date that the company itself replaced is not an event any more.
    if (later?.row.date) events.delete(key)
    else if (later) {
      // Decisions can come months early. The company may have other drugs, so this stays a doubt.
      const approval = latest(await search(ask, APPROVED, '8-K,6-K', add(event.filed, 1), today, event.cik))
      event.doubt = approval ? `${later.text} A filing of ${approval.filed} talks about an FDA approval, so this may be decided already.` : later.text
      if (approval) Object.assign(event, { notice: approval.source, noticeFiled: approval.filed })
    }
  }
  return { events: [...events.values()], updates }
}

const RECORD = ['of record on DATE', 'of record as of DATE', 'business on DATE', 'record date of DATE']

/** Shares trade without a dividend from its record date on, so the record date in a filing is the ex-dividend date. */
export async function checkDividends(known, today, { ask = askSec, ciks = {}, ahead = 60 } = {}) {
  const updates = []
  for (const { event, ticker } of each(known, 'dividend')) {
    if (event.date < today) continue
    const cik = await cikOf(ask, ciks, ticker)
    const from = add(event.date, -150)
    const same = cik && latest(await search(ask, `dividend "${spoken(event.date)}"`, REPORTS, from, today, cik))
    if (same) updates.push(note(event, ticker, 'ok', `${ticker}: a filing of ${same.filed} names this date.`, same))
    else {
      const other = cik && latest(await namedDates(ask, RECORD, days(add(event.date, -14), add(event.date, 14)).filter((date) => date > today), '8-K', from, today, cik))
      if (other) updates.push(note(event, ticker, 'check', `${ticker}: a filing of ${other.filed} names ${other.date} as a record date.`, other))
      else updates.push(note(event, ticker, 'unconfirmed', `${ticker}: this date was not found in SEC filings.`))
    }
  }
  const since = add(today, -75)
  // "Of" keeps out filings that only say there is no special dividend.
  const special = await search(ask, '"special dividend of" OR "special cash dividend of"', '8-K', since, today)
  if (!special.length) throw new Error('No special dividends found, which is not believable')
  const filings = new Set(special.map((row) => row.accession))
  const regular = new Set((await search(ask, '"quarterly dividend" OR "quarterly cash dividend" OR "regular dividend" OR "base dividend"', '8-K', since, today)).map((row) => row.accession))
  const dates = new Map()
  for (const date of days(today, add(today, ahead))) {
    for (const row of await search(ask, anyOf(RECORD, [date]), '8-K', since, today)) {
      if (!row.ticker || !filings.has(row.accession)) continue
      const event = { kind: 'dividend', cik: row.cik, ticker: row.ticker, name: row.name, filed: row.filed, source: row.source, date, ...(regular.has(row.accession) && { doubt: 'The filing has a regular dividend too, so read which one this date is for.' }) }
      const old = dates.get(row.ticker)
      if (!old || old.filed < row.filed) dates.set(row.ticker, event)
      else if (old.date !== date && old.filed === row.filed) old.doubt = 'The filing names more than one record date.'
    }
  }
  return { events: [...dates.values()], updates }
}

const TENDER = ['DATE unless the offer', 'DATE unless extended']
const BILLIONS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 75, 100]

/** Offers to buy back shares by a set day, large new programs, and newer filings on the researched ones. */
export async function checkBuybacks(known, today, { ask = askSec, ciks = {}, ahead = 75 } = {}) {
  const updates = []
  for (const { event, ticker } of each(known, 'buyback')) {
    const cik = await cikOf(ask, ciks, ticker)
    if (!cik) continue
    const stopped = latest(await search(ask, '"suspended share repurchases" OR "suspended our share repurchase program" OR "suspended its share repurchase program" OR "suspend share repurchases"', REPORTS, add(SNAPSHOT, 1), today, cik))
    const newer = latest(await search(ask, '"repurchase program" OR "repurchase authorization"', REPORTS, add(SNAPSHOT, 1), today, cik))
    if (stopped) updates.push(note(event, ticker, 'check', `A filing of ${stopped.filed} talks about suspended buybacks.`, stopped))
    else if (newer) updates.push(note(event, ticker, 'ok', `A filing of ${newer.filed} has newer buyback figures than the ones shown here.`, newer))
    else updates.push(note(event, ticker, 'unconfirmed', `No newer filing on this buyback since ${SNAPSHOT}.`))
  }
  const events = new Map()
  // The search adds amendments by itself. Asking for them by name leaves the first filings out.
  const offers = await namedDates(ask, TENDER, days(today, add(today, ahead)), 'SC TO-I', add(today, -90), today)
  for (const { cik, ticker, name, filed, source, date } of offers) {
    const old = events.get(ticker)
    if (!old || old.filed < filed) events.set(ticker, { kind: 'tender', cik, ticker, name, filed, source, date })
    else if (old.date !== date && old.filed === filed) old.doubt = 'The filing names more than one end date.'
  }
  for (const stock of ['share', 'stock']) {
    for (const words of ['new', 'additional']) {
      const wordings = BILLIONS.map((size) => `"${words} $${size} billion ${stock} repurchase"`).join(' OR ')
      for (const { cik, ticker, name, filed, source } of await search(ask, wordings, '8-K', add(today, -30), today)) {
        if (ticker && !events.has(`new:${ticker}`)) events.set(`new:${ticker}`, { kind: 'buyback', cik, ticker, name, filed, source, date: 'conditional' })
      }
    }
  }
  return { events: [...events.values()], updates }
}

/** Compares researched lockups with the SEC filing day and looks for early releases. */
export async function recheckLockups(known, found, today, { ask = askSec, ciks = {} } = {}) {
  const updates = []
  const released = await search(ask, '"waiving a lock-up restriction" OR "waive the lock-up" OR "waived the lock-up" OR "early release of the lock-up" OR "release of lock-up" OR "lock-up release"', '8-K,424B3,424B4,424B5,6-K', add(today, -45), today)
  const lockups = each(known, 'lockup').filter(({ event }) => event.date >= today && event.date !== 'conditional')
  for (const { event, ticker, detail = '' } of lockups) {
    const early = latest(released.filter((row) => row.ticker === ticker && row.filed > SNAPSHOT))
    if (early) {
      updates.push(note(event, ticker, 'check', `${ticker}: a filing of ${early.filed} talks about an early lockup release.`, early))
      continue
    }
    const staged = /stage|earlier of|12[- ]month|280th|340th/i.test(`${event.title} ${detail}`)
    let listed = found.find((row) => row.ticker === ticker)
    if (!listed && !staged) {
      const cik = await cikOf(ask, ciks, ticker)
      const first = cik && (await search(ask, '"lock-up"', '424B4,424B1', add(event.date, -215), today, cik)).sort((a, b) => a.filed.localeCompare(b.filed))[0]
      if (first) listed = { ...first, date: add(first.filed, 179) }
    }
    if (!listed || staged) updates.push(note(event, ticker, 'unconfirmed', `${ticker}: ${staged ? 'this lockup has its own terms' : 'no prospectus was found'}, so the date was not rechecked.`))
    else if (Math.abs(Date.parse(listed.date) - Date.parse(event.date)) > 4 * 864e5) updates.push(note(event, ticker, 'check', `${ticker}: 180 days after the prospectus is about ${listed.date}.`, listed))
    else updates.push(note(event, ticker, 'ok', `${ticker}: fits 180 days after the prospectus filed ${listed.filed}.`, listed))
  }
  return updates
}
