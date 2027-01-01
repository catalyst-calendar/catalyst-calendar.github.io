import { useEffect, useMemo, useState } from 'react'
import {
  conditionalEvents,
  defaultWindow,
  formatLongDate,
  generateCalendar,
  iso,
  monthLabel,
  parseIso,
  quarterNote,
} from './lib/calendar'
import { CHECKS, FAILED, QUARTERS } from './lib/fetched'
import { loadNotes, loadNotify, loadWatch, saveNotes, saveNotify, saveWatch } from './lib/storage'
import { TYPE_LABELS, type CatalystEvent, type CatalystType, type Direction } from './types'
import './App.css'

const ALL_TYPES = Object.keys(TYPE_LABELS) as CatalystType[]

const CHECK_LINES: [CatalystType, string][] = [
  ['deal', 'Merger votes, moved meetings and closed deals, from SEC filings. Court hearings only when a filing names a new date.'],
  ['lockup', 'Estimates from SEC prospectuses, and early releases. Lockups in stages are not rechecked.'],
  ['fda', 'Dates that companies name in SEC filings, and approvals in openFDA. Companies that do not file with the SEC are not rechecked.'],
  ['dividend', 'Record dates in SEC filings. Many companies announce regular dividends elsewhere; those say so in their notes.'],
  ['buyback', 'New programs, offers to holders and newer figures, from SEC filings.'],
  ['spinoff', 'New companies registered with the SEC, and dates named in filings. A spin-off registered in another way can be missed. Plans without a date are listed under "No fixed date yet".'],
  ['index', 'S&P index news, read only when the update is run on a computer, because S&P refuses the automatic job. Changes announced after this day are missing. Quarterly rebalance days are calculated. Nasdaq-100 changes are not checked.'],
  ['opec', 'Not checked automatically, because the OPEC site refuses automatic visitors. Last checked by hand on Dec 30, 2026.'],
  ['opex', 'Calculated from a fixed rule.'],
]

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}

/** Everything a person may search for: names, tickers, parents, indexes and notes. */
const matches = (event: CatalystEvent, query: string) =>
  [event.title, event.recommendation, event.analysis, event.direction, event.notes ?? '', TYPE_LABELS[event.type], ...event.companies.map((company) => `${company.ticker} ${company.name} ${company.detail ?? ''}`)]
    .join(' ')
    .toLowerCase()
    .includes(query)

/** Spin-offs, and index changes that name a company. SPX and NDX stand for a whole index. */
const isNewcomer = (event: CatalystEvent) =>
  event.type === 'spinoff' || (event.type === 'index' && event.companies.some((company) => !['SPX', 'NDX'].includes(company.ticker)))

function Badge({ event }: { event: CatalystEvent }) {
  const text = event.movedFrom ? 'Moved' : event.dateStatus === 'needs checking' && !event.id.startsWith('sec-lockup') ? 'Check date' : event.isNew ? 'New' : ''
  return text ? <span className="badge">{text}</span> : null
}

