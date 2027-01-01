// @ts-ignore: vendored, without types.
import { collapse, compare, parse } from '../../../vendor/foliate-js/epubcfi.js'

/**
 * Whether `matchCfi` starts at or before the end of `limitCfi`.
 * Used for spoiler-free "Up to here" search: matches earlier in the book or on the current
 * visible page pass; anything past the end of the current page is excluded.
 */
export function isAtOrBefore(matchCfi: string, limitCfi: string): boolean {
  try {
    const matchStart = collapse(parse(matchCfi), false)
    const limitEnd = collapse(parse(limitCfi), true)
    // A whole-page/section CFI (e.g. a PDF page without a text range) has no local path:
    // include everything in that section and earlier.
    const hasLocalLimit = Array.isArray(limitEnd) && limitEnd.length > 1 && limitEnd[1].length > 0
    if (!hasLocalLimit && Array.isArray(matchStart) && Array.isArray(limitEnd)) {
      return compare([matchStart[0]], [limitEnd[0]]) <= 0
    }
    return compare(matchStart, limitEnd) <= 0
  } catch {
    return true
  }
}
