import { ADDED_CONDITIONAL, ADDED_EVENTS } from '../data/catalystAdds'
import { COMPANY_EVENTS, CONDITIONAL_EVENTS } from '../data/companyEvents'
import { fetchedEvents, QUARTERS, withWarnings, type Quarter } from './fetched'
import { enrichEvent } from './research'
import type { CatalystDraft, CatalystEvent } from '../types'

const OPEC_DECISION_DATE = '2027-06-06'

function iso(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function parseIso(value: string): Date {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function thirdFriday(year: number, monthIndex: number): Date {
  const first = new Date(year, monthIndex, 1)
  const offset = (5 - first.getDay() + 7) % 7
  return new Date(year, monthIndex, 1 + offset + 14)
}

function goodFriday(year: number): string {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  // Day 0 of the formula is March 22. Good Friday is two days before Easter.
  return iso(new Date(year, 2, 22 + h + l - 7 * m - 2))
}

/** Expiration moves to Thursday when the market is closed on the third Friday. */
export function expirationDay(year: number, monthIndex: number): string {
  const friday = thirdFriday(year, monthIndex)
  const day = friday.getDate()
  // Juneteenth is a Friday holiday when June 19 is a Friday or a Saturday.
  const closed = iso(friday) === goodFriday(year) || (monthIndex === 5 && (day === 19 || day === 18))
  return closed ? iso(new Date(year, monthIndex, day - 1)) : iso(friday)
}

function inRange(date: string, start: string, end: string): boolean {
  return date >= start && date <= end
}

export function defaultWindow(from = new Date()): { start: string; end: string } {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  const end = new Date(start)
  end.setMonth(end.getMonth() + 5)
  end.setDate(end.getDate() - 1)
  const endIso = iso(end)
  if (iso(start) <= OPEC_DECISION_DATE && endIso < OPEC_DECISION_DATE) {
    return { start: iso(start), end: OPEC_DECISION_DATE }
  }
  return { start: iso(start), end: endIso }
}

const OPEC_SOURCE = {
  label: 'OPEC+ ministerial statement, Nov 29, 2026',
  url: 'https://www.opec.org/pr-detail/628-29-november-2026.html',
}

function opecEvents(): CatalystDraft[] {
  return [
    {
      id: 'opec-ministerial-2027-06-06',
      date: OPEC_DECISION_DATE,
      type: 'opec',
      title: 'OPEC+ ministerial meeting: 2027 oil production decision',
      companies: [
        { ticker: 'CL', name: 'WTI crude futures' },
        { ticker: 'CO', name: 'Brent crude futures' },
      ],
      dateStatus: 'confirmed',
      stance: 'high-attention',
      recommendation:
        'This is the confirmed meeting where OPEC+ said it will decide required oil production for the next period. A deeper cut would tighten supply. A hold or a further increase would leave the 2027 surplus story in place. Recheck the OPEC statement the day before; the group can meet earlier.',
      whyItMatters:
        'OPEC+ sets crude output targets for member countries. June 6, 2027 is the next full ministerial meeting with a published date, and it is the session named for the production decision.',
      researchNext: [
        'Whether the meeting is pulled forward',
        'March capacity-consultation outcome',
        'Current required production versus actual output',
      ],
      sources: [OPEC_SOURCE],
      notes:
        'June 6 is a Sunday. OPEC+ crude decisions do not set a separate natural-gas production quota. No gas-exporter meeting with a confirmed 2027 production-cut date was published.',
    },
  ]
}

function opexEvents(start: string, end: string): CatalystDraft[] {
  const events: CatalystDraft[] = []
  const startDate = parseIso(start)
  const endDate = parseIso(end)
  for (let year = startDate.getFullYear(); year <= endDate.getFullYear(); year += 1) {
    for (let month = 0; month < 12; month += 1) {
      const date = expirationDay(year, month)
      if (!inRange(date, start, end)) continue
      const quarterly = month === 2 || month === 5 || month === 8 || month === 11
      events.push({
        id: `opex-${date}`,
        date,
        timeEt: '16:00',
        type: 'opex',
        title: quarterly ? 'Quarterly OpEx / triple witching' : 'Monthly options expiration',
        companies: [
          { ticker: 'SPX', name: 'S&P 500 options / futures' },
          { ticker: 'NDX', name: 'Nasdaq-100 options' },
        ],
        dateStatus: 'rule',
        stance: quarterly ? 'high-attention' : 'watch',
        recommendation: quarterly
          ? 'Highest-volume expiration of the quarter. Watch pinning into Friday, then possible range expansion the next week. March also overlaps the S&P / Nasdaq rebalance.'
          : 'Watch concentrated open interest near spot for pinning into Friday. The following week can see a wider range after hedges lift.',
        whyItMatters: 'Dealer hedging around large strikes can dampen moves into expiration and release afterward.',
        researchNext: ['Largest open-interest strikes vs spot', 'Gamma exposure into Friday'],
        sources: [{ label: 'OCC expiration calendar', url: 'https://www.optionseducation.org/referencelibrary/expiration-calendar' }],
      })
    }
  }
  return events
}

/** The S&P and Nasdaq-100 indexes change after the close of the third Friday of each quarter's last month. */
function rebalanceEvents(start: string, end: string, researched: CatalystDraft[]): CatalystDraft[] {
  const events: CatalystDraft[] = []
  for (let year = parseIso(start).getFullYear(); year <= parseIso(end).getFullYear(); year += 1) {
    for (const month of [2, 5, 8, 11]) {
      const date = expirationDay(year, month)
      if (!inRange(date, start, end) || researched.some((event) => event.type === 'index' && event.date === date)) continue
      events.push({
        id: `index-quarterly-${date}`,
        date,
        timeEt: '16:00',
        type: 'index',
        title: 'S&P and Nasdaq-100 quarterly rebalance after the close',
        companies: [
          { ticker: 'SPX', name: 'S&P 500' },
          { ticker: 'NDX', name: 'Nasdaq-100' },
        ],
        dateStatus: 'rule',
        stance: 'watch',
        recommendation: 'Expect heavy volume at the close. The names being added and removed are announced about a week before.',
        whyItMatters: 'Index funds trade to match the new weights at the closing price.',
        researchNext: ['Announced additions and removals', 'Size of the change against daily volume'],
        sources: [{ label: 'S&P DJI index news', url: 'https://www.spglobal.com/spdji/en/media-center/news-announcements/' }],
      })
    }
  }
  return events
}

const INDEXES = 'S&P 500, MidCap 400 and SmallCap 600'

/** What is known about an expected quarterly change. It never looks current when the notice should be out already. */
export function quarterNote({ notice, change, state, checked }: Quarter): string {
  const [year, month] = change.split('-').map(Number)
  const lastTrade = expirationDay(year, month - 1)
  return [
    state === 'not found' && `The expected notice day, ${formatLongDate(notice)}, has passed, and no S&P notice was found in the news read on ${formatLongDate(checked ?? '')}.`,
    state === 'not checked' && `The expected notice day, ${formatLongDate(notice)}, has passed, but S&P's news could not be read since then${checked ? ` (last read on ${formatLongDate(checked)})` : ''}. The notice may be out already.`,
    lastTrade !== iso(thirdFriday(year, month - 1)) && `Less certain: the Friday before looks like a market holiday, so the last trading day before the change would be ${formatLongDate(lastTrade)}.`,
  ].filter(Boolean).join(' ')
}

/** The expected days, one for the notice and one for the change. The list holds no quarter that S&P has announced. */
export function quarterEvents(quarters: Quarter[] = QUARTERS): CatalystDraft[] {
  return quarters.flatMap((quarter) => {
    const shared = {
      type: 'index' as const,
      companies: [],
      dateStatus: 'needs checking' as const,
      stance: 'watch' as const,
      researchNext: ['The S&P notice'],
      sources: [{ label: 'S&P DJI index news', url: 'https://www.spglobal.com/spdji/en/media-center/news-announcements/' }],
      notes: `ESTIMATED from a fixed rule, not confirmed by S&P. ${quarterNote(quarter)} Other changes can come at any time, with about 5 to 6 days' notice.`.replace('  ', ' '),
    }
    return [
      ...(quarter.state === 'expected'
        ? [{
            ...shared,
            id: `index-sp-notice-${quarter.quarter}`,
            date: quarter.notice,
            title: `${INDEXES}: notice of quarterly changes expected after the close (estimate)`,
            recommendation: 'Read the S&P news after the close. The companies are not known before.',
            whyItMatters: `S&P usually names the quarterly changes 17 days before they start. The change is expected on ${formatLongDate(quarter.change)}.`,
          }]
        : []),
      {
        ...shared,
        id: `index-sp-change-${quarter.quarter}`,
        date: quarter.change,
        title: `${INDEXES}: quarterly changes expected before the open (estimate${quarter.state === 'expected' ? '' : quarter.state === 'not found' ? ', notice not found' : ', notice not checked'})`,
        recommendation: 'Wait for the S&P notice. The companies are not known before.',
        whyItMatters: 'The three indexes usually change together before the open on the Monday after the third Friday of the last month of a quarter.',
      },
    ]
  })
}

const researchedEvents = () => withWarnings([...COMPANY_EVENTS, ...ADDED_EVENTS, ...CONDITIONAL_EVENTS, ...ADDED_CONDITIONAL])

export function generateCalendar(start: string, end: string): CatalystEvent[] {
  const researched = researchedEvents()
  const dated = [
    ...researched,
    ...fetchedEvents(researched),
    ...quarterEvents(),
    ...rebalanceEvents(start, end, researched),
    ...opecEvents(),
    ...opexEvents(start, end),
  ].filter((event) => event.date !== 'conditional' && inRange(event.date, start, end))

  return dated
    .map(enrichEvent)
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title))
}

export function conditionalEvents(): CatalystEvent[] {
  const researched = researchedEvents()
  return [...researched, ...fetchedEvents(researched)]
    .filter((event) => event.date === 'conditional')
    .map(enrichEvent)
}

export function monthLabel(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' })
}

export function formatLongDate(value: string): string {
  if (value === 'conditional') return 'Date not set'
  return parseIso(value).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export { iso, parseIso }
