import { readFileSync, writeFileSync } from 'node:fs'
import { findLockups, findVotes, merge } from './sec.mjs'

const file = new URL('../src/data/fetched.json', import.meta.url)
const before = JSON.parse(readFileSync(file, 'utf8'))
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' })

// An error stops here, so the page keeps the last good list and its older date.
const found = (await Promise.all([findVotes(today), findLockups(today)])).flat()
if (!found.length) throw new Error('Nothing found, which is not believable. Keeping the last list.')
const events = merge(before.events, found, today)
writeFileSync(file, `${JSON.stringify({ checkedOn: today, events }, null, 1)}\n`)
console.log(`${events.length} events, ${events.filter((event) => event.firstSeen === today).length} new, ${events.filter((event) => event.movedOn === today).length} moved`)
