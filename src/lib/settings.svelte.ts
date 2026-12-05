/** Reader preferences, saved in localStorage and shared by the whole app. */

import { isMobile } from './platform'

export type ThemeName = 'system' | 'light' | 'dark' | 'sepia'
export type FontName = 'book' | 'serif' | 'sans' | 'mono'
export type LayoutName = 'scroll' | 'single' | 'double'
export type AlignName = 'book' | 'left' | 'justify'
export type HighlightStyleName = 'highlight' | 'underline'

export interface ReaderSettings {
  theme: ThemeName
  font: FontName
  /** Base text size in px. */
  fontSize: number
  layout: LayoutName
  /** Page margins, from MARGIN_MIN (almost none) to MARGIN_MAX (large). Named `margins` so values saved on the old 0-6 scale are ignored. */
  margins: number
  /** The reader moved the margin slider; until then a phone uses the minimum (see `load`). */
  marginsChosen: boolean
  // Text spacing. null means "Book": leave the book's own styling alone.
  /** Space between lines, as a multiple of the font size. */
  lineHeight: number | null
  /** Space after each paragraph, in em. */
  paragraphSpacing: number | null
  /** First-line indent of each paragraph, in em. */
  indent: number | null
  align: AlignName
  /** The style the highlight toolbar starts with. */
  highlightStyle: HighlightStyleName
  /** Show the time and battery level while in full screen. */
  fullscreenInfo: boolean
  /** The animation when the page turns. */
  pageTurn: PageTurnName
}

export const FONT_SIZE_MIN = 12
export const FONT_SIZE_MAX = 36
export const DEFAULT_FONT_SIZE = 18
/** Ranges of the text spacing sliders; `start` is where the thumb sits while the value is "Book". */
export const LINE_HEIGHT = { min: 1, max: 2.5, step: 0.05, start: 1.5 }
export const PARAGRAPH_SPACING = { min: 0, max: 2.5, step: 0.1, start: 0.8 }
export const INDENT = { min: 0, max: 4, step: 0.25, start: 1.5 }

/** How a page turn looks: the time the slide takes (0: the page just changes). */
export type PageTurnName = 'off' | 'fast' | 'normal' | 'slow'

export const PAGE_TURNS: { id: PageTurnName; label: string; ms: number }[] = [
  { id: 'off', label: 'Off', ms: 0 },
  { id: 'fast', label: 'Fast', ms: 150 },
  { id: 'normal', label: 'Normal', ms: 300 },
  { id: 'slow', label: 'Slow', ms: 500 },
]

export const ALIGNS: { id: AlignName; label: string }[] = [
  { id: 'book', label: 'Book' },
  { id: 'left', label: 'Left' },
  { id: 'justify', label: 'Justify' },
]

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

const defaults: ReaderSettings = { theme: 'system', font: 'book', fontSize: DEFAULT_FONT_SIZE, layout: 'double',
  margins: isMobile ? MARGIN_MIN : MARGIN_DEFAULT,
  marginsChosen: false,
  lineHeight: null,
  paragraphSpacing: null,
  indent: null,
  align: 'book',
  highlightStyle: 'highlight',
  fullscreenInfo: true,
  pageTurn: 'normal',
}

function load(): ReaderSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<ReaderSettings>
    const s = { ...defaults }
    if (THEMES.some((t) => t.id === saved.theme)) s.theme = saved.theme!
    if (FONTS.some((f) => f.id === saved.font)) s.font = saved.font!
    if (LAYOUTS.some((l) => l.id === saved.layout)) s.layout = saved.layout!
    if (typeof saved.fontSize === 'number') s.fontSize = clampSize(saved.fontSize)
    // Margins saved before the reader ever chose one are just the old default: a phone starts from the minimum.
    if (typeof saved.margins === 'number' && (saved.marginsChosen || !isMobile)) s.margins = clampMargin(saved.margins)
    s.marginsChosen = saved.marginsChosen === true
    if (ALIGNS.some((a) => a.id === saved.align)) s.align = saved.align!
    if (saved.highlightStyle === 'highlight' || saved.highlightStyle === 'underline') s.highlightStyle = saved.highlightStyle
    if (typeof saved.fullscreenInfo === 'boolean') s.fullscreenInfo = saved.fullscreenInfo
    if (PAGE_TURNS.some((p) => p.id === saved.pageTurn)) s.pageTurn = saved.pageTurn!
    s.lineHeight = clampOrNull(saved.lineHeight, LINE_HEIGHT)
    s.paragraphSpacing = clampOrNull(saved.paragraphSpacing, PARAGRAPH_SPACING)
    s.indent = clampOrNull(saved.indent, INDENT)
    return s
  } catch {
    return { ...defaults }
  }
}

const clampSize = (n: number) => Math.min(FONT_SIZE_MAX, Math.max(FONT_SIZE_MIN, Math.round(n)))
const clampOrNull = (n: unknown, r: { min: number; max: number }) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.min(r.max, Math.max(r.min, n)) : null
const clampMargin = (n: number) => Math.min(MARGIN_MAX, Math.max(MARGIN_MIN, Math.round(n)))

export const settings = $state<ReaderSettings>(load())

export function applyTheme() {
  document.documentElement.dataset.theme = settings.theme
}

export function updateSettings(patch: Partial<ReaderSettings>) {
  if (patch.fontSize !== undefined) patch.fontSize = clampSize(patch.fontSize)
  if (patch.margins !== undefined) {
    patch.margins = clampMargin(patch.margins)
    patch.marginsChosen = true
  }
  Object.assign(settings, patch)
  localStorage.setItem(KEY, JSON.stringify($state.snapshot(settings)))
  applyTheme()
}

// Apply the saved theme as soon as the app loads, before the first paint.
applyTheme()
