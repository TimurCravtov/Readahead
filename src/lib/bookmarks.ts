import { invoke } from '@tauri-apps/api/core'

/** A bookmarked page, as the Rust library stores it. */
export interface Bookmark {
  /** foliate's address of the page's first character; unique within a book. */
  cfi: string
  /** Starts as the chapter title; the reader can rename it. */
  name: string
  section: number
  /** Chapter title when it was made. */
  label: string
  /** The first words on the page. */
  excerpt: string
  /** 0..1 through the book. */
  progress: number
  createdAt: number
}

export const listBookmarks = (bookId: string) => invoke<Bookmark[]>('list_bookmarks', { bookId })

export const saveBookmark = (bookId: string, b: Omit<Bookmark, 'createdAt'>) =>
  invoke<void>('save_bookmark', { bookId, ...b })

export const renameBookmark = (bookId: string, cfi: string, name: string) =>
  invoke<void>('rename_bookmark', { bookId, cfi, name })

export const deleteBookmark = (bookId: string, cfi: string) =>
  invoke<void>('delete_bookmark', { bookId, cfi })
