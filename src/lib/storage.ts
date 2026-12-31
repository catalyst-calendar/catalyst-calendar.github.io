const NOTES_KEY = 'catalyst-calendar-notes'
const WATCH_KEY = 'catalyst-calendar-watch'
const NOTIFY_KEY = 'catalyst-calendar-notify'

export function loadNotes(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(NOTES_KEY) || '{}') as Record<string, string>
  } catch {
    return {}
  }
}

export function saveNotes(notes: Record<string, string>) {
  localStorage.setItem(NOTES_KEY, JSON.stringify(notes))
}

export function loadWatch(): string[] {
  try {
    return JSON.parse(localStorage.getItem(WATCH_KEY) || '[]') as string[]
  } catch {
    return []
  }
}

export function saveWatch(ids: string[]) {
  localStorage.setItem(WATCH_KEY, JSON.stringify(ids))
}

export function loadNotify(): boolean {
  return localStorage.getItem(NOTIFY_KEY) === '1'
}

export function saveNotify(enabled: boolean) {
  localStorage.setItem(NOTIFY_KEY, enabled ? '1' : '0')
}
