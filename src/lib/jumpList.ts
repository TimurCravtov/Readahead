// Windows: right-clicking Readahead on the taskbar lists the books read last, and "Open a book…" (jumplist.rs).
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { coverUrl, listBooks, type Book } from './library'

const SHOWN = 5
const windows = /Windows/i.test(navigator.userAgent)
let last = ''

const ICON = 64

/** The cover as a square PNG: the whole cover, centred, the sides left clear. Null when there is none. */
async function icon(book: Book): Promise<number[] | null> {
  const url = coverUrl(book)
  if (!url) return null
  try {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = ICON
    const scale = ICON / Math.max(img.naturalWidth, img.naturalHeight)
    const w = img.naturalWidth * scale
    const h = img.naturalHeight * scale
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, (ICON - w) / 2, (ICON - h) / 2, w, h)
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
    return blob ? [...new Uint8Array(await blob.arrayBuffer())] : null
  } catch {
    return null
  }
}

/** A plus for "Open a book…", in the colour of the list's text (it follows Windows' light or dark mode). */
async function plusIcon(): Promise<number[] | null> {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = ICON
  const ctx = canvas.getContext('2d')!
  ctx.strokeStyle = matchMedia('(prefers-color-scheme: dark)').matches ? '#ffffff' : '#1a1a1a'
  ctx.lineWidth = ICON / 10
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(ICON / 2, ICON * 0.2)
  ctx.lineTo(ICON / 2, ICON * 0.8)
  ctx.moveTo(ICON * 0.2, ICON / 2)
  ctx.lineTo(ICON * 0.8, ICON / 2)
  ctx.stroke()
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
  return blob ? [...new Uint8Array(await blob.arrayBuffer())] : null
}

/** Keep the list to the books read last, newest first, with their covers. Only sent when it changed. */
export async function showRecentBooks(books: Book[]) {
  if (!windows) return
  const recent = books
    .filter((b) => b.lastReadAt)
    .sort((a, b) => b.lastReadAt! - a.lastReadAt!)
    .slice(0, SHOWN)
  const dark = matchMedia('(prefers-color-scheme: dark)').matches
  const now = JSON.stringify([dark, recent.map((b) => [b.id, b.title, b.coverPath])])
  if (now === last) return
  last = now
  const listed = await Promise.all(recent.map(async (b) => ({ id: b.id, title: b.title, icon: await icon(b) })))
  const addIcon = await plusIcon()
  if (now === last) invoke('set_recent_books', { books: listed, addIcon }).catch(console.warn)
}

/**
 * Do what the list was used for: open a book, or pick books to add. Both when the app was started from it and when
 * it was running already. Returns how to stop listening.
 */
export function onJumpList(open: (b: Book) => void, add: () => void): () => void {
  if (!windows) return () => {}
  const check = async () => {
    for (const ask of (await invoke<string[] | null>('take_asks')) ?? []) {
      if (ask === 'add') add()
      else if (ask.startsWith('book:')) {
        const book = (await listBooks()).find((b) => b.id === ask.slice(5))
        if (book) open(book)
      }
    }
  }
  check().catch(console.error)
  const off = listen('open-asks', () => check().catch(console.error))
  return () => off.then((stop) => stop(), console.error)
}
