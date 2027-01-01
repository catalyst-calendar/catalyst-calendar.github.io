import { merge } from './sec.mjs'

const CATEGORY = { vote: 'deal', tender: 'buyback' }
const categoryOf = (event) => CATEGORY[event.kind] ?? event.kind

/** Runs each category on its own. One that fails keeps its last good list and its older date. */
export async function runAll(categories, lanes, before, today) {
  const results = {}
  const failed = []
  await Promise.all(
    lanes.map(async (names) => {
      for (const name of names) {
        const started = Date.now()
        try {
          results[name] = await categories[name]()
          console.log(`${name}: ${results[name].events.length} events, ${results[name].updates.length} notes, ${Math.round((Date.now() - started) / 1000)} s`)
        } catch (error) {
          failed.push([name, error])
        }
      }
    }),
  )
  const events = []
  const updates = []
  const checks = {}
  for (const name of Object.keys(categories)) {
    const oldEvents = before.events.filter((event) => categoryOf(event) === name)
    const oldUpdates = (before.updates ?? []).filter((update) => update.category === name)
    const result = results[name]
    checks[name] = result ? today : (before.checks?.[name] ?? before.checkedOn)
    events.push(...(result ? merge(oldEvents, result.events, today) : oldEvents))
    if (!result) {
      updates.push(...oldUpdates)
      continue
    }
    // A new date or a decision stays on the page after its filing has left the search range.
    const lasting = (update) => ['moved', 'done'].includes(update.state)
    const sameAs = (one) => (other) => one.id === other.id && one.ticker === other.ticker
    const kept = oldUpdates.filter((old) => lasting(old) && !result.updates.filter(lasting).some(sameAs(old)))
    const fresh = result.updates.filter((update) => ['moved', 'done', 'check'].includes(update.state) || !kept.some(sameAs(update)))
    updates.push(...[...kept, ...fresh].map((update) => ({ category: name, ...update })))
  }
  events.sort((a, b) => a.date.localeCompare(b.date) || a.ticker.localeCompare(b.ticker))
  return { checkedOn: Object.values(checks).sort().at(-1), checks, events, updates, failed }
}
