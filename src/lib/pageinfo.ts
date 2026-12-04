import type { FoliateRelocate, PageInfo } from './foliate'

/**
 * Current page and total page count, using the same approach as Readest.
 *
 * Reflowable books (EPUB, MOBI, FB2): pages are foliate's "locations", fixed
 * chunks of about 1500 characters across the whole book. The numbers don't
 * change with window size or font, so a page number always points at the
 * same text. Foliate rounds a location down, so on the very last screen we
 * pin `current` to the last page so the book ends at "N of N".
 *
 * Fixed-layout books (comics, fixed-layout EPUB): one spine section is one
 * page, so the section index is the page.
 */
export function pageInfoFrom(
  detail: FoliateRelocate,
  isFixedLayout: boolean,
  atEnd: boolean,
): PageInfo | null {
  if (isFixedLayout) return detail.section ?? null
  const loc = detail.location
  if (!loc) return null
  return {
    current: atEnd && loc.total > 0 ? loc.total - 1 : loc.current,
    next: loc.next,
    total: loc.total,
  }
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
