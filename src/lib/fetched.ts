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
  /** The index that the same notice says the company leaves. Null when it names none. */
  from?: string | null
  /** The index that the same notice says a leaving company joins. */
  to?: string
  cik?: string
  parent?: { ticker: string; name: string }
  distribution?: string
  trading?: string
  record?: string
  whenIssued?: string
  ratio?: number
  kept?: number
  plan?: boolean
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

/** An expected quarterly change of the S&P indexes, counted from a rule and not confirmed by S&P. */
export interface Quarter {
  quarter: string
  notice: string
  change: string
  state: string
  checked?: string
}

interface Fetched {
  failed?: Record<string, string>
  quarters?: { estimates: Quarter[] }
  checkedOn: string
  checks: Record<string, string>
  events: FetchedEvent[]
  updates: Update[]
}

/** Plans found only by their wording are often wrong, so the page shows those whose filing was read and says so. By company number, with what the filing adds. */
export const READ_PLANS: Record<string, { ticker?: string; note?: string }> = {
  1166691: { ticker: 'CMCSA' }, 1800: {}, 2039072: { note: 'The company expects early February 2027.' }, 1840317: {}, 1026785: {}, 1861622: {}, 1577552: { note: 'The new company is to be listed in Hong Kong.' },
  2148536: { note: 'The parent expects early February 2027.' },
}
export const shownPlans = (events: FetchedEvent[]) => events.filter(({ plan, cik }) => !plan || Number(cik) in READ_PLANS)

const { checkedOn, checks, events: everyEvent, updates: allUpdates, failed, quarters } = fetched as unknown as Fetched

const allEvents = shownPlans(everyEvent)

export const CHECKED_ON: string = checkedOn
/** The day of a try that got no answer, for each category that has not been checked since. */
export const FAILED: Record<string, string> = failed ?? {}
/** Estimates as of the last run. Once the notice day is over, one that was still expected then has not been checked. */
export const currentQuarters = (estimates: Quarter[], today: string): Quarter[] =>
  estimates.filter(({ change }) => change >= today).map((quarter) => (quarter.state === 'expected' && today > quarter.notice ? { ...quarter, state: 'not checked' } : quarter))
export const QUARTERS: Quarter[] = currentQuarters(quarters?.estimates ?? [], new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }))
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

const SIZES = ['S&P 500', 'S&P MidCap 400', 'S&P SmallCap 600']

/** "Aptiv (APTV) moves down: S&P 500 to SmallCap 600", but only when one notice names both indexes. */
function indexTitle({ name, ticker, action, index = '', from, to }: FetchedEvent): string {
  const company = `${name} (${ticker})`
  const [old, next] = action === 'Addition' ? [from, index] : [index, to]
  if (old && next) {
    const known = SIZES.includes(old) && SIZES.includes(next)
    return `${company} moves${known ? (SIZES.indexOf(next) > SIZES.indexOf(old) ? ' down' : ' up') : ''}: ${old} to ${next.replace(/^S&P (?=\D)/, '')}`
  }
  if (action !== 'Addition') return `${company} leaves the ${index}`
  return from === null ? `${company} is new to the ${index}` : `${company} joins the ${index}`
}

/** A spin-off with every date and term that a filing states clearly. What is missing says so, and is not guessed. */
function spinoffDraft(event: FetchedEvent): CatalystDraft {
  const { ratio, kept } = event
  const read = READ_PLANS[Number(event.cik)]
  const parent = event.parent && { ...event.parent, ...(event.plan && read?.ticker && { ticker: read.ticker }) }
  const doubt = event.plan ? 'No registration of the new company was found yet.' : event.doubt
  const name = event.name.replace(/,? (Inc|Corp|Ltd|plc)\.?$/i, '')
  const from = parent?.name ?? 'its parent'
  const called = name ? `${name}${event.ticker ? ` (${event.ticker})` : ''}` : 'a new company'
  const undated = event.date === 'conditional'
  const terms = [
    ['Record date', event.record],
    ['When-issued trading from', event.whenIssued],
    ['Distribution', event.distribution],
    ['First regular trading day', event.trading],
    ['Ratio', ratio && `1 new share for ${ratio === 1 ? 'each' : `every ${ratio}`} ${parent?.ticker || 'parent'} share${ratio === 1 ? '' : 's'}`],
    [`${from} keeps`, kept && `about ${kept}%`],
  ]
  const missing = terms.slice(0, 5).filter(([, value]) => !value).map(([label]) => String(label).toLowerCase())
  return {
    id: `sec-spinoff-${Number(event.cik)}`,
    date: event.date,
    type: 'spinoff',
    title: event.plan ? `${from}${parent ? ` (${parent.ticker})` : ''}: plans a spin-off, no date yet` : undated ? `${called}: planned spin-off from ${from}` : `${called} is spun off from ${from}`,
    companies: [
      ...(name ? [{ ticker: event.ticker || 'No ticker yet', name: event.name, detail: `New company, spun off from ${from}${parent ? ` (${parent.ticker})` : ''}` }] : []),
      ...(parent ? [{ ...parent, detail: 'Parent company' }] : []),
    ],
    dateStatus: undated ? 'conditional' : doubt ? 'needs checking' : 'confirmed',
    stance: undated ? 'watch' : 'high-attention',
    recommendation: 'Read the filing for the terms. The parent usually opens lower on the distribution day by about the value of the new shares.',
    whyItMatters: 'A new company starts trading. Holders who did not choose it often sell early, and index funds trade it when it joins or leaves an index.',
    researchNext: ['Debt moved to the new company', 'Index membership of both companies', 'Shares kept by the parent'],
    sources: [{ label: `Spin-off filing of ${event.filed}`, url: event.source }],
    notes: [
      'Found automatically in SEC filings.',
      ...terms.filter(([, value]) => value).map(([label, value]) => `${label}: ${value}.`),
      ...(!undated && missing.length ? [`Not read from the filings: ${missing.join(', ')}.`] : []),
      undated ? (event.plan ? '' : 'The new company is registered with the SEC. No clear date was found yet.') : 'The board can still change or cancel it.',
      doubt ?? '',
      (undated && read?.note) || '',
    ].filter(Boolean).join(' '),
    isNew: recent(event.firstSeen),
    ...(recent(event.movedOn) && { movedFrom: event.movedFrom }),
  }
}

function draft(event: FetchedEvent): CatalystDraft {
  if (event.kind === 'spinoff') return spinoffDraft(event)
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
      title: event.kind === 'index' ? indexTitle(event) : `${event.name}: ${kind.title}`,
      companies: [{ ticker: event.ticker, name: event.name }],
      dateStatus: event.doubt ? 'needs checking' : event.date === 'conditional' ? 'conditional' : event.kind === 'dividend' ? 'rule' : 'confirmed',
      stance: event.index === 'S&P 500' ? 'high-attention' : 'research-first',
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
  const open = events.filter((event) => !covered(event))
  // The leaving and the joining of one move on the same day are one event.
  const isSecondHalf = (event: FetchedEvent) => event.kind === 'index' && !!event.to && open.some((other) => other.kind === 'index' && other.from === event.index && other.ticker === event.ticker && other.date === event.date)
  return open.filter((event) => !isSecondHalf(event)).map((event) => {
    const fresh = draft(event)
    const twin = event.kind === 'fda' && researched.find((known) => known.type === 'fda' && known.date === event.date)
    return twin ? { ...fresh, notes: `${fresh.notes} It may be the same drug as "${twin.title}" on this day, named by a partner.` } : fresh
  })
}
