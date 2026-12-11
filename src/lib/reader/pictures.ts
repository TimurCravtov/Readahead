// Pictures in a book's pages: finding the one tapped, to open it in ui/ImageViewer.
import type { Picture } from '../ui/picture'

/** Smaller than this on the page (a letter, an ornament), it is not opened. */
const SMALLEST = 40

/** The picture at a tapped element in a book's page: an <img>, an SVG <image>, or a drawing (inline <svg>). */
export function pictureAt(target: EventTarget | null): Picture | null {
  const el = (target as Element | null)?.closest?.('img, svg')
  if (!el) return null
  const box = el.getBoundingClientRect()
  if (box.width < SMALLEST || box.height < SMALLEST) return null
  const doc = el.ownerDocument
  if (el.localName === 'img') {
    const img = el as HTMLImageElement
    const src = img.currentSrc || img.src
    return src ? { src, alt: img.alt.trim() } : null
  }
  // An <svg>: the picture inside it, or else the drawing itself.
  const image = el.querySelector('image')
  const href = image?.getAttribute('href') ?? image?.getAttributeNS('http://www.w3.org/1999/xlink', 'href')
  const alt = el.querySelector('title')?.textContent?.trim() ?? ''
  if (href) return { src: new URL(href, doc.baseURI).href, alt }
  const drawing = el.cloneNode(true) as SVGSVGElement
  drawing.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  if (!drawing.getAttribute('viewBox')) drawing.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`)
  const blob = new Blob([new XMLSerializer().serializeToString(drawing)], { type: 'image/svg+xml' })
  return { src: URL.createObjectURL(blob), alt, own: true }
}
