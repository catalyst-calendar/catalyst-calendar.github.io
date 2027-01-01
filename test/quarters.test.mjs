import assert from 'node:assert/strict'
import test from 'node:test'
import { estimateQuarters } from '../scripts/quarters.mjs'
import { findIndexChanges } from '../scripts/spdji.mjs'

const short = ({ estimates }) => estimates.map(({ quarter, state }) => [quarter, state])
const notice = (date) => ({ kind: 'index', ticker: 'AAA', index: 'S&P 500', date, filed: '2027-03-05', source: 'https://press.spglobal.com/a', quarterly: true })

test('December 31: the next four quarters, counted by rule into the next year', () => {
  const { estimates } = estimateQuarters('2026-12-31', [], '2026-12-31')
  assert.deepEqual(estimates.map(({ notice, change }) => [notice, change]), [['2027-03-05', '2027-03-22'], ['2027-06-04', '2027-06-21'], ['2027-09-03', '2027-09-20'], ['2027-12-03', '2027-12-20']])
  assert.equal(estimateQuarters('2027-03-23', []).estimates.at(-1).change, '2028-03-20')
})

test('early March, before the notice: still an estimate, and changes at other times do not replace it', () => {
  const other = { ...notice('2027-03-22'), quarterly: undefined }
  for (const day of ['2027-03-03', '2027-03-05']) assert.deepEqual(short(estimateQuarters(day, [other], day))[0], ['2027-03', 'expected'])
})

test('mid-March with the notice: the real day replaces the estimate, on the same or another day, and stays replaced', () => {
  for (const day of ['2027-03-22', '2027-03-15', '2027-03-29']) {
    const after = estimateQuarters('2027-03-10', [notice(day)], '2027-03-10')
    assert.deepEqual(after.found.map(({ quarter, change }) => [quarter, change]), [['2027-03', day]])
    assert.deepEqual(short(after).map(([quarter]) => quarter), ['2027-06', '2027-09', '2027-12', '2028-03'])
    // The change is over and has left the list, but the estimate does not come back.
    assert.equal(short(estimateQuarters('2027-03-17', [], '2027-03-17', after))[0][0], '2027-06')
  }
})

test('mid-March without the notice: says whether the news was read or not', () => {
  assert.deepEqual(short(estimateQuarters('2027-03-10', [], '2027-03-08'))[0], ['2027-03', 'not found'])
  // On GitHub the last check stays old. A check on the notice day itself may have been too early.
  for (const checked of ['2026-12-31', '2027-03-05', undefined]) assert.deepEqual(short(estimateQuarters('2027-03-10', [], checked))[0], ['2027-03', 'not checked'])
})

test('April: March is gone and four later quarters are left', () => {
  const march = estimateQuarters('2027-03-10', [notice('2027-03-15')], '2027-03-10')
  const april = estimateQuarters('2027-04-07', [], '2027-04-07', march)
  assert.deepEqual([april.found, short(april)], [[], [['2027-06', 'expected'], ['2027-09', 'expected'], ['2027-12', 'expected'], ['2028-03', 'expected']]])
})

test('only a notice that talks about the quarterly rebalance counts as one', async () => {
  const row = '<table><tr><td>Effective Date</td><td>Index Name</td><td>Action</td><td>Company Name</td><td>Ticker</td></tr><tr><td>March 22, 2027</td><td>S&P 500</td><td>Addition</td><td>Aaa</td><td>AAA</td></tr></table>'
  const feed = '<item><title>A Set to Join S&amp;P 500</title><link>https://press.spglobal.com/a</link><pubDate>Fri, 05 Mar 2027 18:50:00 -0500</pubDate></item>'
  const read = async (text) => (await findIndexChanges([], [], '2027-03-08', { ask: async (url) => (url.includes('rss') ? feed : text + row) })).announced[0].quarterly
  assert.equal(await read('effective prior to the open of trading on Monday, March 22, to coincide with the quarterly rebalance.'), true)
  assert.equal(await read('effective prior to the open of trading on Monday, March 22.'), undefined)
})

test('the page calls them estimates, names the three indexes and no company, and flags June and a missing notice', async () => {
  const { createServer } = await import('vite')
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
  try {
    const { quarterEvents } = await vite.ssrLoadModule('/src/lib/calendar.ts')
    const { currentQuarters } = await vite.ssrLoadModule('/src/lib/fetched.ts')
    const march = { quarter: '2027-03', notice: '2027-03-05', change: '2027-03-22', state: 'expected', checked: '2026-12-31' }
    const june = { ...march, quarter: '2027-06', notice: '2027-06-04', change: '2027-06-21' }
    const events = quarterEvents([march, june])
    assert.deepEqual(events.map(({ date }) => date), ['2027-03-05', '2027-03-22', '2027-06-04', '2027-06-21'])
    for (const { title, companies, dateStatus, notes } of events) {
      assert.match(title, /S&P 500, MidCap 400 and SmallCap 600.*\(estimate\)/)
      assert.deepEqual([companies, dateStatus], [[], 'needs checking'])
      assert.match(notes, /not confirmed by S&P.*5 to 6 days/)
    }
    assert.doesNotMatch(events[1].notes, /Less certain/)
    assert.match(events[3].notes, /Less certain.*Thu, Jun 17, 2027/)
    const [late, ...rest] = quarterEvents([{ ...march, state: 'not checked' }])
    assert.equal(rest.length, 0)
    assert.match(`${late.title} ${late.notes}`, /notice not checked.*could not be read since then \(last read on Thu, Dec 31, 2026\)/)
    assert.match(quarterEvents([{ ...march, state: 'not found', checked: '2027-03-08' }])[0].notes, /no S&P notice was found/)
    // The page can be opened after the notice day, before the next run.
    assert.deepEqual(currentQuarters([march, june], '2027-03-06').map(({ state }) => state), ['not checked', 'expected'])
  } finally {
    await vite.close()
  }
})
