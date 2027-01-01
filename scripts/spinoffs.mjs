// Finds spin-offs: new companies that a listed parent gives to its own shareholders. Plain word searches: no AI, no keys.
// A filing's text is not shown by the search, so each fact is a question such as: does a filing say "distribution on January 4, 2027"?
import { add, askSec, days, search, spoken } from './sec.mjs'

// Forms that register a new stock without selling it, because shares of a spin-off are given away.
// The search adds amendments ("10-12B/A") by itself. Asking for them by name leaves the first filings out.
const REGISTRATIONS = '10-12B,20FR12B,40FR12B'
const NEWS = '8-K,6-K'
const BACK = 30
const PHRASES = 60 // The search refuses very long questions.

const RECORD = ['of record on DATE', 'of record as of DATE', 'record as of the close of business on DATE', 'record at the close of business on DATE', 'record date of DATE', 'record date is DATE', 'record date as DATE', 'record date set for DATE', 'DATE the record date', 'DATE as the record date']
const DISTRIBUTION = [
  'distribution on DATE', 'distributed on DATE', 'distribution date of DATE', 'distribution date is DATE', 'distribution date to be DATE', 'DATE the distribution date', 'DATE which we refer to as the distribution date',
  'distribution is expected to occur on DATE', 'distribution expected DATE', 'spin-off on DATE', 'separation on DATE', 'spin-off is expected to be completed on DATE', 'separation is expected to be completed on DATE',
  'market open on DATE', 'exchange on DATE the distribution date', 'become effective on DATE', '12:01 a.m. Eastern Time on DATE', '11:59 p.m. Eastern Time on DATE', '12:01 a.m. New York City time on DATE', '11:59 p.m. New York City time on DATE',
]
const WHEN_ISSUED = ['when-issued basis on DATE', 'when-issued basis on or about DATE', 'when-issued basis beginning on DATE', 'when-issued basis beginning on or about DATE', 'when-issued trading is expected to begin on DATE', 'when-issued trading is expected to begin on or about DATE', 'when-issued trading to begin on DATE', 'when-issued market on DATE', 'when-issued market beginning on DATE', 'when-issued market on or about DATE', 'when-issued market beginning on or about DATE']
const TRADING = ['regular-way trading on DATE', 'regular-way trading is expected to begin on DATE', 'regular-way trading will begin on DATE', 'regular-way trading to begin on DATE', 'regular-way trading on the NYSE on DATE', 'regular-way trading on the New York Stock Exchange on DATE', 'regular-way trading on Nasdaq on DATE']
const withTicker = (ticker) => (ticker ? [`${ticker} on DATE`, `DATE under the symbol ${ticker}`, `DATE under the ticker symbol ${ticker}`, `DATE under the ticker ${ticker}`] : [])

const PLANS = [
  'plan to spin off', 'plans to spin off', 'planning to spin off', 'intention to spin off', 'intent to spin off', 'intends to spin off', 'planned spin-off of', 'proposed spin-off of',
  'plan to separate its', 'plans to separate its', 'intention to separate its', 'intends to separate its', 'intent to separate its', 'through a tax-free spin-off', 'tax-free spin-off of', 'tax-free spin-off to',
]
const COMPLETED = ['completed the spin-off', 'completed its spin-off', 'completed the separation', 'completed its separation', 'completed the distribution', 'completed the previously announced spin-off', 'completed its previously announced spin-off', 'completed the previously announced separation', 'completed its previously announced separation', 'completion of the spin-off on']

const quoted = (words) => words.map((word) => `"${word}"`).join(' OR ')
const latest = (rows) => [...rows].sort((a, b) => b.filed.localeCompare(a.filed))[0]
/** "January 4, 2027", "Monday, January 4, 2027" and "Jan. 4, 2027". */
const spellings = (date) => {
  const weekday = new Date(date).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })
  return [spoken(date), `${weekday} ${spoken(date)}`, ...(spoken(date).startsWith('May') ? [] : [spoken(date).replace(/^(Sept|[A-Z][a-z]{2})[a-z]*/, '$1.')])]
}
const phrases = (wordings, date) => spellings(date).flatMap((day) => wordings.map((words) => words.replace('DATE', day)))

/** Finds which of the answers a company's filings give. Asks for as many as fit in one question, and halves them until one is left, because the search does not say which words it found. */
async function which(ask, options, forms, from, to, cik) {
  const found = []
  const size = Math.max(1, Math.floor(PHRASES / Math.max(1, ...options.map(({ words }) => words.length))))
  const look = async (group) => {
    const words = group.flatMap((option) => option.words)
    const rows = []
    for (let at = 0; at < words.length; at += PHRASES) rows.push(...(await search(ask, quoted(words.slice(at, at + PHRASES)), forms, from, to, cik)))
    if (group.length === 1) found.push(...rows.map((row) => ({ ...row, value: group[0].value })))
    else if (rows.length) {
      const half = Math.ceil(group.length / 2)
      await look(group.slice(0, half))
      await look(group.slice(half))
    }
  }
  for (let at = 0; at < options.length; at += size) await look(options.slice(at, at + size))
  return found
}

