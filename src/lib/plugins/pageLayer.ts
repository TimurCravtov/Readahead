import { reading, type PagesNow, type Rect } from './reading'

// A plugin's layer over the pages of the open book (api.addPageLayer): where the pages are is looked at on every frame, as
// they move by scrolling, zooming, turning, and with the window.

/** Another reader takes over while a changed file is opened again (TabView): the layer stays for as long as this without one. */
const WITHOUT_MS = 1200

/** Follow the pages of the open book until the function given back is called. `gone`: the book was closed, or is another. */
export function followPages(tell: { place(at: Rect): void; pages(now: PagesNow & { opened: number }): void; gone(): void }): () => void {
  const bookId = reading()?.book.id
  let opened = 0
  let last = reading()
  let seen = performance.now()
  let [placeWas, pagesWas] = ['', '']
  let frame = 0
  const look = () => {
    frame = requestAnimationFrame(look)
    const now = reading()
    const on = now?.onPages
    if (!now || !on || now.book.id !== bookId) {
      if (now || performance.now() - seen > WITHOUT_MS) tell.gone()
      return
    }
    seen = performance.now()
    if (now !== last) (last = now), opened++
    const at = on.place()
    if (!at) return
    const placeIs = JSON.stringify(at)
    if (placeIs !== placeWas) tell.place(at)
    placeWas = placeIs
    const pages = { ...on.pages(at), opened }
    const pagesAre = JSON.stringify(pages)
    if (pagesAre !== pagesWas) tell.pages(pages)
    pagesWas = pagesAre
  }
  look()
  return () => cancelAnimationFrame(frame)
}
