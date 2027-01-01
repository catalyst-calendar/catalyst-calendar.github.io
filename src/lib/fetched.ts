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
  was?: string
  notice?: string
  noticeFiled?: string
  movedFrom?: string
  movedOn?: string
  index?: string
  action?: string
}

/** What a recheck found about one company of a researched event. */
interface Update {
  category: string
  id: string
  ticker: string
  state: string
  text: string
  source?: string
  filed?: string
  date?: string
}

interface Fetched {
  checkedOn: string
  checks: Record<string, string>
  events: FetchedEvent[]
  updates: Update[]
}

const { checkedOn, checks, events: allEvents, updates: allUpdates } = fetched as unknown as Fetched

export const CHECKED_ON: string = checkedOn
/** The day each category was last checked without an error. */
export const CHECKS: Record<string, string> = checks

const RECENT_DAYS = 3
const recent = (date?: string) => !!date && Date.parse(CHECKED_ON) - Date.parse(date) < RECENT_DAYS * 864e5

const KINDS: Record<string, { source: string; type: CatalystDraft['type']; title: string; recommendation: string; whyItMatters: string; researchNext: string[]; notes: string }> = {
  fda: {
    source: 'Filing',
    type: 'fda',
    title: 'FDA decision date',
    recommendation: 'Read the filing for the drug and whether it belongs to this company or to a partner.',
    whyItMatters: 'The FDA goal date is known in advance, the decision is not.',
    researchNext: ['Which drug, and whose', 'First approval or a new use', 'Cash left'],
    notes: 'The date is named in the filing.',
  },
  dividend: {
    source: 'Dividend filing',
    type: 'dividend',
    title: 'special dividend, ex-dividend date',
    recommendation: 'Read the filing for the amount. Very large special dividends can have a later ex-date set by the exchange.',
    whyItMatters: 'The stock usually opens lower by about the dividend.',
    researchNext: ['Amount against the share price', 'Regular or special part'],
    notes: 'This is the record date in the filing, which is normally also the ex-dividend date.',
  },
  tender: {
    source: 'Offer to holders',
    type: 'buyback',
    title: 'offer to its own holders ends',
    recommendation: 'Read the offer for the price, the size and which shares, warrants or notes it covers. Offers are often extended.',
    whyItMatters: 'A company that buys back its own securities at a set price can hold the price near it until the offer ends.',
    researchNext: ['Offer price against the market price', 'Number of securities', 'Extension or conditions'],
    notes: 'The end date is named in the offer.',
  },
  buyback: {
    source: 'Filing',
    type: 'buyback',
    title: 'large new buyback program',
    recommendation: 'Read the filing for the size and end date. A program does not require any buying.',
    whyItMatters: 'Repurchases can support a stock.',
    researchNext: ['Size against the market value', 'Shares bought last quarter'],
    notes: 'The filing talks about a new or additional program of $1 billion or more. It has no set start day.',
  },
  index: {
    source: 'S&P announcement',
    type: 'index',
    title: '',
    recommendation: 'Index funds usually trade at the close before the change.',
    whyItMatters: 'Funds that follow the index have to buy additions and sell deletions.',
    researchNext: ['Expected index buying or selling against daily volume'],
    notes: 'The change takes effect before trading opens on this day.',
  },
}

