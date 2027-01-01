// The expected days of the quarterly changes of the S&P 500, MidCap 400 and SmallCap 600. All three change together.
// S&P changes them before the open on the Monday after the third Friday of March, June, September and December,
// and usually tells it 17 days before, on a Friday after the close. This is a rule of thumb, not news from S&P.
import { add } from './sec.mjs'

const NOTICE_DAYS = 17
const SHOWN = 4

/** The quarters from `today` on, without an end. */
function* quarters(today) {
  for (let year = Number(today.slice(0, 4)); ; year++) {
    for (const month of ['03', '06', '09', '12']) {
      const first = `${year}-${month}-01`
      const thirdFriday = add(first, ((5 - new Date(first).getUTCDay() + 7) % 7) + 14)
      const change = add(thirdFriday, 3)
      if (change >= today) yield { quarter: `${year}-${month}`, notice: add(change, -NOTICE_DAYS), change }
    }
  }
}

/**
 * The next estimates, counted again on every run. A quarter whose S&P notice was found is not an estimate any more: it is
 * remembered in `found`, because the changes themselves leave the list after their day, and that can be before the estimate.
 */
export function estimateQuarters(today, changes, checked = '', before = {}) {
  const real = { ...Object.fromEntries((before.found ?? []).map((one) => [one.quarter, one])) }
  const estimates = []
  for (const { quarter, notice, change } of quarters(today)) {
    // The real day can differ from the estimate by some days.
    const announced = changes.find((one) => one.quarterly && Math.abs(Date.parse(one.date) - Date.parse(change)) <= 21 * 864e5)
    if (announced) real[quarter] = { quarter, change: announced.date, estimate: change, source: announced.source, filed: announced.filed }
    if (real[quarter]) continue
    // The notice comes in the evening, so only a check on a later day could have seen it.
    const state = today <= notice ? 'expected' : checked > notice ? 'not found' : 'not checked'
    estimates.push({ quarter, notice, change, state, ...(checked && { checked }) })
    if (estimates.length === SHOWN) break
  }
  return { found: Object.values(real).filter((one) => one.estimate >= today || one.change >= today), estimates }
}