/** The only answer of the newest filings, or a list of the different ones. */
function newestAnswer(rows) {
  const row = latest(rows)
  const values = [...new Set(rows.filter(({ filed }) => filed === row?.filed).map(({ value }) => value))].sort()
  return { row, values, value: values.length === 1 ? values[0] : undefined }
}

/** "Axiom Solutions International, Inc." is called "Axiom Solutions International" in the parent's filings. */
const plainName = (name) => name.replace(/,?\s+(Inc|Corp|Corporation|Ltd|Limited|PLC|LLC|N\.?V|S\.?A|Co)\.?$/i, '').trim()

const NUMBERS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'twelve', 'fifteen', 'twenty']
/** "one share of Trinzic common stock for every two shares": both numbers and the new company must be in the wording. */
function ratios(child, parent) {
  const first = (name) => name.split(/[\s,]/)[0]
  const stock = ['', ' common stock', ' ordinary shares'].map((kind) => `one share of ${first(child)}${kind}`)
  return NUMBERS.map((number, at) => ({
    value: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15, 20][at],
    words: stock.flatMap((share) => [`${share} for every ${number}`, ...(at ? [] : [`${share} for each`, ...(parent ? [`${share} for every ${first(parent)} share`, `${share} for every ${first(parent)} ordinary share`] : [])])]),
  }))
}
const STAKES = Array.from({ length: 49 }, (_, at) => at + 1).map((size) => ({ value: size, words: [`retain ${size}% of`, `retain approximately ${size}% of`] }))

