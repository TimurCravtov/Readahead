// Pictures in a book: finding the one tapped, and saving it.
import { invoke } from '@tauri-apps/api/core'
import { save } from '@tauri-apps/plugin-dialog'
import { isMobile } from '../platform/platform'

export interface Picture {
  /** Where to load it from (a blob: address foliate made, or one made here for a drawing). */
  src: string
  /** What the book says it shows, if anything. */
  alt: string
  /** Its address was made here (a drawing), to be let go of when it is closed. */
  own?: boolean
}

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

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/avif': 'avif',
  'image/bmp': 'bmp',
}

/** Text as base64 of its UTF-8 bytes: request headers carry ASCII only. */
const ascii = (text: string) => btoa(Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join(''))

/**
 * Save a picture as `name` (its extension is added). A computer asks where, with a save dialog; a phone puts it in
 * Downloads/Readahead. Returns where it went, or null when the dialog was cancelled.
 */
export async function savePicture(src: string, name: string): Promise<string | null> {
  const blob = await (await fetch(src)).blob()
  const ext = EXTENSIONS[blob.type] ?? 'png'
  const file = `${name.replace(/[<>:"/\\|?*]+/g, ' ').trim() || 'Picture'}.${ext}`
  let headers: Record<string, string> = { 'x-name': ascii(file) }
  if (!isMobile) {
    const path = await save({ defaultPath: file, filters: [{ name: 'Picture', extensions: [ext] }] })
    if (!path) return null
    headers = { 'x-path': ascii(path) }
  }
  return invoke<string>('save_picture', await blob.arrayBuffer(), { headers })
}
