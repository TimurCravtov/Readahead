import { invoke } from '@tauri-apps/api/core'

export type HighlightStyle = 'highlight' | 'underline'

/** The five colours on offer. Highlights store the id, so the shades can change later. */
export const HIGHLIGHT_COLORS = [
  { id: 'yellow', label: 'Yellow', value: '#f2c230' },
  { id: 'green', label: 'Green', value: '#4fb866' },
  { id: 'blue', label: 'Blue', value: '#4a95ee' },
  { id: 'pink', label: 'Pink', value: '#ec5f95' },
  { id: 'purple', label: 'Purple', value: '#9a78e8' },
] as const

export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number]['id']

export const colorValue = (id: string) =>
  HIGHLIGHT_COLORS.find((c) => c.id === id)?.value ?? HIGHLIGHT_COLORS[0].value

/** A highlighted passage, as the Rust library stores it. */
export interface Highlight {
  /** foliate's address of the selected range; unique within a book. */
  cfi: string
  /** Index of the chapter (spine item) the passage is in. */
  section: number
  color: HighlightColor
  style: HighlightStyle
  text: string
  /** 0..1 through the book where the passage starts; null until worked out. */
  progress: number | null
  createdAt: number
}

export const listHighlights = (bookId: string) =>
  invoke<Highlight[]>('list_highlights', { bookId })

/** A highlight with the book it is in. */
export interface NoteEntry extends Highlight {
  bookId: string
}

export const listAllHighlights = () => invoke<NoteEntry[]>('list_all_highlights')

export const saveHighlight = (bookId: string, h: Omit<Highlight, 'createdAt'>) =>
  invoke<void>('save_highlight', { bookId, ...h })

export const setHighlightProgress = (bookId: string, cfi: string, progress: number) =>
  invoke<void>('set_highlight_progress', { bookId, cfi, progress })

export const deleteHighlight = (bookId: string, cfi: string) =>
  invoke<void>('delete_highlight', { bookId, cfi })
