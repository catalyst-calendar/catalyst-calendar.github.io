// Finds scheduled merger votes and estimated IPO lockup ends in the SEC's public search.
const DAY = 864e5
const iso = (time) => new Date(time).toISOString().slice(0, 10)
const add = (date, days) => iso(Date.parse(date) + days * DAY)
const spoken = (date) => new Date(date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

/** Asks the SEC slowly and tries again for about 100 seconds when it is busy, waiting twice as long each time. Throws when an answer stays missing, so a gap is never taken for "no events". */
export async function askSec(url, { wait = 400, tries = 8 } = {}) {
  for (let turn = 1; ; turn++) {
    await new Promise((done) => setTimeout(done, wait * 2 ** (turn - 1)))
    const response = await fetch(url, { headers: { 'user-agent': 'catalyst-calendar-updater/1.0' }, signal: AbortSignal.timeout(20000) }).catch(() => null)
    if (response?.ok) return response.json()
    if (turn === tries) throw new Error(`No answer from ${new URL(url).host} (${response?.status ?? 'no connection'})`)
  }
}

async function search(ask, words, forms, from, to, cik) {
  const found = []
  for (let start = 0; start < 1000; start += 100) {
    const query = new URLSearchParams({ q: words, forms, dateRange: 'custom', startdt: from, enddt: to, ...(cik && { ciks: cik }), ...(start && { from: start }) })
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
    source: `https://www.sec.gov/Archives/edgar/data/${Number(row.ciks[0])}/${accession.replaceAll('-', '')}/${file}`,
  }
}

/** Votes on the dates that merger filings name with the words "held on". */
export async function findVotes(today, { ask = askSec, days = 75 } = {}) {
  const votes = new Map()
  for (let ahead = 0; ahead <= days; ahead++) {
    const date = add(today, ahead)
    if ([0, 6].includes(new Date(date).getUTCDay())) continue
    for (const row of await search(ask, `"held on ${spoken(date)}"`, 'DEFM14A,DEFM14C', add(today, -150), today)) {
      if (!row.ticker) continue
      const vote = votes.get(row.cik)
      if (vote) vote.dates.add(date)
      else votes.set(row.cik, { ...row, dates: new Set([date]) })
    }
  }
  const events = []
  for (const { cik, dates, ...row } of votes.values()) {
    // The search has no working OR inside brackets, so each wording is asked on its own.
    let later = false
    for (const words of ['"adjourned to"', '"postponed"']) {
      later ||= (await search(ask, `"special meeting" ${words}`, '8-K,DEFA14A', add(row.filed, 1), today, cik)).length > 0
    }
    const doubt = later ? 'A later filing talks about moving the meeting.' : dates.size > 1 ? 'The filing names more than one meeting date.' : undefined
    events.push({ kind: 'vote', ...row, date: [...dates][0], ...(doubt && { doubt }) })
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
  const events = []
  for (const { cik, ...row } of first.values()) {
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
  const old = new Map(before.map((event) => [`${event.kind}:${event.ticker}`, event]))
  return found
    .map((event) => {
      const known = old.get(`${event.kind}:${event.ticker}`)
      const moved = known && known.date !== event.date ? { movedFrom: known.date, movedOn: today } : known?.movedFrom && { movedFrom: known.movedFrom, movedOn: known.movedOn }
      return { ...event, firstSeen: known?.firstSeen ?? today, ...moved }
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.ticker.localeCompare(b.ticker))
}