function draft(event: FetchedEvent): CatalystDraft {
  const vote = event.kind === 'vote'
  const kind = KINDS[event.kind]
  const sources = [{ label: `${kind ? kind.source : vote ? 'Merger proxy' : 'IPO prospectus'} filed ${event.filed}`, url: event.source }]
  if (event.notice) sources.push({ label: `Later filing of ${event.noticeFiled}`, url: event.notice })
  const dated = event.kind === 'fda' || event.kind === 'index'
  const shared = {
    id: `sec-${event.kind}-${event.ticker.toLowerCase()}${dated ? `-${event.date}` : ''}`,
    date: event.date,
    sources,
    isNew: recent(event.firstSeen),
    ...(recent(event.movedOn) && { movedFrom: event.movedFrom }),
  }
  if (kind) {
    return {
      ...shared,
      type: kind.type,
      title: event.kind === 'index' ? `${event.name}: ${event.action === 'Addition' ? 'joins' : 'leaves'} the ${event.index}` : `${event.name}: ${kind.title}`,
      companies: [{ ticker: event.ticker, name: event.name }],
      dateStatus: event.doubt ? 'needs checking' : event.date === 'conditional' ? 'conditional' : event.kind === 'dividend' ? 'rule' : 'confirmed',
      stance: 'research-first',
      recommendation: kind.recommendation,
      whyItMatters: kind.whyItMatters,
      researchNext: kind.researchNext,
      notes: `Found automatically. ${kind.notes} ${event.doubt ?? ''}`.trim(),
    }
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

const moveNote = (from: string, text: string) => `Moved from ${from}. ${text} The analysis was written before this change.`

/** Puts new dates, decisions and doubts from later filings on the researched events they belong to. */
export function withWarnings(researched: CatalystDraft[], events: FetchedEvent[] = allEvents, updates: Update[] = allUpdates): CatalystDraft[] {
  return researched.map((original) => {
    let known = original
    const add = (text: string, source?: { label: string; url: string }) => {
      known = { ...known, notes: [known.notes, text].filter(Boolean).join(' ') }
      if (source && !known.sources.some((old) => old.url === source.url)) known = { ...known, sources: [...known.sources, source] }
    }
    const move = (date: string, isRecent: boolean, text: string, source: { label: string; url: string }) => {
      // The old hour may be wrong for the new day.
      known = { ...known, date, timeEt: undefined, ...(isRecent && { movedFrom: original.date }) }
      add(moveNote(original.date, text), source)
    }
    const vote = events.find((event) => event.was === original.date && event.date !== original.date && sameVote(original, { ...event, date: original.date }))
    if (vote) move(vote.date, recent(vote.movedOn), `A filing of ${vote.noticeFiled} names the new meeting date.`, { label: `Later filing of ${vote.noticeFiled}`, url: vote.notice ?? vote.source })
    for (const { ticker, state, text, source, filed, date } of updates.filter((update) => update.id === original.id)) {
      const link = source ? { label: `${ticker}: source of ${filed}`, url: source } : undefined
      if (state === 'moved' && date && link) move(date, recent(filed), text, link)
      else add(text, link)
      if (state === 'check' || state === 'done') known = { ...known, dateStatus: 'needs checking' }
    }
    const doubtful = events.find((event) => event.doubt && sameVote(known, event))
    if (doubtful?.doubt) {
      add(doubtful.doubt, doubtful.notice ? { label: `Later filing of ${doubtful.noticeFiled}`, url: doubtful.notice } : undefined)
      known = { ...known, dateStatus: 'needs checking' }
    }
    return known
  })
}

/** Fetched events, without those that the researched list already covers. A researched lockup has better terms. */
export function fetchedEvents(researched: CatalystDraft[], events: FetchedEvent[] = allEvents): CatalystDraft[] {
  const has = (known: CatalystDraft, event: FetchedEvent) => known.companies.some((company) => company.ticker === event.ticker)
  const covered = (event: FetchedEvent) =>
    researched.some(
      (known) =>
        sameVote(known, event) ||
        (['lockup', 'buyback'].includes(event.kind) && known.type === event.kind && has(known, event)) ||
        (['fda', 'dividend', 'index'].includes(event.kind) && known.type === event.kind && known.date === event.date && has(known, event)),
    )
  return events.filter((event) => !covered(event)).map((event) => {
    const fresh = draft(event)
    const twin = event.kind === 'fda' && researched.find((known) => known.type === 'fda' && known.date === event.date)
    return twin ? { ...fresh, notes: `${fresh.notes} It may be the same drug as "${twin.title}" on this day, named by a partner.` } : fresh
  })
}
