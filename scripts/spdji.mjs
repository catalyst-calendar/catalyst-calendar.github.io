// Reads index changes from the public news feed of S&P Dow Jones Indices.
const FEED = 'https://press.spglobal.com/index.php?s=2429&pagetemplate=rss'
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', reg: '®', '#39': "'", '#160': ' ' }
const plain = (html) => html.replace(/<[^>]*>/g, ' ').replace(/&(#?\w+);/g, (all, name) => ENTITIES[name] ?? all).replace(/\s+/g, ' ').trim()

export async function askSpdji(url) {
  const response = await fetch(url, { headers: { 'user-agent': 'catalyst-calendar-updater/1.0' }, signal: AbortSignal.timeout(20000) })
  if (!response.ok) throw new Error(`No answer from ${new URL(url).host} (${response.status})`)
  return response.text()
}

/** The rows of the table "Effective Date, Index Name, Action, Company Name, Ticker". Throws when a row cannot be read, so nothing is guessed. */
export function readChanges(html) {
  const rows = [...html.matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)].map(([, row]) => [...row.matchAll(/<t[dh][^>]*>(.*?)<\/t[dh]>/gs)].map(([, cell]) => plain(cell)))
  const head = rows.findIndex((row) => row[0] === 'Effective Date' && row[2] === 'Action' && row[4] === 'Ticker')
  if (head < 0) throw new Error('The index news has no table of changes')
  let day = ''
  return rows.slice(head + 1).filter((row) => row.length >= 5).map(([when, index, action, name, ticker]) => {
    day = when || day // Some tables give the date only once.
    const [, month, date, year] = day.match(/^([A-Z][a-z]{2})[a-z]*\.? (\d+), (\d{4})$/) ?? []
    const at = MONTHS.indexOf(month)
    if (at < 0 || !/^(Addition|Deletion)$/.test(action) || !/^[A-Z.]+$/.test(ticker)) throw new Error('The index news has a row that cannot be read')
    return { date: `${year}-${String(at + 1).padStart(2, '0')}-${date.padStart(2, '0')}`, index, action, name, ticker }
  })
}

/** Marks a company that one notice takes out of an index and puts into another. `from` is null when the notice shows only the joining. */
export function withMoves(changes) {
  const other = (change, action) => changes.find((one) => one.ticker === change.ticker && one.index !== change.index && one.action === action)
  return changes.map((change) => {
    if (change.action === 'Addition') return { ...change, from: other(change, 'Deletion')?.index ?? null }
    const to = other(change, 'Addition')?.index
    return to ? { ...change, to } : change
  })
}

/** Announced index changes that are still ahead. The feed is short, so changes already on the list are kept. */
export async function findIndexChanges(known, before, today, { ask = askSpdji } = {}) {
  const items = [...(await ask(FEED)).matchAll(/<item>(.*?)<\/item>/gs)].map(([, item]) => ({
    title: plain(plain(item.match(/<title>(.*?)<\/title>/s)?.[1] ?? '')),
    link: item.match(/<link>(.*?)<\/link>/s)?.[1].trim() ?? '',
    filed: new Date(item.match(/<pubDate>(.*?)<\/pubDate>/s)?.[1] ?? NaN),
  }))
  if (!items.length) throw new Error('The index news feed is empty')
  const changes = new Map(before.filter((event) => event.kind === 'index').map((event) => [event.ticker + event.index, event]))
  for (const { title, link, filed } of items.reverse()) {
    const correction = /C ?O ?R ?R ?E ?C ?T ?I ?O ?N/.test(title)
    if (!correction && !/Set to Join|to Join S&P/i.test(title)) continue
    if (!link.startsWith('https://press.spglobal.com/') || Number.isNaN(filed.valueOf())) throw new Error('The index news feed cannot be read')
    const page = await ask(link)
    // Corrections can be about other news, without a table.
    if (correction && !/Effective Date/.test(page)) continue
    const quarterly = /quarterly rebalance/i.test(plain(page))
    for (const change of withMoves(readChanges(page))) changes.set(change.ticker + change.index, { kind: 'index', ...change, ...(quarterly && { quarterly }), filed: filed.toISOString().slice(0, 10), source: link })
  }
  const researched = known.filter((event) => event.type === 'index')
  const has = (event, ticker) => event.companies.some((company) => company.ticker === ticker)
  const updates = []
  const ahead = [...changes.values()].filter((change) => change.date >= today)
  for (const change of ahead) {
    const ours = researched.filter((event) => has(event, change.ticker))
    if (!ours.length || updates.some((update) => update.ticker === change.ticker)) continue
    const same = ours.find((event) => event.date === change.date)
    updates.push({ id: (same ?? ours[0]).id, ticker: change.ticker, state: same ? 'ok' : 'check', text: same ? `${change.ticker}: confirmed by the S&P announcement of ${change.filed}.` : `${change.ticker}: the S&P announcement of ${change.filed} says ${change.date}.`, source: change.source, filed: change.filed })
  }
  return { announced: ahead, events: ahead.filter((change) => !researched.some((event) => has(event, change.ticker) && event.date === change.date)), updates }
}
