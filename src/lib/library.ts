import { readFile } from '@tauri-apps/plugin-fs'
import { invoke, convertFileSrc } from '@tauri-apps/api/core'
import { makeBook } from '../../vendor/foliate-js/view.js'
import { decodeText, makeTextBook, textKind, type TextBook } from './textbook'

/** A catalogue entry, as the Rust library returns it. */
export interface Book {
  id: string
  title: string
  author: string
  format: string
  coverPath: string | null
  addedAt: number
  lastReadAt: number | null
  /** foliate CFI of the last reading position. */
  location: string | null
  /** 0..1 through the book. */
  progress: number
  page: number | null
  totalPages: number | null
  /** This device keeps the book in sync (false: it stays on this device only). */
  syncEnabled: boolean
  /** When the book was last confirmed to be in the sync store; null if not yet. */
  syncedAt: number | null
}

export const SUPPORTED_EXTENSIONS = ['epub', 'mobi', 'azw3', 'azw', 'fb2', 'fbz', 'cbz', 'pdf', 'txt', 'md', 'markdown']

export const listBooks = () => invoke<Book[]>('list_books')

/** `everywhere`: also remove it from your other devices and from sync; otherwise only from this one. */
export const removeBook = (id: string, everywhere: boolean) => invoke<void>('remove_book', { id, everywhere })

/** Keep a book in sync, or keep it on this device only. */
export const setBookSync = (id: string, enabled: boolean) => invoke<void>('set_book_sync', { id, enabled })

async function readBookBytes(book: Book): Promise<ArrayBuffer> {
  return invoke<ArrayBuffer>('read_library_book', { id: book.id })
}

/**
 * What to hand to foliate's `view.open()`: the file itself for the formats foliate
 * reads, or a ready-made book object for text and Markdown, which it does not.
 */
export async function readBookFile(book: Book): Promise<File | TextBook> {
  const bytes = await readBookBytes(book)
  const kind = textKind(book.format)
  if (kind) return makeTextBook(decodeText(bytes), kind)
  return new File([bytes], `${book.id}.${book.format}`)
}

export const saveProgress = (
  id: string,
  p: { location: string; progress: number; page: number | null; totalPages: number | null },
) => invoke<void>('save_progress', { id, ...p })

/** URL the webview can load the cover from (Tauri asset protocol). */
export const coverUrl = (book: Book) =>
  book.coverPath ? convertFileSrc(book.coverPath) : null

/**
 * Import a file: Rust copies it into the library, then we read its real
 * title, author and cover with foliate (which understands every format).
 */
export async function importBook(path: string): Promise<{ book: Book; isNew: boolean }> {
  const result = isContentUri(path) ? await importFromUri(path) : await invoke<ImportResult>('import_book', { path })
  if (!result.isNew) return result
  try {
    const file = await readBookFile(result.book)
    const parsed = (file instanceof File ? await makeBook(file) : file) as unknown as ParsedBook
    const title = formatLanguageMap(parsed.metadata?.title) || result.book.title
    const author = formatContributor(parsed.metadata?.author)
    await invoke('set_book_meta', { id: result.book.id, title, author })
    result.book.title = title
    result.book.author = author

    const cover = await parsed.getCover?.()
    if (cover && cover.size > 0) {
      result.book.coverPath = await invoke<string>('save_cover', await cover.arrayBuffer(), {
        headers: { 'x-book-id': result.book.id, 'content-type': cover.type || 'image/jpeg' },
      })
    }
  } catch (e) {
    // The book is imported either way; it just keeps its file name as title.
    console.warn('Could not read metadata', e)
  }
  return result
}

type ImportResult = { book: Book; isNew: boolean }

/** On Android the file picker returns content:// links, which only the system can open. */
export const isContentUri = (path: string) => path.startsWith('content://')

/** Read a file through the system and hand its bytes to Rust (which works out the format). */
async function importFromUri(uri: string): Promise<ImportResult> {
  const bytes = await readFile(uri)
  const name = decodeURIComponent(uri.split('/').pop() ?? '')
  return invoke<ImportResult>('import_book_bytes', bytes, { headers: { 'x-file-name': encodeURIComponent(name) } })
}

type LanguageMap = string | Record<string, string> | undefined

/** The parts of a foliate book object we read on import. */
interface ParsedBook {
  metadata?: { title?: LanguageMap; author?: Contributor | Contributor[] }
  getCover?: () => Promise<Blob | null>
}

function formatLanguageMap(x: LanguageMap): string {
  if (!x) return ''
  if (typeof x === 'string') return x
  return Object.values(x)[0] ?? ''
}

type Contributor = string | { name?: LanguageMap }

function formatContributor(c: Contributor | Contributor[] | undefined): string {
  const one = (x: Contributor) => (typeof x === 'string' ? x : formatLanguageMap(x?.name))
  if (!c) return ''
  return Array.isArray(c) ? c.map(one).filter(Boolean).join(', ') : one(c)
}
