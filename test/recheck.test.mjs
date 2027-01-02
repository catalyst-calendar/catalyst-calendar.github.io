import assert from 'node:assert/strict'
import test from 'node:test'
import { checkBuybacks, checkDividends, checkFda, recheckDeals, recheckLockups } from '../scripts/recheck.mjs'
import { runAll } from '../scripts/run.mjs'
import { findVotes } from '../scripts/sec.mjs'
import { findIndexChanges, readChanges } from '../scripts/spdji.mjs'

const today = '2026-12-31'

/** A small stand-in for the SEC search: knows words, quoted wordings, OR, forms, dates and companies. */
function sec(docs, entities = {}) {
  const has = (text, query) => (query.match(/"[^"]+"|\S+/g) ?? []).every((part) => text.toLowerCase().includes(part.replaceAll('"', '').toLowerCase()))
  return async (url) => {
    const query = new URL(url).searchParams
    if (url.includes('api.fda.gov')) return { results: entities.approvals ?? [] }
    if (query.get('keysTyped')) return { hits: { hits: Object.entries(entities).filter(([ticker]) => ticker === query.get('keysTyped')).map(([ticker, id]) => ({ _id: id, _source: { tickers: ticker } })) } }
    const found = docs.filter(
      (doc) =>
        query.get('q').split(' OR ').some((words) => has(doc.text.replaceAll(',', '') , words.replaceAll(',', ''))) &&
        (!query.get('forms') || query.get('forms').split(',').includes(doc.form)) &&
        (!query.get('ciks') || query.get('ciks') === doc.cik) &&
        doc.filed >= query.get('startdt') && doc.filed <= query.get('enddt'),
    )
    return { hits: { total: { value: found.length }, hits: found.map((doc, at) => ({ _id: `${doc.cik}-${doc.filed}-${at}:x.htm`, _source: { ciks: [doc.cik], display_names: [`${doc.name}  (${doc.ticker})  (CIK ${doc.cik})`], file_date: doc.filed, items: doc.items } })) } }
  }
}
const doc = (ticker, filed, form, text, items) => ({ cik: ticker.padStart(10, '0'), ticker, name: `${ticker} Co`, filed, form, text, items })
const event = (type, ticker, date, detail) => ({ id: `${type}-${ticker}-${date}`, type, date, title: '', companies: [{ ticker, name: ticker, detail }] })
const states = (updates) => updates.map(({ ticker, state, date }) => [ticker, state, date])

// The wording of GoPro's filings of December 2026.
const GOPRO = [
  doc('GPRO', '2026-12-03', 'DEFM14A', 'The special meeting will be held on January 4, 2027, unless adjourned or postponed.'),
  doc('GPRO', '2026-12-31', '8-K', 'The special meeting originally set for January 4, 2027 was postponed to February 18, 2027.'),
]

test('a postponed meeting gets its new date from the later filing, and keeps it', async () => {
  const [vote] = await findVotes(today, { ask: sec(GOPRO) })
  assert.deepEqual([vote.date, vote.was, vote.noticeFiled, vote.doubt], ['2027-02-18', '2027-01-04', '2026-12-31', undefined])
  // Three weeks later the old date is not searched any more.
  const other = doc('ACM', '2027-01-10', 'DEFM14A', 'held on February 10, 2027')
  const later = await findVotes('2027-01-25', { ask: sec([...GOPRO, other]), before: [vote] })
  assert.equal(later.find((one) => one.ticker === 'GPRO').date, '2027-02-18')
})

test('a court hearing is not taken for the vote', async () => {
  // The wording of Vista Gold's filings of December 2026.
  const proxy = doc('VGZ', '2026-12-07', 'DEFM14A', 'The hearing in respect of the Final Order is expected to be held on January 22, 2027.')
  const [vote] = await findVotes(today, { ask: sec([proxy, doc('VGZ', '2026-12-16', 'DEFA14A', 'The special meeting is to be held on January 19, 2027.')]) })
  assert.deepEqual([vote.date, vote.doubt], ['2027-01-19', undefined])
  const [unclear] = await findVotes(today, { ask: sec([proxy]) })
  assert.deepEqual([unclear.date, !!unclear.doubt], ['2027-01-22', true])
})

test('a moved meeting without a clear new date is only doubted', async () => {
  const two = [GOPRO[0], doc('GPRO', '2026-12-31', '8-K', 'The special meeting was postponed to February 18, 2027. The vote of holders was postponed to March 4, 2027.')]
  const [vote] = await findVotes(today, { ask: sec(two) })
  assert.deepEqual([vote.date, !!vote.doubt], ['2027-01-04', true])
})

test('closed and ended deals are noted', async () => {
  const docs = [doc('AAA', '2026-12-31', '8-K', 'closing of the merger agreement', ['2.01']), doc('BBB', '2026-12-31', '8-K', 'the merger agreement ended', ['1.02'])]
  const known = [event('deal', 'AAA', '2027-01-04'), event('deal', 'BBB', '2027-01-04'), event('deal', 'PRIV', '2027-01-04')]
  assert.deepEqual(states(await recheckDeals(known, [], today, { ask: sec(docs, { AAA: 'AAA', BBB: 'BBB' }) })), [['AAA', 'done', undefined], ['BBB', 'check', undefined]])
})

test('FDA dates: confirmed, moved, replaced, decided, new and not findable', async () => {
  const docs = [
    doc('OKAY', '2026-11-05', '8-K', 'PDUFA target action date of February 1, 2027'),
    doc('MOVE', '2026-10-05', '8-K', 'PDUFA goal date of February 2, 2027'),
    doc('MOVE', '2026-12-05', '8-K', 'The FDA extended the PDUFA goal date to May 3, 2027. The goal date of May 3, 2027 follows.'),
    doc('SWAP', '2026-10-05', '6-K', 'PDUFA target action date of February 12, 2027'),
    doc('SWAP', '2026-11-20', '6-K', 'PDUFA target action date of May 12, 2027'),
    doc('LATE', '2026-10-05', '6-K', 'PDUFA target action date of February 9, 2027'),
    doc('LATE', '2026-11-20', '6-K', 'The PDUFA date is now May 9, 2027'),
    doc('GONE', '2026-08-05', '10-Q', 'FDA goal date of February 3, 2027'),
    doc('GONE', '2026-11-05', '10-Q', 'The FDA review goes on.'),
    doc('EARLY', '2026-08-05', '10-Q', 'FDA goal date of February 4, 2027'),
    doc('EARLY', '2026-11-04', '10-Q', 'FDA matters'),
    doc('EARLY', '2026-11-04', '8-K', 'Our drug was approved by the FDA in September.', ['2.02']),
  ]
  const approvals = [{ application_number: 'NDA1', products: [{ brand_name: 'X', active_ingredients: [{ name: 'DONEMAB' }] }], submissions: [{ submission_type: 'ORIG', submission_status: 'AP', submission_status_date: '20261231' }] }]
  const known = [event('fda', 'OKAY', '2027-02-01', 'Drugone'), event('fda', 'MOVE', '2027-02-02', 'Drugtwo'), event('fda', 'DONE', '2027-02-05', 'Donemab for X'), event('fda', 'ABROAD', '2027-02-06', 'Drugsix'), event('fda', 'LATE', '2027-05-09', 'Drugseven')]
  const { events, updates } = await checkFda(known, today, { ask: sec(docs, { approvals, LATE: 'LATE' }) })
  assert.deepEqual(states(updates), [['OKAY', 'ok', undefined], ['MOVE', 'moved', '2027-05-03'], ['DONE', 'done', undefined], ['ABROAD', 'unconfirmed', undefined], ['LATE', 'ok', undefined]])
  assert.deepEqual(events.map(({ ticker, date, doubt }) => [ticker, date, !!doubt]).sort(), [['EARLY', '2027-02-04', true], ['GONE', '2027-02-03', true], ['SWAP', '2027-05-12', false]])
  assert.deepEqual(events.filter(({ doubt }) => /decided already/.test(doubt)).map(({ ticker }) => ticker), ['EARLY'])
})

test('dividends: a record date confirms the day, another one is a doubt, and special ones are new', async () => {
  const docs = [
    doc('SAME', '2026-12-01', '8-K', 'dividend to holders of record on January 8, 2027'),
    doc('DIFF', '2026-12-01', '8-K', 'dividend to holders of record on January 11, 2027'),
    doc('SPEC', '2026-12-10', '8-K', 'special cash dividend of $1 to holders of record as of the close of business on January 15, 2027, paid on January 29, 2027'),
    doc('NOPE', '2026-12-10', '8-K', 'no special dividend this year. The quarterly dividend goes to holders of record on January 15, 2027'),
  ]
  const known = ['SAME', 'DIFF', 'NONE'].map((ticker) => event('dividend', ticker, '2027-01-08'))
  const { events, updates } = await checkDividends(known, today, { ask: sec(docs, { SAME: 'SAME', DIFF: 'DIFF' }) })
  assert.deepEqual(states(updates).map(([, state]) => state), ['ok', 'check', 'unconfirmed'])
  assert.deepEqual(events.map(({ ticker, date }) => [ticker, date]), [['SPEC', '2027-01-15']])
})

test('buybacks: offers with an end date, large new programs, and newer filings', async () => {
  const docs = [
    doc('TEND', '2026-12-20', 'SC TO-I', 'expires at 5:00 p.m. on January 20, 2027, unless the offer is extended'),
    doc('LARG', '2026-12-20', '8-K', 'announced a new $5 billion share repurchase program'),
    doc('KNOW', '2026-12-31', '8-K', 'our repurchase program'),
  ]
  const { events, updates } = await checkBuybacks([event('buyback', 'KNOW', '2026-12-30')], today, { ask: sec(docs, { KNOW: 'KNOW' }) })
  assert.deepEqual(events.map(({ kind, ticker, date }) => [kind, ticker, date]), [['tender', 'TEND', '2027-01-20'], ['buyback', 'LARG', 'conditional']])
  assert.deepEqual(states(updates), [['KNOW', 'ok', undefined]])
})

test('lockups: a wrong day and an early release are doubts, and undated ones are left out', async () => {
  const docs = [doc('EARL', '2026-12-31', '8-K', 'the underwriters waived the lock-up')]
  const found = [{ ticker: 'GOOD', date: '2027-01-11', filed: '2026-07-16' }, { ticker: 'FAR', date: '2027-02-11', filed: '2026-08-16' }]
  const known = ['GOOD', 'FAR', 'EARL'].map((ticker) => event('lockup', ticker, '2027-01-12'))
  const updates = await recheckLockups([...known, event('lockup', 'GOOD', 'conditional')], found, today, { ask: sec(docs) })
  assert.deepEqual(states(updates).map(([, state]) => state), ['ok', 'check', 'check'])
})

const table = (...rows) => `<table>${[['Effective Date', 'Index Name ', 'Action', 'Company Name', 'Ticker', 'GICS Sector'], ...rows].map((row) => `<tr>${row.map((cell) => `<td><p>${cell}</p></td>`).join('')}</tr>`).join('')}</table>`
const feed = '<rss><item><title>A Set to Join S&amp;amp;P 500</title><link>https://press.spglobal.com/a</link><pubDate>Mon, 28 Dec 2026 18:50:00 -0500</pubDate></item></rss>'

test('index news: reads both date styles, compares with the list, and refuses unclear pages', async () => {
  const page = table(['January 4, 2027', 'S&amp;P 500', 'Addition', 'Aaa', 'AAA', 'X'], ['Jan 5, 2027', 'S&amp;P 500', 'Deletion', 'Bbb', 'BBB', 'X'], ['', 'S&amp;P 500', 'Addition', 'Ccc', 'CCC', 'X'])
  const ask = async (url) => (url.includes('rss') ? feed : page)
  const known = [event('index', 'AAA', '2027-01-04'), event('index', 'BBB', '2027-01-04')]
  const { events, updates } = await findIndexChanges(known, [], today, { ask })
  assert.deepEqual(events.map(({ ticker, date, action }) => [ticker, date, action]), [['BBB', '2027-01-05', 'Deletion'], ['CCC', '2027-01-05', 'Addition']])
  assert.deepEqual(states(updates).map(([, state]) => state), ['ok', 'check'])
  assert.throws(() => readChanges('<html>Access denied</html>'), /no table/)
  assert.throws(() => readChanges(table(['soon', 'S&amp;P 500', 'Addition', 'Aaa', 'AAA', 'X'])), /cannot be read/)
  await assert.rejects(findIndexChanges(known, [], today, { ask: async () => '<html>busy</html>' }), /empty/)
})

test('a source that is down keeps its list and date, and the others still update', async () => {
  const old = { kind: 'dividend', ticker: 'OLD', date: '2027-01-08', firstSeen: '2026-12-20' }
  const moved = { category: 'fda', id: 'x', ticker: 'X', state: 'moved', date: '2027-05-03', text: '' }
  const before = { checkedOn: '2026-12-28', checks: { dividend: '2026-12-28', fda: '2026-12-28' }, events: [old], updates: [{ category: 'dividend', id: 'd', ticker: 'D', state: 'ok' }, moved] }
  const found = { kind: 'fda', ticker: 'NEW', date: '2027-01-20' }
  const categories = {
    dividend: async () => { throw new Error('No answer') },
    fda: async () => ({ events: [found], updates: [{ id: 'x', ticker: 'X', state: 'ok' }] }),
  }
  const after = await runAll(categories, [['dividend', 'fda']], before, today)
  assert.deepEqual(after.checks, { dividend: '2026-12-28', fda: today })
  assert.deepEqual(after.events.map(({ ticker }) => ticker), ['OLD', 'NEW'])
  assert.deepEqual(after.updates.map(({ id, state }) => [id, state]), [['d', 'ok'], ['x', 'moved']])
  assert.equal(after.failed.length, 1)
})

test('the page shows the new date on the researched event and no second copy', async () => {
  const { createServer } = await import('vite')
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
  try {
    const { fetchedEvents, withWarnings } = await vite.ssrLoadModule('/src/lib/fetched.ts')
    const known = [{ id: 'deal-gpro-2027-01-04', type: 'deal', date: '2027-01-04', timeEt: '14:30', dateStatus: 'confirmed', sources: [], companies: [{ ticker: 'GPRO' }] }, { id: 'fda-X', type: 'fda', date: '2027-02-02', dateStatus: 'confirmed', sources: [], companies: [{ ticker: 'X' }] }]
    const vote = { kind: 'vote', ticker: 'GPRO', name: 'GoPro', date: '2027-02-18', was: '2027-01-04', notice: 'https://example.com/n', noticeFiled: '2026-12-31', filed: '2026-12-03', source: 'https://example.com', firstSeen: '2026-12-31' }
    const done = { category: 'fda', id: 'fda-X', ticker: 'X', state: 'done', text: 'Approved.', source: 'https://example.com/x', filed: '2026-12-31' }
    const [deal, fda] = withWarnings(known, [vote], [done])
    assert.deepEqual([deal.id, deal.date, deal.timeEt, deal.sources.length], ['deal-gpro-2027-01-04', '2027-02-18', undefined, 1])
    assert.match(deal.notes, /Moved from 2027-01-04/)
    assert.deepEqual([fda.dateStatus, fda.notes], ['needs checking', 'Approved.'])
    assert.equal(fetchedEvents([deal, fda], [vote]).length, 0)
  } finally {
    await vite.close()
  }
})
