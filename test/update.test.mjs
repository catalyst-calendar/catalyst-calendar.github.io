import assert from 'node:assert/strict'
import test from 'node:test'
import { askSec, findLockups, findVotes, merge } from '../scripts/sec.mjs'

const row = (cik, name, filed) => ({ _id: `0001-26-${cik}:doc.htm`, _source: { ciks: [cik], display_names: [`${name}  (CIK ${cik})`], file_date: filed } })
const hits = (...rows) => ({ hits: { total: { value: rows.length }, hits: rows } })

test('votes come from the words "held on", and doubtful ones are marked', async () => {
  const ask = async (url) => {
    const query = new URL(url).searchParams
    if (query.get('ciks')) return query.get('ciks') === '2' ? hits(row('2', 'BOLT CORP  (BLT)', '2026-12-20')) : hits()
    if (query.get('q') === '"held on January 12, 2027"') return hits(row('1', 'ACME HOLDINGS LLC /DE/  (ACM, ACMW)', '2026-12-01'), row('2', 'Bolt Corp  (BLT)', '2026-12-02'), row('3', 'Private Co', '2026-12-02'))
    return hits()
  }
  const votes = await findVotes('2026-12-31', { ask, ahead: 20 })
  assert.deepEqual(votes.map((vote) => [vote.ticker, vote.name, vote.date, !!vote.doubt]), [['ACM', 'Acme Holdings LLC', '2027-01-12', false], ['BLT', 'Bolt Corp', '2027-01-12', true]])
})

test('lockups are counted for new stocks only', async () => {
  const company = (sic, form, date) => ({ sic, filings: { recent: { form: [form], filingDate: [date] } } })
  const companies = { 1: company('7372', '8-A12B', '2026-08-01'), 2: company('6770', '8-A12B', '2026-08-01'), 3: company('7372', '8-A12B', '2020-01-01') }
  const ask = async (url) => (url.includes('submissions') ? companies[url.match(/CIK(\d+)/)[1]] : hits(row('1', 'New Co  (NEW)', '2026-08-05'), row('2', 'Blank Co  (BLK)', '2026-08-05'), row('3', 'Old Co  (OLD)', '2026-08-05')))
  assert.deepEqual((await findLockups('2026-12-31', { ask })).map((event) => [event.ticker, event.date]), [['NEW', '2027-01-31']])
})

test('a changed date is noted and an unanswered question stops the update', async () => {
  const event = { kind: 'vote', ticker: 'ACM', date: '2027-01-12' }
  const [moved] = merge([{ ...event, firstSeen: '2026-12-01' }], [{ ...event, date: '2027-01-20' }], '2026-12-31')
  assert.deepEqual([moved.firstSeen, moved.movedFrom, moved.movedOn], ['2026-12-01', '2027-01-12', '2026-12-31'])
  const real = globalThis.fetch
  globalThis.fetch = async () => new Response('busy', { status: 500 })
  try {
    await assert.rejects(askSec('https://example.com', { wait: 1 }), /No answer/)
  } finally {
    globalThis.fetch = real
  }
})

test('expirations move to Thursday on market holidays, and warnings reach researched events', async () => {
  const { createServer } = await import('vite')
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
  try {
    const { expirationDay } = await vite.ssrLoadModule('/src/lib/calendar.ts')
    assert.deepEqual([[2027, 2], [2027, 5], [2025, 3], [2026, 5], [2024, 2]].map(([year, month]) => expirationDay(year, month)), ['2027-03-19', '2027-06-17', '2025-04-17', '2026-06-18', '2024-03-15'])
    const { fetchedEvents, withWarnings } = await vite.ssrLoadModule('/src/lib/fetched.ts')
    const known = [{ type: 'deal', date: '2027-01-04', companies: [{ ticker: 'ACM' }], dateStatus: 'confirmed' }]
    const vote = { kind: 'vote', ticker: 'ACM', name: 'Acme', date: '2027-01-04', filed: '2026-12-01', source: 'https://example.com', firstSeen: '2026-12-01', doubt: 'Moved?' }
    assert.equal(withWarnings(known, [vote])[0].dateStatus, 'needs checking')
    assert.equal(fetchedEvents(known, [vote]).length, 0)
    assert.equal(fetchedEvents(known, [{ ...vote, date: '2027-01-20' }]).length, 1)
  } finally {
    await vite.close()
  }
})
