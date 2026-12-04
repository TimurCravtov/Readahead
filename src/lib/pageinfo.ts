import type { FoliateRelocate, PageInfo } from './foliate'

/**
 * Screen-counted pages, the approach Readest uses with "stable page numbers"
 * turned off: one page is one screen, so an arrow press moves exactly one page.
 *
 * - Chapters we have rendered are measured: the paginator knows how many
 *   screens the chapter takes in the current layout.
 * - Chapters we haven't rendered yet are estimated from their byte size,
 *   using the bytes-per-screen ratio of the chapters we have measured.
 * - Book page = screens in all earlier chapters + screen within this chapter.
 *
 * Measurements depend on window size and font, so call `reset()` when the
 * layout changes.
 */

interface Section {
  size?: number
  linear?: string
}

/** Fallback before anything is measured: foliate's own location size. */
const DEFAULT_BYTES_PER_SCREEN = 1500

export class ScreenPages {
  #measured = new Map<number, number>()
  #sections: Section[]

  constructor(sections: Section[]) {
    this.#sections = sections
  }

  reset() {
    this.#measured.clear()
  }

  /** Record how many screens chapter `spine` takes in the current layout. */
  record(spine: number, screens: number) {
    if (screens > 0) this.#measured.set(spine, screens)
  }

  #map() {
    let measuredBytes = 0
    let measuredScreens = 0
    for (const [spine, screens] of this.#measured) {
      const s = this.#sections[spine]
      if (!s || s.linear === 'no') continue
      measuredBytes += s.size ?? 0
      // The last screen of a chapter is on average half full.
      measuredScreens += screens - 0.5
    }
    const bytesPerScreen =
      measuredBytes > 0 && measuredScreens > 0
        ? measuredBytes / measuredScreens
        : DEFAULT_BYTES_PER_SCREEN

    const counts: number[] = []
    const starts: number[] = []
    let total = 0
    this.#sections.forEach((s, spine) => {
      const size = s.size ?? 0
      const count =
        s.linear === 'no'
          ? 0
          : (this.#measured.get(spine) ?? (size > 0 ? Math.floor(size / bytesPerScreen) + 1 : 0))
      counts.push(count)
      starts.push(total)
      total += count
    })
    return { counts, starts, total }
  }

  /** Zero-based book page for screen `page` (zero-based) of chapter `spine`. */
  pageAt(spine: number, page: number, atEnd: boolean): PageInfo {
    const { counts, starts, total } = this.#map()
    const count = counts[spine] ?? 0
    const start = starts[spine] ?? total
    let current =
      count === 0 ? Math.max(0, Math.min(start, total - 1)) : start + Math.min(Math.max(0, page), count - 1)
    const fixedTotal = Math.max(total, current + 1)
    // A short last chapter can share the final screen: the end reads N / N.
    if (atEnd) current = fixedTotal - 1
    return { current, total: fixedTotal }
  }
}

/** Renderer state we read on every relocate. */
interface Renderer {
  page?: number
  pages?: number
  atEnd?: boolean
}

/**
 * Page info for a relocate event. Fixed-layout books (comics, fixed-layout
 * EPUB) have one section per page, so the section index is the page.
 */
export function pageInfoFrom(
  detail: FoliateRelocate,
  isFixedLayout: boolean,
  renderer: Renderer,
  screens: ScreenPages | null,
): PageInfo | null {
  if (isFixedLayout) return detail.section ?? null
  const spine = detail.section?.current
  if (spine == null || !screens || renderer.page == null || renderer.pages == null) return null
  // Upstream foliate pads every chapter with one blank screen on each side.
  const chapterScreens = renderer.pages - 2
  screens.record(spine, chapterScreens)
  return screens.pageAt(spine, renderer.page - 1, renderer.atEnd ?? false)
}

/** "12 / 340" style label; `current` is zero-based. */
export function formatPage(info: PageInfo | null): string {
  if (!info || info.total <= 0 || info.current < 0) return ''
  return `${info.current + 1} / ${info.total}`
}

/** Percent read, one decimal mid-book on long books, 100 on the last page. */
export function formatPercent(info: PageInfo | null): string {
  if (!info || info.total <= 0 || info.current < 0) return ''
  const n = info.current + 1
  const digits = n < info.total && info.total > 100 ? 1 : 0
  return `${((n / info.total) * 100).toFixed(digits)}%`
}
