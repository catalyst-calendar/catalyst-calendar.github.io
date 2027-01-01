import assert from 'node:assert/strict'
import test from 'node:test'
import { merge } from '../scripts/sec.mjs'
import { withMoves } from '../scripts/spdji.mjs'
import { findSpinoffs } from '../scripts/spinoffs.mjs'

const today = '2026-12-31'
const plain = (text) => ` ${text.toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim()} `

/** A small stand-in for the SEC search. Like the real one, it ignores punctuation and does not show which words it found. */
function sec(docs) {
  return async (url) => {
    const query = new URL(url).searchParams
    const ciks = query.get('ciks')?.split(',')
    const found = docs.filter(
      (doc) =>
        query.get('q').split(' OR ').some((words) => (words.match(/"[^"]+"/g) ?? []).every((part) => plain(doc.text).includes(plain(part)))) &&
        (!query.get('forms') || query.get('forms').split(',').some((form) => doc.form === form || doc.form === `${form}/A`)) &&
        (!ciks || ciks.includes(doc.cik)) && doc.filed >= query.get('startdt') && doc.filed <= query.get('enddt'),
    )
    return { hits: { total: { value: found.length }, hits: found.map((doc) => ({ _id: `${doc.cik}-${docs.indexOf(doc)}:x.htm`, _source: { ciks: [doc.cik], display_names: [`${doc.name}  ${doc.ticker ? `(${doc.ticker})  ` : ''}(CIK ${doc.cik})`], file_date: doc.filed, items: doc.items } })) } }
  }
}
const doc = (cik, name, ticker, filed, form, text, items) => ({ cik, name, ticker, filed, form, text, items })

// The wording of the filings of Axiom and Flex of December 2026.
const AXIOM = [
  doc('11', 'Archer SpinCo, Inc.', '', '2026-09-15', '10-12B', 'The spin-off. The distribution ratio and the Separation and Distribution Agreement'),
  doc('11', 'Axiom Solutions International, Inc.', 'AXM', '2026-12-01', '10-12B/A', 'The spin-off. The distribution ratio and the Separation and Distribution Agreement'),
  doc('12', 'Flex Ltd.', 'FLEX', '2026-12-11', '8-K', `Spin-off of Axiom Solutions International. Shareholders of record as of the close of business on Dec. 21, 2026 (December 21, 2026).
    The Company expects to effect the Distribution on January 4, 2027. Axiom will trade on a "when-issued" basis on or about December 28, 2026, and begin trading "regular way" on Nasdaq
    under the ticker symbol "AXM" on January 4, 2027. Holders get one share of Axiom common stock for each Ordinary Share. Flex will retain 12% of Axiom.`, ['8.01']),
  doc('12', 'Flex Ltd.', 'FLEX', '2026-12-16', '8-K', 'Axiom Solutions International notes', ['8.01']),
]

test('a spin-off is found with its parent, dates, ratio and the part the parent keeps', async () => {
  const { events } = await findSpinoffs(today, { ask: sec(AXIOM), ahead: 20 })
  assert.equal(events.length, 1)
  const { ticker, parent, date, distribution, trading, record, whenIssued, ratio, kept, doubt } = events[0]
  assert.deepEqual({ ticker, parent, date, distribution, trading, record, whenIssued, ratio, kept, doubt }, {
    ticker: 'AXM', parent: { ticker: 'FLEX', name: 'Flex Ltd.' }, date: '2027-01-04', distribution: '2027-01-04', trading: '2027-01-04', record: '2026-12-21', whenIssued: '2026-12-28', ratio: 1, kept: 12, doubt: undefined,
  })
})

test('spin-offs without a clear date stay undated, two dates are a doubt, and finished ones are left out', async () => {
  const registered = (cik, name, filed = '2026-12-01') => doc(cik, name, '', filed, '10-12B', 'Distribution ratio')
  const parent = (cik, name, text, filed = '2026-12-10', items = ['8.01']) => [0, 1].map(() => doc(cik, name, name.slice(0, 3).toUpperCase(), filed, '8-K', text, items))
  const docs = [
    registered('21', 'Motion Holding Inc'), ...parent('22', 'Genuine', 'Motion Holding, a planned spin-off of ours'),
    registered('31', 'Twoday Inc'), ...parent('32', 'Unsure', 'Twoday spin-off: distribution on January 5, 2027, or distribution on January 8, 2027'),
    registered('41', 'Done Inc'), doc('41', 'Done Inc', 'DONE', '2026-12-10', '8-K', 'change of control', ['5.01']),
    doc('51', 'Planner Co', 'PLAN', '2026-11-10', '8-K', 'We plan to spin off our pumps', ['7.01']),
    doc('61', 'Reporter Co', 'REP', '2026-11-10', '8-K', 'We plan to spin off our pumps', ['2.02']),
    doc('71', 'Finished Co', 'FIN', '2026-11-10', '8-K', 'We plan to spin off our pumps', ['7.01']), doc('71', 'Finished Co', 'FIN', '2026-12-10', '8-K', 'We completed the spin-off', ['8.01']),
  ]
  const { events } = await findSpinoffs(today, { ask: sec(docs), ahead: 20 })
  assert.deepEqual(events.map(({ name, parent, date, doubt, plan }) => [name || parent.name, date, !!doubt, !!plan]), [['Motion Holding Inc', 'conditional', false, false], ['Twoday Inc', '2027-01-08', true, false], ['Planner Co', 'conditional', true, true]])
  await assert.rejects(findSpinoffs(today, { ask: sec([]), ahead: 1 }), /not believable/)
})

test('a first date is not a moved date', () => {
  const before = { kind: 'spinoff', cik: '21', ticker: '', date: 'conditional', firstSeen: '2026-12-03' }
  const [dated] = merge([before], [{ ...before, ticker: 'MOT', date: '2027-02-02' }], today)
  assert.deepEqual([dated.firstSeen, dated.movedFrom], ['2026-12-03', undefined])
})

test('the page names who joins, who leaves, the parent and every known term', async () => {
  const { createServer } = await import('vite')
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
  try {
    const { fetchedEvents, shownPlans } = await vite.ssrLoadModule('/src/lib/fetched.ts')
    // A plan that nobody has read in its filing is not shown.
    assert.deepEqual(shownPlans([{ cik: '0001166691', plan: true }, { cik: '0001341170', plan: true }, { cik: '0001341170' }]).length, 2)
    const { generateCalendar } = await vite.ssrLoadModule('/src/lib/calendar.ts')
    const shared = { filed: '2026-12-16', source: 'https://example.com', firstSeen: '2026-12-16' }
    const index = (action, name, rest) => ({ ...shared, kind: 'index', ticker: 'KBR', name: 'KBR', date: '2027-01-22', action, index: name, ...rest })
    const spin = { ...shared, kind: 'spinoff', cik: '0000000011', ticker: 'AXM', name: 'Axiom Inc.', parent: { ticker: 'FLEX', name: 'Flex Ltd.' }, date: '2027-01-04', distribution: '2027-01-04', record: '2026-12-21', ratio: 1 }
    const [moved, axiom, undated] = fetchedEvents([], [index('Deletion', 'S&P MidCap 400', { to: 'S&P 500' }), index('Addition', 'S&P 500', { from: 'S&P MidCap 400' }), spin, { ...spin, cik: '22', ticker: '', name: '', date: 'conditional', plan: true }])
    assert.deepEqual([moved.id, moved.title, moved.stance], ['sec-index-kbr-2027-01-22', 'KBR (KBR) moves up: S&P MidCap 400 to S&P 500', 'high-attention'])
    assert.deepEqual([axiom.id, axiom.type, axiom.title, axiom.companies.map(({ ticker }) => ticker)], ['sec-spinoff-11', 'spinoff', 'Axiom (AXM) is spun off from Flex Ltd.', ['AXM', 'FLEX']])
    assert.match(axiom.notes, /Record date: 2026-12-21.*1 new share for each FLEX share.*Not read from the filings: when-issued trading from, first regular trading day/)
    assert.deepEqual([undated.date, undated.dateStatus, undated.title], ['conditional', 'conditional', 'Flex Ltd. (FLEX): plans a spin-off, no date yet'])
    const known = generateCalendar('2027-01-04', '2027-01-04').find(({ id }) => id === 'index-2027-01-04')
    assert.match(known.title, /AXM.*new to the S&P 500/)
  } finally {
    await vite.close()
  }
})

test('a move between S&P indexes is named only when one notice shows both sides', async () => {
  const change = (ticker, action, index, date = '2027-01-05') => ({ ticker, name: ticker, action, index, date })
  const notice = withMoves([change('NEW', 'Addition', 'S&P 500'), change('DOWN', 'Deletion', 'S&P 500'), change('DOWN', 'Addition', 'S&P SmallCap 600'), change('UP', 'Addition', 'S&P MidCap 400', '2027-01-06'), change('UP', 'Deletion', 'S&P SmallCap 600'), change('GONE', 'Deletion', 'S&P SmallCap 600')])
  const { createServer } = await import('vite')
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
  try {
    const { fetchedEvents } = await vite.ssrLoadModule('/src/lib/fetched.ts')
    const titles = (changes) => fetchedEvents([], changes.map((one) => ({ kind: 'index', filed: '', source: '', firstSeen: '', ...one }))).map(({ title }) => title)
    assert.deepEqual(titles(notice), [
      'NEW (NEW) is new to the S&P 500',
      'DOWN (DOWN) moves down: S&P 500 to SmallCap 600',
      'UP (UP) moves up: S&P SmallCap 600 to MidCap 400',
      'UP (UP) moves up: S&P SmallCap 600 to MidCap 400', // Its two sides are on different days.
      'GONE (GONE) leaves the S&P SmallCap 600',
    ])
    // Two notices, or an older list without this detail, say nothing about a move.
    assert.deepEqual(titles([change('OLD', 'Deletion', 'S&P 500'), change('OLD', 'Addition', 'S&P SmallCap 600')]), ['OLD (OLD) leaves the S&P 500', 'OLD (OLD) joins the S&P SmallCap 600'])
  } finally {
    await vite.close()
  }
})
