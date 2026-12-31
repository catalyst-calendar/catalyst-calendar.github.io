import { ADDED_CONDITIONAL, ADDED_EVENTS } from '../data/catalystAdds'
import { COMPANY_EVENTS, CONDITIONAL_EVENTS } from '../data/companyEvents'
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
      const date = iso(thirdFriday(year, month))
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

export function generateCalendar(start: string, end: string): CatalystEvent[] {
  const dated = [
    ...COMPANY_EVENTS,
    ...ADDED_EVENTS,
    ...CONDITIONAL_EVENTS.filter((event) => event.date !== 'conditional'),
    ...ADDED_CONDITIONAL.filter((event) => event.date !== 'conditional'),
    ...opecEvents(),
    ...opexEvents(start, end),
  ].filter((event) => inRange(event.date, start, end))

  return dated
    .map(enrichEvent)
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title))
}

export function conditionalEvents(): CatalystEvent[] {
  return [...CONDITIONAL_EVENTS, ...ADDED_CONDITIONAL]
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
