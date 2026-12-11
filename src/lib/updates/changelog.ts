// What changed in each version, from CHANGELOG.md, which is built into the app. Shown once after an update, in About,
// and with an available update: the Release workflow puts the newest versions' notes into latest.json in the same
// format (scripts/changelog.mjs), so the app can show everything since its own version.
import raw from '../../../CHANGELOG.md?raw'

export interface ReleaseNotes {
  version: string
  date: string | null
  groups: { title: string | null; items: string[] }[]
}

const VERSION_HEADING = /^##\s+\[?v?(\d+\.\d+\.\d+)\]?(?:\s+[—–-]\s+(\S+))?/

/** The versions in a changelog, in the order written (newest first). Sections without a version (Unreleased) are left out. */
export function parseChangelog(md: string): ReleaseNotes[] {
  const out: ReleaseNotes[] = []
  let release: ReleaseNotes | null = null
  let last: { items: string[] } | null = null
  for (const line of md.split(/\r?\n/)) {
    if (/^##\s/.test(line)) {
      const v = VERSION_HEADING.exec(line)
      release = v ? { version: v[1], date: v[2] ?? null, groups: [] } : null
      if (release) out.push(release)
      last = null
      continue
    }
    if (!release) continue
    const group = /^###\s+(.+?)\s*$/.exec(line)
    if (group) {
      release.groups.push({ title: group[1], items: [] })
      last = null
      continue
    }
    const item = /^\s*[-*]\s+(.+?)\s*$/.exec(line)
    if (item) {
      if (!release.groups.length) release.groups.push({ title: null, items: [] })
      last = release.groups[release.groups.length - 1]
      last.items.push(plain(item[1]))
    } else if (last && /^\s+\S/.test(line)) {
      // An item that goes on over more lines.
      last.items[last.items.length - 1] += ' ' + plain(line.trim())
    } else if (!line.trim()) last = null
  }
  return out.filter((r) => r.groups.some((g) => g.items.length))
}

/** Markdown marks taken out: the notes are shown as plain text. */
function plain(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
}

function parts(v: string): number[] {
  return v.replace(/^v/, '').split('-')[0].split('.').map((n) => Number(n) || 0)
}

/** Below 0 when a is older than b, above 0 when newer. */
export function compareVersions(a: string, b: string): number {
  const [x, y] = [parts(a), parts(b)]
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0)
  return 0
}

/** The versions after `after` (all of them for null) up to and including `upTo`, newest first. */
export function releasesBetween(list: ReleaseNotes[], after: string | null, upTo: string): ReleaseNotes[] {
  return list
    .filter((r) => (after === null || compareVersions(r.version, after) > 0) && compareVersions(r.version, upTo) <= 0)
    .sort((a, b) => compareVersions(b.version, a.version))
}

/** Every version of the app, up to this one. */
export const changelog = parseChangelog(raw)

/** What an available update brings: the versions in its notes that are newer than this one. */
export function updateNotes(update: { notes: string; currentVersion: string; version: string }): ReleaseNotes[] {
  return releasesBetween(parseChangelog(update.notes ?? ''), update.currentVersion || null, update.version)
}

const SEEN = 'readahead:whatsNew:seen'

/** Whether the app has been used before (anything it keeps), read before this start writes anything. */
export function usedBefore(): boolean {
  try {
    return [SEEN, 'readahead.settings', 'readahead:update:lastCheck'].some((k) => localStorage.getItem(k) !== null)
  } catch {
    return false
  }
}

/**
 * What changed since the version opened last, once after an update: nothing on a first start. From a version from
 * before this was kept, only this version's notes.
 */
export function takeWhatsNew(current: string, used: boolean): ReleaseNotes[] {
  let seen: string | null = null
  try {
    seen = localStorage.getItem(SEEN)
    if (seen === current) return []
    localStorage.setItem(SEEN, current)
  } catch {
    return []
  }
  if (!used) return []
  return seen === null
    ? changelog.filter((r) => r.version === current)
    : releasesBetween(changelog, seen, current)
}