/** Spin-offs that are still ahead: with their dates when a filing names them clearly, otherwise without a date. */
export async function findSpinoffs(today, { ask = askSec, ahead = 120 } = {}) {
  const registered = new Map()
  for (const words of ['"distribution ratio"', '"Separation and Distribution Agreement"']) {
    for (const row of await search(ask, words, REGISTRATIONS, add(today, -270), today)) {
      const old = registered.get(row.cik)
      const newest = !old || old.filed < row.filed ? row : old
      registered.set(row.cik, { ...newest, ticker: newest.ticker || old?.ticker || row.ticker, names: new Set([...(old?.names ?? []), plainName(row.name)]) })
    }
  }
  if (!registered.size) throw new Error('No registered spin-offs found, which is not believable')

  // Every day that is named in a filing about a spin-off, for each company.
  const named = new Map()
  for (const date of days(add(today, -BACK), add(today, ahead), { weekends: true })) {
    for (const row of await search(ask, `"spin-off" "${spoken(date)}"`, `${NEWS},${REGISTRATIONS}`, add(today, -100), today)) {
      if (!named.has(row.cik)) named.set(row.cik, [])
      named.get(row.cik).push({ ...row, date })
    }
  }

  /** Asks what each of the named days is. */
  const readDates = async (ciks, ticker) => {
    const rows = ciks.flatMap((cik) => named.get(cik) ?? [])
    const filings = new Set(rows.map((row) => row.accession))
    const dates = [...new Set(rows.map((row) => row.date))].sort()
    const from = add(today, -100)
    const pick = async (wordings, keep = () => true) =>
      newestAnswer((await which(ask, dates.filter(keep).map((date) => ({ value: date, words: phrases(wordings, date) })), `${NEWS},${REGISTRATIONS}`, from, today, ciks.join())).filter((row) => filings.has(row.accession)))
    // A board can also approve "the distribution on September 30", so days ahead count first.
    let distribution = await pick(DISTRIBUTION, (date) => date >= today)
    if (!distribution.row) distribution = await pick(DISTRIBUTION, (date) => date < today)
    if (!distribution.row) return { distribution }
    const last = distribution.values.at(-1)
    const whenIssued = await pick(WHEN_ISSUED, (date) => date <= last && date >= add(last, -30))
    // "TZIC WI" trades before "TZIC" does, and the two look the same in a search.
    const trading = await pick([...TRADING, ...withTicker(ticker)], (date) => date >= distribution.values[0] && date <= add(last, 7) && !whenIssued.values.includes(date))
    const record = await pick(RECORD, (date) => date <= last && date >= add(last, -60))
    return { distribution, whenIssued, trading, record }
  }

  const events = []
  const settled = new Set() // Companies whose spin-off is listed below or is over.
  for (const child of registered.values()) {
    const { cik, ticker, name, names, filed, source } = child
    settled.add(cik)
    const mentions = new Map()
    for (const row of await search(ask, quoted([...names]), `${NEWS},10-Q,10-K`, add(filed, -200), today)) {
      if (row.cik === cik || !row.ticker || registered.has(row.cik)) continue
      mentions.set(row.cik, [...(mentions.get(row.cik) ?? []), row])
    }
    // One mention can come from anyone. The parent writes about its new company again and again.
    const about = [...mentions.values()].filter((rows) => rows.length > 1).sort((a, b) => b.length - a.length)[0]
    const parent = about && latest(about)
    if (parent) settled.add(parent.cik)
    const ciks = [cik, ...(parent ? [parent.cik] : [])]

    const over =
      (await search(ask, '', NEWS, add(filed, 1), today, cik)).some((row) => row.items.includes('5.01')) ||
      about?.some((row) => row.filed > filed && row.items.includes('2.01')) ||
      (await search(ask, quoted(COMPLETED), '10-Q,10-K', filed, today, cik)).length > 0
    if (over) continue

    const shared = { kind: 'spinoff', cik, ticker, name, ...(parent && { parent: { ticker: parent.ticker, name: parent.name } }) }
    const { distribution, whenIssued, trading, record } = await readDates(ciks, ticker)
    if (!distribution.row) {
      events.push({ ...shared, filed, source, date: 'conditional' })
      continue
    }
    // The newest filings count. A day that is over means that the spin-off is done.
    const date = trading.value ?? distribution.value ?? distribution.values.at(-1)
    if (date < today) continue
    const from = add(today, -100)
    const ratio = newestAnswer(await which(ask, ratios(name, parent?.name), NEWS, from, today, ciks.join()))
    const kept = newestAnswer(parent ? await which(ask, STAKES, NEWS, from, today, parent.cik) : [])
    events.push({
      ...shared,
      filed: distribution.row.filed,
      source: distribution.row.source,
      date,
      ...(distribution.value && { distribution: distribution.value }),
      ...(trading.value && { trading: trading.value }),
      ...(record.value && { record: record.value }),
      ...(whenIssued.value && { whenIssued: whenIssued.value }),
      ...(ratio.value && { ratio: ratio.value }),
      ...(kept.value && { kept: kept.value }),
      ...(!distribution.value && { doubt: `The filing names more than one day for the distribution: ${distribution.values.join(', ')}.` }),
    })
  }

  // Some new companies are registered in another way, so their parents are found only by the dates in their news.
  const announced = new Set((await search(ask, '"spin-off" "record date" "distribution date"', NEWS, add(today, -100), today)).map((row) => row.accession))
  for (const [cik, all] of named) {
    const rows = all.filter((row) => announced.has(row.accession))
    if (settled.has(cik) || !rows[0]?.ticker || !rows.some((row) => row.date >= today)) continue
    named.set(cik, rows)
    const { distribution, record } = await readDates([cik], '')
    const date = distribution.values.at(-1)
    // Agreements name many days. Only an announced spin-off has a record date too.
    if (!record?.value || date < today) continue
    settled.add(cik)
    const { ticker, name } = latest(rows)
    events.push({
      kind: 'spinoff', cik, ticker: '', name: '', parent: { ticker, name }, filed: distribution.row.filed, source: distribution.row.source, date, distribution: distribution.value, record: record.value,
      doubt: 'No registration of the new company was found, so read which company is spun off and whether this is its day.',
    })
  }

  // Announced, but not registered yet.
  const plans = new Map()
  for (const row of await search(ask, quoted(PLANS), NEWS, add(today, -200), today)) {
    // Quarterly reports repeat old plans, and agreements (exhibits 2 to 10) talk about many possible deals.
    const isNews = !row.items.includes('2.02') && (!row.items.length || row.items.some((item) => ['7.01', '8.01'].includes(item))) && !/ex(hibit)?[-_]?(2|3|4|10)[-_\dx.]/i.test(row.source.split('/').at(-1))
    if (!row.ticker || settled.has(row.cik) || !isNews) continue
    if (!(plans.get(row.cik)?.filed >= row.filed)) plans.set(row.cik, row)
  }
  for (const { cik, ticker, name, filed, source } of plans.values()) {
    // Reports repeat older spin-offs, so only news counts here.
    const done = (await search(ask, quoted(COMPLETED), NEWS, filed, today, cik)).some((row) => !row.items.includes('2.02'))
    if (done || (await search(ask, '"spin-off"', '8-K', add(filed, 1), today, cik)).some((row) => row.items.includes('2.01'))) continue
    events.push({ kind: 'spinoff', cik, ticker: '', name: '', parent: { ticker, name }, filed, source, date: 'conditional', plan: true, doubt: 'The filing uses the words of a planned spin-off, but no registration of a new company was found.' })
  }
  return { events, updates: [] }
}
