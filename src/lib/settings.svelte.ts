/** Reader preferences, saved in localStorage and shared by the whole app. */

export type ThemeName = 'system' | 'light' | 'dark' | 'sepia'
export type FontName = 'book' | 'serif' | 'sans' | 'mono'
export type LayoutName = 'scroll' | 'single' | 'double'

export interface ReaderSettings {
  theme: ThemeName
  font: FontName
  /** Base text size in px. */
  fontSize: number
  layout: LayoutName
  /** Page margins, from MARGIN_MIN (almost none) to MARGIN_MAX (large). Named `margins` so values saved on the old 0-6 scale are ignored. */
  margins: number
}

export const FONT_SIZE_MIN = 12
export const FONT_SIZE_MAX = 36
export const MARGIN_MIN = 0
export const MARGIN_MAX = 10
/** foliate's own defaults (7%, 48px, 720px) sit at this step. */
export const MARGIN_DEFAULT = 6

/**
 * What a margin step means for foliate's paginator:
 * - gap: side padding as a share of the window (also the space between two columns)
 * - margin: top and bottom padding
 * - maxInlineSize: widest a column of text may get. On a wide window this is
 *   what makes the margins grow, so step 0 lifts the cap (text runs edge to
 *   edge) and the top steps narrow the column.
 * Step 0 keeps a 1% gap so two columns never touch.
 */
export function marginValues(step: number) {
  const s = Number.isFinite(step)
    ? Math.min(MARGIN_MAX, Math.max(MARGIN_MIN, Math.round(step)))
    : MARGIN_DEFAULT
  const gap = s <= MARGIN_DEFAULT ? 1 + s : 7 + (s - MARGIN_DEFAULT) * 2.5
  const margin = s <= MARGIN_DEFAULT ? 4 + s * (44 / 6) : 48 + (s - MARGIN_DEFAULT) * 10
  const maxInlineSize = s <= MARGIN_DEFAULT ? 2400 - s * 280 : 720 - (s - MARGIN_DEFAULT) * 60
  return { gap: `${gap}%`, margin: `${Math.round(margin)}px`, maxInlineSize: `${maxInlineSize}px` }
}

/** Preview colors for the theme picker (the real ones live in style.css). */
export const THEMES: { id: ThemeName; label: string; bg: string; fg: string }[] = [
  { id: 'system', label: 'System', bg: 'linear-gradient(135deg, #fbfaf7 50%, #17171a 50%)', fg: '#888' },
  { id: 'light', label: 'Light', bg: '#fbfaf7', fg: '#1d1d1b' },
  { id: 'dark', label: 'Dark', bg: '#17171a', fg: '#e6e4dd' },
  { id: 'sepia', label: 'Sepia', bg: '#f4ecd8', fg: '#433422' },
]

/** `stack` is null for "Book default": the book's own font is left alone. */
export const FONTS: { id: FontName; label: string; stack: string | null }[] = [
  { id: 'book', label: 'Book default', stack: null },
  {
    id: 'serif',
    label: 'Serif',
    stack: "Georgia, 'Iowan Old Style', 'Palatino Linotype', Palatino, 'Times New Roman', serif",
  },
  {
    id: 'sans',
    label: 'Sans-serif',
    stack: "system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  },
  { id: 'mono', label: 'Monospace', stack: "'Cascadia Mono', Consolas, Menlo, 'DejaVu Sans Mono', monospace" },
]

export const LAYOUTS: { id: LayoutName; label: string }[] = [
  { id: 'scroll', label: 'Scroll' },
  { id: 'single', label: '1 column' },
  { id: 'double', label: '2 columns' },
]

const KEY = 'readahead.settings'

const defaults: ReaderSettings = { theme: 'system', font: 'book', fontSize: 18, layout: 'double', margins: MARGIN_DEFAULT }

function load(): ReaderSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<ReaderSettings>
    const s = { ...defaults }
    if (THEMES.some((t) => t.id === saved.theme)) s.theme = saved.theme!
    if (FONTS.some((f) => f.id === saved.font)) s.font = saved.font!
    if (LAYOUTS.some((l) => l.id === saved.layout)) s.layout = saved.layout!
    if (typeof saved.fontSize === 'number') s.fontSize = clampSize(saved.fontSize)
    if (typeof saved.margins === 'number') s.margins = clampMargin(saved.margins)
    return s
  } catch {
    return { ...defaults }
  }
}

const clampSize = (n: number) => Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, Math.round(n)))
const clampMargin = (n: number) => Math.min(MARGIN_MAX, Math.max(MARGIN_MIN, Math.round(n)))

export const settings = $state<ReaderSettings>(load())

export function applyTheme() {
  document.documentElement.dataset.theme = settings.theme
}

export function updateSettings(patch: Partial<ReaderSettings>) {
  if (patch.fontSize !== undefined) patch.fontSize = clampSize(patch.fontSize)
  if (patch.margins !== undefined) patch.margins = clampMargin(patch.margins)
  Object.assign(settings, patch)
  localStorage.setItem(KEY, JSON.stringify($state.snapshot(settings)))
  applyTheme()
}

// Apply the saved theme as soon as the app loads, before the first paint.
applyTheme()
