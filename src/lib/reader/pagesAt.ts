import type { FoliateView } from '../formats/foliate'
import type { PagesNow, Rect } from '../plugins/reading'

const round = (v: number) => Math.round(v * 100) / 100
const rectOf = (r: DOMRect, from: Rect): Rect => ({ x: round(r.left - from.x), y: round(r.top - from.y), width: round(r.width), height: round(r.height) })

/** Where the pages of a PDF or a comic are in the window: all the room they have, without the scrollbars. */
export function placeOfPages(v: FoliateView): Rect | null {
  const r = v.renderer.getBoundingClientRect()
  if (!r.width || !r.height) return null
  return { x: round(r.left), y: round(r.top), width: round(v.renderer.clientWidth), height: round(v.renderer.clientHeight) }
}

/** The pages on screen, as measured from the corner of that room. */
export function pagesOf(v: FoliateView, from: Rect, inverted: boolean): PagesNow {
  const pages = (v.renderer.getContents?.() ?? []).flatMap(({ doc, index }: { doc: Document | null; index?: number }) => {
    const frame = doc?.defaultView?.frameElement
    const box = frame?.parentElement
    // One that is still being drawn for a turn is out of sight.
    if (!frame || !box || index == null || 'next' in box.dataset) return []
    const at = rectOf(frame.getBoundingClientRect(), from)
    if (!at.width || at.y > from.height || at.y + at.height < 0 || at.x > from.width || at.x + at.width < 0) return []
    const wide = parseFloat(/width=([\d.]+)/.exec(doc.querySelector('meta[name="viewport"]')?.getAttribute('content') ?? '')?.[1] ?? '')
    return [{ index, ...at, scale: wide ? at.width / wide : 1, shown: rectOf(box.getBoundingClientRect(), from) }]
  })
  return { pages, inverted, scrolls: v.renderer.hasAttribute('scroll') }
}
