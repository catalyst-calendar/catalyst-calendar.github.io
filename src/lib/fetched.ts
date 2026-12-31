import fetched from '../data/fetched.json' with { type: 'json' }
import type { CatalystDraft } from '../types'

interface FetchedEvent {
  kind: string
  ticker: string
  name: string
  date: string
  filed: string
  source: string
  firstSeen: string
  doubt?: string
  movedFrom?: string
  movedOn?: string
}

export const CHECKED_ON: string = fetched.checkedOn

const RECENT_DAYS = 3
const recent = (date?: string) => !!date && Date.parse(CHECKED_ON) - Date.parse(date) < RECENT_DAYS * 864e5

function draft(event: FetchedEvent): CatalystDraft {
  const vote = event.kind === 'vote'
  const sources = [{ label: `${vote ? 'Merger proxy' : 'IPO prospectus'} filed ${event.filed}`, url: event.source }]
  const shared = {
    id: `sec-${event.kind}-${event.ticker.toLowerCase()}`,
    date: event.date,
    sources,
    isNew: recent(event.firstSeen),
    ...(recent(event.movedOn) && { movedFrom: event.movedFrom }),
  }
  if (vote) {
    return {
      ...shared,
      type: 'deal',
      title: `${event.name}: shareholders vote on a merger`,
      companies: [{ ticker: event.ticker, name: event.name }],
      dateStatus: event.doubt ? 'needs checking' : 'confirmed',
      stance: 'research-first',
      recommendation: 'Read the filing for the price, the kind of payment, and the remaining closing conditions before acting.',
      whyItMatters: 'A scheduled merger vote can clear the deal or reopen the share price.',
      researchNext: ['Deal price against the share price', 'Competing bid or lawsuit', 'Remaining approvals'],
      notes: `Found automatically in SEC filings. ${event.doubt ?? ''}`.trim(),
    }
  }
  return {
    ...shared,
    type: 'lockup',
    title: `${event.name}: IPO lockup ends (estimate)`,
    companies: [{ ticker: event.ticker, name: event.name, detail: `180 days after the prospectus filed ${event.filed}` }],
    dateStatus: 'needs checking',
    stance: 'research-first',
    recommendation: 'Confirm the lockup terms in the prospectus. Early releases and staged unlocks are common.',
    whyItMatters: 'Insiders and early investors may be able to sell once the lockup ends.',
    researchNext: ['Exact lockup terms', 'Shares unlocking against the float', 'Early-release conditions'],
    notes: 'Found automatically in SEC filings. The date is counted from the filing day and can be a few days off.',
  }
}

const sameVote = (known: CatalystDraft, event: FetchedEvent) =>
  event.kind === 'vote' && known.type === 'deal' && known.date === event.date && known.companies.some((company) => company.ticker === event.ticker)

/** Puts a warning from a later filing on the researched event it belongs to. */
export function withWarnings(researched: CatalystDraft[], events: FetchedEvent[] = fetched.events): CatalystDraft[] {
  return researched.map((known) => {
    const doubt = events.find((event) => event.doubt && sameVote(known, event))?.doubt
    return doubt ? { ...known, dateStatus: 'needs checking', notes: [known.notes, doubt].filter(Boolean).join(' ') } : known
  })
}

/** Fetched events, without those that the researched list already covers. A researched lockup has better terms. */
export function fetchedEvents(researched: CatalystDraft[], events: FetchedEvent[] = fetched.events): CatalystDraft[] {
  const covered = (event: FetchedEvent) =>
    researched.some((known) => sameVote(known, event) || (event.kind === 'lockup' && known.type === 'lockup' && known.companies.some((company) => company.ticker === event.ticker)))
  return events.filter((event) => !covered(event)).map(draft)
}
