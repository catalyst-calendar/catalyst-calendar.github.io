import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { ADDED_CONDITIONAL, ADDED_EVENTS } from '../src/data/catalystAdds.ts'
import { COMPANY_EVENTS, CONDITIONAL_EVENTS } from '../src/data/companyEvents.ts'
import { checkBuybacks, checkDividends, checkFda, recheckDeals, recheckLockups } from './recheck.mjs'
import { estimateQuarters } from './quarters.mjs'
import { findLockups, findVotes } from './sec.mjs'
import { findIndexChanges } from './spdji.mjs'
import { findSpinoffs } from './spinoffs.mjs'
import { runAll } from './run.mjs'

const file = new URL('../src/data/fetched.json', import.meta.url)
const before = JSON.parse(readFileSync(file, 'utf8'))
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })
// A researched event that already moved is checked against its new date.
const known = [...COMPANY_EVENTS, ...ADDED_EVENTS, ...CONDITIONAL_EVENTS, ...ADDED_CONDITIONAL].map((event) => {
  const moved = before.updates?.findLast((update) => update.id === event.id && update.state === 'moved')
  return moved ? { ...event, date: moved.date } : event
})
const announced = []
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
  spinoff: () => findSpinoffs(today),
  index: async () => {
    const result = await findIndexChanges(known, before.events, today)
    announced.push(...result.announced)
    return result
  },
}
// "npm run update -- index" checks only the kinds that are named. The others keep their list and date.
const only = process.argv.slice(2)
const unknown = only.filter((name) => !(name in categories))
if (unknown.length) throw new Error(`Unknown kind: ${unknown.join(', ')}. Use ${Object.keys(categories).join(', ')}.`)
// Three at a time, each asking slowly, stays well under the SEC's limit.
const all = [['deal', 'lockup'], ['fda', 'dividend', 'buyback'], ['spinoff']]
// S&P refuses GitHub's servers, so index news is read only when the update is run on a computer.
if (!process.env.GITHUB_ACTIONS) all[0].push('index')
const lanes = all.map((names) => names.filter((name) => !only.length || only.includes(name)))
const { failed, ...after } = await runAll(categories, lanes, before, today)
// Changes that the page already describes by hand are left out of the events, so the whole list is needed here.
const quarters = estimateQuarters(today, [...announced, ...after.events], after.checks.index, before.quarters)
// The day of a failed try stays on the page until that kind is checked again.
const tries = { ...before.failed, ...Object.fromEntries(failed.map(([name]) => [name, today])) }
for (const name of lanes.flat()) if (!failed.some(([other]) => other === name)) delete tries[name]
writeFileSync(file, `${JSON.stringify({ ...after, failed: tries, quarters, ciks }, null, 1)}\n`)
console.log(`${after.events.length} events, ${after.events.filter((event) => event.firstSeen === today).length} new, ${after.events.filter((event) => event.movedOn === today).length} moved, ${after.updates.length} notes on researched events`)
for (const [name, error] of failed) console.log(`::warning::${name} keeps its last good list: ${error.message}`)
if (failed.length && process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `failed=${failed.map(([name]) => name).join(', ')}\n`)
if (failed.length && failed.length === lanes.flat().length) process.exitCode = 1
