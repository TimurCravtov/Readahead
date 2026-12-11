// A picture to show over the whole screen (ui/ImageViewer), and saving it.
import { invoke } from '@tauri-apps/api/core'
import { save } from '@tauri-apps/plugin-dialog'
import { isMobile } from '../platform/platform'

export interface Picture {
  /** Where to load it from: a blob: address (a picture in a book), or a file of the library (a cover). */
  src: string
  /** What the book says it shows, if anything. */
  alt: string
  /** Its address was made here (a drawing), to be let go of when it is closed. */
  own?: boolean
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
