import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { ADDED_CONDITIONAL, ADDED_EVENTS } from '../src/data/catalystAdds.ts'
import { COMPANY_EVENTS, CONDITIONAL_EVENTS } from '../src/data/companyEvents.ts'
import { checkBuybacks, checkDividends, checkFda, recheckDeals, recheckLockups } from './recheck.mjs'
import { findLockups, findVotes } from './sec.mjs'
import { findIndexChanges } from './spdji.mjs'
import { runAll } from './run.mjs'

const file = new URL('../src/data/fetched.json', import.meta.url)
const before = JSON.parse(readFileSync(file, 'utf8'))
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })
// A researched event that already moved is checked against its new date.
const known = [...COMPANY_EVENTS, ...ADDED_EVENTS, ...CONDITIONAL_EVENTS, ...ADDED_CONDITIONAL].map((event) => {
  const moved = before.updates?.findLast((update) => update.id === event.id && update.state === 'moved')
  return moved ? { ...event, date: moved.date } : event
})
const ciks = { ...before.ciks }

const categories = {
  deal: async () => {
    const events = await findVotes(today, { before: before.events })
    return { events, updates: await recheckDeals(known, events, today, { ciks }) }
  },
  lockup: async () => {
    const events = await findLockups(today)
    return { events, updates: await recheckLockups(known, events, today, { ciks }) }
  },
  fda: () => checkFda(known, today, { ciks }),
  dividend: () => checkDividends(known, today, { ciks }),
  buyback: () => checkBuybacks(known, today, { ciks }),
  index: () => findIndexChanges(known, before.events, today),
}
// Three at a time, each asking slowly, stays well under the SEC's limit.
const lanes = [['deal'], ['fda'], ['lockup', 'dividend', 'buyback']]
// S&P refuses GitHub's servers, so index news is read only when the update is run on a computer.
if (!process.env.GITHUB_ACTIONS) lanes[0].push('index')
const { failed, ...after } = await runAll(categories, lanes, before, today)
writeFileSync(file, `${JSON.stringify({ ...after, ciks }, null, 1)}\n`)
console.log(`${after.events.length} events, ${after.events.filter((event) => event.firstSeen === today).length} new, ${after.events.filter((event) => event.movedOn === today).length} moved, ${after.updates.length} notes on researched events`)
for (const [name, error] of failed) console.log(`::warning::${name} keeps its last good list: ${error.message}`)
if (failed.length && process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `failed=${failed.map(([name]) => name).join(', ')}\n`)
if (failed.length === Object.keys(categories).length) process.exitCode = 1
