import type { Book } from '../library/library'

/** Where the reader is in the open book, as plugins see it. */
export interface Position {
  cfi: string
  /** 0..1 through the book. */
  progress: number
  chapter: string
  page: number | null
  pages: number | null
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}
/** The pages on screen of a book whose pages are pictures, measured from the corner of the room they are in. */
export interface PagesNow {
  pages: (Rect & {
    /** Which page it is, from 0. */
    index: number
    /** How many pixels a point of the page is. */
    scale: number
    /** The part that is shown: less than the page if its edges are cut off. */
    shown: Rect
  })[]
  /** Dark pages are on: what is light is shown dark. */
  inverted: boolean
  /** The pages are under each other, and not turned. */
  scrolls: boolean
}
/** What a plugin's layer over the pages needs of them (pageLayer.ts). */
export interface OnPages {
  /** Where they are in the window. */
  place(): Rect | null
  pages(from: Rect): PagesNow
  scrollBy(dx: number, dy: number): void
  /** `at`: what stays where it is, in the window. */
  zoomBy(ratio: number, at: { x: number; y: number }): void
  /** As the mouse wheel does over the pages. */
  wheel(e: { dx: number; dy: number; ctrl: boolean; x: number; y: number }): void
  /** Leave these marks of the file (annotations, by pdf.js's names for them) out of the picture of the pages; [] for none. */
  hideMarks(ids: string[]): void
}

export type Kind = 'highlights' | 'bookmarks' | 'characters'

/** The open book, for plugins: what the reader (Reader.svelte) lets them do with it. */
export interface Reading {
  book: Book
  /** Comics and PDFs: their pages are pictures, with no text to restyle. */
  fixedLayout: boolean
  position(): Position | null
  /** null where the pages are text. */
  onPages: OnPages | null
  goTo(cfi: string): Promise<void>
  next(): Promise<void>
  previous(): Promise<void>
  /** The chapters on screen. */
  docs(): Document[]
  /** The words on the page. */
  pageText(): string
  /** A plugin (in any window) changed one of the book's lists: read it again. */
  changed(kind: Kind): void
}

let now: Reading | null = null
const listeners = new Set<(book: Reading | null, before: Reading | null) => void>()

export const reading = () => now

/** The reader opened a book (or closed it: null). */
export function setReading(next: Reading | null) {
  const before = now
  now = next
  for (const f of listeners) f(next, before)
}

let opener: ((book: Book, at: string | null) => void) | null = null

/** How this window opens a book (App.svelte, BookWindow.svelte), until the function given back is called. */
export function setOpener(f: (book: Book, at: string | null) => void) {
  opener = f
  return () => void (opener === f && (opener = null))
}

/** Open a book for a plugin, at a place in it or where it was left. */
export async function openBook(book: Book, at: string | null) {
  if (now?.book.id !== book.id) opener?.(book, at)
  else if (at) await now.goTo(at)
}

let shower: ((book: Book) => void) | null = null

/** How the library shows its page about a book (Home.svelte), until the function given back is called. */
export function setShower(f: (book: Book) => void) {
  shower = f
  return () => void (shower === f && (shower = null))
}

/** Show the page about a book, for a plugin. */
export function showBook(book: Book) {
  if (!shower) throw new Error('The page about a book is in the library, which is not on screen')
  shower(book)
}

let remover: ((book: Book) => Promise<boolean>) | null = null

/** How the library asks to remove a book (Home.svelte), until the function given back is called. */
export function setRemover(f: (book: Book) => Promise<boolean>) {
  remover = f
  return () => void (remover === f && (remover = null))
}

/** Ask the reader to remove a book, in the app's own dialog. False if they would rather not. */
export async function removeBookPrompt(book: Book): Promise<boolean> {
  if (!remover) throw new Error('Removing a book is only available while the library is on screen')
  return remover(book)
}

export function onReading(f: (book: Reading | null, before: Reading | null) => void) {
  listeners.add(f)
  return () => void listeners.delete(f)
}