export default function App() {
  const initial = defaultWindow()
  const [start, setStart] = useState(initial.start)
  const [end, setEnd] = useState(initial.end)
  const [cursor, setCursor] = useState(() => startOfMonth(parseIso(initial.start)))
  const [selectedDate, setSelectedDate] = useState(initial.start)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [types, setTypes] = useState<CatalystType[]>(ALL_TYPES.filter((type) => type !== 'conditional'))
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [watch, setWatch] = useState<string[]>([])
  const [notify, setNotify] = useState(false)
  const [view, setView] = useState<'calendar' | 'list'>('calendar')
  const [directions, setDirections] = useState<Direction[]>(['buy', 'sell', 'neutral'])

  useEffect(() => {
    setNotes(loadNotes())
    setWatch(loadWatch())
    setNotify(loadNotify())
  }, [])

  const events = useMemo(() => generateCalendar(start, end), [start, end])
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return events.filter((event) => {
      if (!types.includes(event.type)) return false
      if (!directions.includes(event.direction)) return false
      return !q || matches(event, q)
    })
  }, [events, query, types, directions])

  const byDate = useMemo(() => {
    const map = new Map<string, CatalystEvent[]>()
    for (const event of filtered) {
      const list = map.get(event.date) ?? []
      list.push(event)
      map.set(event.date, list)
    }
    // The day cell shows only a few marks, so new companies come first.
    for (const list of map.values()) list.sort((a, b) => Number(isNewcomer(b)) - Number(isNewcomer(a)))
    return map
  }, [filtered])

  const today = iso(new Date())
  const todayEvents = filtered.filter((event) => event.date === today)
  const upcoming = filtered.filter((event) => event.date >= today).slice(0, 8)
  const newcomers = events.filter((event) => isNewcomer(event) && event.date >= today)
  const selectedEvents = byDate.get(selectedDate) ?? []
  const selected = filtered.find((event) => event.id === selectedId) ?? selectedEvents[0] ?? null
  const undated = conditionalEvents().filter(
    (event) => directions.includes(event.direction) && types.includes(event.type) && matches(event, query.trim().toLowerCase()),
  )

  useEffect(() => {
    if (!notify || todayEvents.length === 0) return
    if (!('Notification' in window) || Notification.permission !== 'granted') return
    const key = `catalyst-notified-${today}`
    if (sessionStorage.getItem(key)) return
    const titles = todayEvents.slice(0, 4).map((event) => event.title).join(' · ')
    new Notification('Catalyst calendar: today', {
      body: `${todayEvents.length} scheduled event${todayEvents.length === 1 ? '' : 's'}: ${titles}`,
    })
    sessionStorage.setItem(key, '1')
  }, [notify, today, todayEvents])

  function regenerate() {
    const window = defaultWindow(new Date())
    setStart(window.start)
    setEnd(window.end)
    setCursor(startOfMonth(parseIso(window.start)))
    setSelectedDate(window.start)
  }

  function toggleType(type: CatalystType) {
    setTypes((current) => (current.includes(type) ? current.filter((item) => item !== type) : [...current, type]))
  }

  function toggleDirection(direction: Direction) {
    setDirections((current) =>
      current.includes(direction) ? current.filter((item) => item !== direction) : [...current, direction],
    )
  }

  function toggleWatch(id: string) {
    setWatch((current) => {
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
      saveWatch(next)
      return next
    })
  }

  function updateNote(id: string, value: string) {
    setNotes((current) => {
      const next = { ...current, [id]: value }
      saveNotes(next)
      return next
    })
  }

  async function enableNotify() {
    if (!('Notification' in window)) return
    const permission = await Notification.requestPermission()
    const enabled = permission === 'granted'
    setNotify(enabled)
    saveNotify(enabled)
  }

  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const firstWeekday = startOfMonth(cursor).getDay()
  const totalDays = daysInMonth(year, month)
  const cells = [...Array(firstWeekday).fill(null), ...Array.from({ length: totalDays }, (_, i) => i + 1)]

  return (
    <div className="app">
      <header className="top">
        <div>
          <p className="eyebrow">Scheduled catalysts · dates first</p>
          <h1>Catalyst Calendar</h1>
          <p className="lede">
            Window of material buybacks, spin-offs, index changes, lockups, dividends, FDA dates, merger votes, OpEx, and OPEC+ oil-production meetings.
            Each event has a buy, sell, or neutral lean from the Dec 30, 2026 research snapshot. These are not
            personalized trade instructions.
          </p>
          <p className="lede">
            <strong>S&amp;P index news last checked: {formatLongDate(CHECKS.index)}.</strong>{FAILED.index ? ` S&P did not answer on ${formatLongDate(FAILED.index)}, so newer changes may be missing.` : ''} Spin-offs last checked: {CHECKS.spinoff ? formatLongDate(CHECKS.spinoff) : 'not yet'}.
          </p>
          <details className="checks">
            <summary>When each kind of date was last checked</summary>
            <ul>
              {CHECK_LINES.map(([type, text]) => (
                <li key={type}>
                  <strong>{TYPE_LABELS[type]}:</strong> {CHECKS[type] ? `${formatLongDate(CHECKS[type])}. ` : ''}{text}
                </li>
              ))}
            </ul>
            <p>The checks run on Monday, Wednesday and Friday. If a source does not answer, its last good list and date stay.</p>
          </details>
        </div>
        <div className="top-actions">
          <button type="button" onClick={regenerate}>
            Rebuild window
          </button>
          <button type="button" className={notify ? 'on' : ''} onClick={enableNotify}>
            {notify ? 'Alerts on' : 'Enable alerts'}
          </button>
        </div>
      </header>

      <section className="banner">
        <div>
          <strong>{todayEvents.length ? `${todayEvents.length} event${todayEvents.length === 1 ? '' : 's'} today` : 'No filtered events today'}</strong>
          <p>
            {todayEvents.length
              ? todayEvents.map((event) => event.title).join(' · ')
              : 'The next scheduled items are listed on the right. Dates can still move; recheck the source before acting.'}
          </p>
        </div>
        <div className="range">
          <label>
            From
            <input type="date" value={start} onChange={(event) => setStart(event.target.value)} />
          </label>
          <label>
            To
            <input type="date" value={end} onChange={(event) => setEnd(event.target.value)} />
          </label>
        </div>
      </section>

      <section className="toolbar">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search ticker, company, or event"
        />
        <div className="filters">
          {ALL_TYPES.filter((type) => type !== 'conditional').map((type) => (
            <button
              key={type}
              type="button"
              aria-pressed={types.includes(type)} className={types.includes(type) ? `chip ${type} on` : `chip ${type}`}
              onClick={() => toggleType(type)}
            >
              {TYPE_LABELS[type]}
            </button>
          ))}
        </div>
        <div className="filters">
          {(['buy', 'sell', 'neutral'] as Direction[]).map((direction) => (
            <button
              key={direction}
              type="button"
              aria-pressed={directions.includes(direction)} className={directions.includes(direction) ? `chip dir-${direction} on` : `chip dir-${direction}`}
              onClick={() => toggleDirection(direction)}
            >
              {direction}
            </button>
          ))}
        </div>
        <div className="view-toggle">
          <button type="button" aria-pressed={view === 'calendar'} className={view === 'calendar' ? 'on' : ''} onClick={() => setView('calendar')}>
            Calendar
          </button>
          <button type="button" aria-pressed={view === 'list'} className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}>
            List
          </button>
        </div>
      </section>

      <div className="layout">
        <main>
          {view === 'calendar' ? (
            <section className="calendar-card">
              <div className="month-nav">
                <button type="button" onClick={() => setCursor(new Date(year, month - 1, 1))}>
                  Previous
                </button>
                <h2>{monthLabel(year, month)}</h2>
                <button type="button" onClick={() => setCursor(new Date(year, month + 1, 1))}>
                  Next
                </button>
              </div>
              <div className="weekdays">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                  <span key={day}>{day}</span>
                ))}
              </div>
              <div className="grid">
                {cells.map((day, index) => {
                  if (!day) return <div key={`empty-${index}`} className="cell empty" />
                  const date = iso(new Date(year, month, day))
                  const dayEvents = byDate.get(date) ?? []
                  return (
                    <button
                      key={date}
                      type="button"
                      className={[
                        'cell',
                        date === selectedDate ? 'selected' : '',
                        date === today ? 'today' : '',
                        dayEvents.length ? 'has-events' : '',
                      ].join(' ')}
                      onClick={() => {
                        setSelectedDate(date)
                        setSelectedId(dayEvents[0]?.id ?? null)
                      }}
                    >
                      <span className="day-num">{day}</span>
                      <span className="dots">
                        {dayEvents.slice(0, 4).map((event) => (
                          <i key={event.id} className={event.type} />
                        ))}
                      </span>
                      {dayEvents.length > 0 && <em>{dayEvents.length}</em>}
                    </button>
                  )
                })}
              </div>
            </section>
          ) : (
            <section className="list-card">
              {filtered.length === 0 && <p className="muted">No events match these filters.</p>}
              {filtered.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  className={selected?.id === event.id ? 'list-row selected' : 'list-row'}
                  onClick={() => {
                    setSelectedDate(event.date)
                    setSelectedId(event.id)
                  }}
                >
                  <span>{formatLongDate(event.date)}</span>
                  <strong>
                    {event.title} <Badge event={event} />
                  </strong>
                  <em>
                    {event.direction.toUpperCase()} · {event.companies.map((company) => company.ticker).join(', ') || 'companies not known yet'}
                  </em>
                </button>
              ))}
            </section>
          )}

          <section className="day-card">
            <h3>{formatLongDate(selectedDate)}</h3>
            {selectedEvents.length === 0 ? (
              <p className="muted">No filtered events on this date.</p>
            ) : (
              selectedEvents.map((event) => (
                <button
                  key={event.id}
                  type="button"
                  className={selected?.id === event.id ? 'event-pill selected' : 'event-pill'}
                  onClick={() => setSelectedId(event.id)}
                >
                  <i className={event.type} />
                  <span>
                    <strong>{event.title}</strong>
                    <Badge event={event} />
                    <small>
                      {TYPE_LABELS[event.type]}
                      {event.timeEt ? ` · ${event.timeEt} ET` : ''}
                      {` · ${event.direction.toUpperCase()} · ${event.companies.map((company) => company.ticker).join(', ') || 'companies not known yet'}`}
                    </small>
                  </span>
                </button>
              ))
            )}
          </section>

          <article className="side-card">
            <h3>New companies and index changes</h3>
            {newcomers.length === 0 && <p className="muted">None in this window.</p>}
            {newcomers.map((event) => (
              <button
                key={event.id}
                type="button"
                className="upcoming"
                onClick={() => {
                  setQuery('')
                  setTypes((current) => (current.includes(event.type) ? current : [...current, event.type]))
                  setDirections((current) => (current.includes(event.direction) ? current : [...current, event.direction]))
                  setSelectedDate(event.date)
                  setSelectedId(event.id)
                  setCursor(startOfMonth(parseIso(event.date)))
                }}
              >
                <span>
                  {formatLongDate(event.date)} · {TYPE_LABELS[event.type]}
                </span>
                <strong>
                  {event.title} <Badge event={event} />
                </strong>
              </button>
            ))}
          </article>

          <article className="side-card">
            <h3>S&amp;P quarterly changes (estimates)</h3>
            <p className="muted">
              S&amp;P 500, MidCap 400 and SmallCap 600 usually change together. These days come from a fixed rule and are not confirmed by S&amp;P. Other changes can come at any time, with about 5 to 6 days&apos; notice.
            </p>
            {QUARTERS.map((quarter) => (
              <div key={quarter.quarter} className="undated">
                <strong>Change {formatLongDate(quarter.change)}</strong>
                <p>
                  {quarter.state === 'expected' ? `Notice expected ${formatLongDate(quarter.notice)}. ` : ''}
                  {quarterNote(quarter)}
                </p>
              </div>
            ))}
          </article>
        </main>

        <aside>
          {selected ? (
            <article className="detail">
              <p className="eyebrow">
                {TYPE_LABELS[selected.type]} · {selected.dateStatus} date
              </p>
              <h2>{selected.title}</h2>
              <p className={`call dir-${selected.direction}`}>
                {selected.direction.toUpperCase()} · {selected.confidence} confidence · as of {selected.asOf}
              </p>
              <p className="when">
                {formatLongDate(selected.date)}
                {selected.timeEt ? ` · ${selected.timeEt} ET` : ''}
                {selected.movedFrom ? ` · moved from ${formatLongDate(selected.movedFrom)}` : ''}
              </p>
              <button type="button" className={watch.includes(selected.id) ? 'on' : ''} onClick={() => toggleWatch(selected.id)}>
                {watch.includes(selected.id) ? 'Watching for later research' : 'Save for later research'}
              </button>
              <h3>Companies / instruments</h3>
              {selected.companies.length === 0 && <p className="muted">Not known yet.</p>}
              <ul>
                {selected.companies.map((company) => (
                  <li key={`${company.ticker}-${company.name}`}>
                    <strong>{company.ticker}</strong> {company.name}
                    {company.detail ? <span> — {company.detail}</span> : null}
                  </li>
                ))}
              </ul>
              <h3>Analysis</h3>
              <p>{selected.analysis}</p>
              <h3>Watch note</h3>
              <p>{selected.recommendation}</p>
              <h3>Why the date matters</h3>
              <p>{selected.whyItMatters}</p>
              {selected.notes ? <p className="muted">{selected.notes}</p> : null}
              <h3>Research later</h3>
              <ul>
                {selected.researchNext.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <h3>Sources</h3>
              <ul>
                {selected.sources.map((source) => (
                  <li key={source.url}>
                    <a href={source.url} target="_blank" rel="noreferrer">
                      {source.label}
                    </a>
                  </li>
                ))}
              </ul>
              <h3>Your notes</h3>
              <textarea
                value={notes[selected.id] ?? ''}
                onChange={(event) => updateNote(selected.id, event.target.value)}
                placeholder="Write what you want to check later. Saved in this browser."
              />
            </article>
          ) : (
            <article className="detail">
              <h2>Pick a date</h2>
              <p>Select a day to see companies, the watch note, and a place for later research.</p>
            </article>
          )}

          <article className="side-card">
            <h3>Coming up</h3>
            {upcoming.length === 0 && <p className="muted">No upcoming events match these filters.</p>}
            {upcoming.map((event) => (
              <button
                key={event.id}
                type="button"
                className="upcoming"
                onClick={() => {
                  setSelectedDate(event.date)
                  setSelectedId(event.id)
                  setCursor(startOfMonth(parseIso(event.date)))
                }}
              >
                <span>{formatLongDate(event.date)}</span>
                <strong>
                  {event.direction.toUpperCase()} · {event.title}
                </strong>
              </button>
            ))}
          </article>

          <article className="side-card">
            <h3>No fixed date yet</h3>
            {undated.length === 0 && <p className="muted">No undated events match these filters.</p>}
            {undated.map((event) => (
              <div key={event.id} className="undated">
                <strong>
                  {event.direction.toUpperCase()} · {event.title}
                </strong>
                <p>{event.type === 'spinoff' ? event.notes : event.analysis}</p>
                {event.type === 'spinoff' && (
                  <a href={event.sources[0].url} target="_blank" rel="noreferrer">
                    {event.sources[0].label}
                  </a>
                )}
              </div>
            ))}
          </article>
        </aside>
      </div>

      <footer>
        Research snapshot as of Dec 30, 2026. Buy / sell / neutral calls are directional leans from public prices,
        filings, and catalyst mechanics. They are not personalized advice, and they can be wrong. Recheck the source
        before acting.
      </footer>
    </div>
  )
}
