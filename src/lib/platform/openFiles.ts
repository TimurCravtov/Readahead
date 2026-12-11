// Books opened from outside the app: "Open with" in Downloads or a file manager, or a double click.
import { invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { importBook, listBooks, readMetadata, type Book } from '../library/library'

/** Their paths (computer) or links (Android, see MainActivity.kt), each given once. */
async function waiting(): Promise<string[]> {
  if (!/Android/i.test(navigator.userAgent)) return (await invoke<string[] | null>('take_opened_files')) ?? []
  const files = (window as unknown as { ReadaheadFiles?: { opened?(): string } }).ReadaheadFiles
  return JSON.parse(files?.opened?.() || '[]')
}

/**
 * Add each such book to the library and pass it to `open`, both those the app was started with and later ones.
 * Returns how to stop listening.
 */
export function onOpenedFiles(open: (b: Book) => void, failed: (reason: string) => void): () => void {
  const check = async () => {
    for (const path of await waiting()) {
      try {
        const { book, isNew } = await importBook(path)
        // Its title and cover are read first, so the reader starts with them.
        if (isNew) await readMetadata(book).catch(console.warn)
        open((await listBooks()).find((b) => b.id === book.id) ?? book)
      } catch (e) {
        console.error(e)
        failed(e instanceof Error ? e.message : String(e))
      }
    }
  }
  check().catch(console.error)
  addEventListener('readahead-open', check)
  const off = listen('open-files', check)
  return () => {
    removeEventListener('readahead-open', check)
    off.then((stop) => stop(), console.error)
  }
}
