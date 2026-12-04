<script lang="ts">
  import { onMount } from 'svelte'
  import '../../vendor/foliate-js/view.js'
  import type { FoliateView, FoliateRelocate, PageInfo } from './foliate'
  import { ScreenPages, pageInfoFrom, formatPage, formatPercent } from './pageinfo'
  import { bookCSS, onThemeChange } from './bookStyles'
  import { readBookFile, saveProgress, type Book } from './library'
  import TitleBar from './TitleBar.svelte'
  import Icon from './Icon.svelte'

  let { book, onBack }: { book: Book; onBack: () => void } = $props()

  let host: HTMLDivElement
  let view: FoliateView | null = null
  let screens: ScreenPages | null = null
  let chapter = $state('')
  let page = $state<PageInfo | null>(null)
  let error = $state('')

  // Progress is saved at most once a second, and once more on the way out.
  let pending: Parameters<typeof saveProgress>[1] | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  function queueSave(p: NonNullable<typeof pending>) {
    pending = p
    clearTimeout(timer)
    timer = setTimeout(flush, 1000)
  }
  function flush() {
    clearTimeout(timer)
    if (pending) saveProgress(book.id, pending).catch(console.error)
    pending = null
  }

  let lastDetail: FoliateRelocate | null = null
  let settleToken = 0

  function update(detail: FoliateRelocate) {
    const v = view
    if (!v) return
    page = pageInfoFrom(detail, v.isFixedLayout, v.renderer, screens)
    chapter = detail.tocItem?.label ?? ''
    queueSave({
      location: detail.cfi,
      progress: page && page.total > 0 ? (page.current + 1) / page.total : detail.fraction,
      page: page ? page.current + 1 : null,
      totalPages: page?.total ?? null,
    })
  }

  /**
   * Foliate resizes the page area after fonts and images load, and does not
   * fire another relocate when it does. So a count read at relocate time can
   * be too early. Show it right away, then re-read until the page count has
   * stopped changing (about 300 ms), so only settled counts stay recorded.
   */
  function settle(detail: FoliateRelocate) {
    lastDetail = detail
    const token = ++settleToken
    let last = -1
    let steady = 0
    let tries = 0
    const tick = () => {
      if (token !== settleToken || !view) return
      const pages = view.renderer.pages ?? 0
      steady = pages === last ? steady + 1 : 0
      last = pages
      update(detail)
      if (steady < 3 && ++tries < 30) setTimeout(tick, 100)
    }
    tick()
  }

  function onResize() {
    // Screen counts depend on the layout: remeasure everything.
    screens?.reset()
    if (lastDetail) settle(lastDetail)
  }

  onMount(() => {
    const offTheme = onThemeChange(() => view?.renderer.setStyles?.(bookCSS()))
    open().catch((e) => (error = String(e)))
    return () => {
      offTheme()
      settleToken++
      flush()
      view?.close()
      view?.remove()
    }
  })

  async function open() {
    const file = await readBookFile(book)
    const v = document.createElement('foliate-view') as FoliateView
    v.style.cssText = 'display:block;width:100%;height:100%'
    host.append(v)
    view = v
    v.addEventListener('relocate', (e) => {
      const detail = (e as CustomEvent<FoliateRelocate>).detail
      // Readest also skips late relocates that carry no location.
      if (!detail.location && !v.isFixedLayout) return
      settle(detail)
    })
    // Keys pressed while the book itself has focus (after a click or a text
    // selection) go to the iframe, not the window, so forward them.
    v.addEventListener('load', (e) => {
      const { doc } = (e as CustomEvent<{ doc: Document }>).detail
      doc.addEventListener('keydown', onKey)
    })
    await v.open(file)
    v.renderer.setStyles?.(bookCSS())
    screens = new ScreenPages(v.book.sections)
    await v.init({ lastLocation: book.location, showTextStart: !book.location })
  }

  function onKey(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Escape') return onBack()
    if (!view) return
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) {
      e.preventDefault()
      view.goRight()
    } else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) {
      e.preventDefault()
      view.goLeft()
    }
  }
</script>

<svelte:window onkeydown={onKey} onresize={onResize} />

<TitleBar title={book.title}>
  {#snippet actions()}
    <button class="ghost" onclick={onBack} title="Back to library (Esc)">
      <Icon name="back" />
      <span>Library</span>
    </button>
  {/snippet}
</TitleBar>
{#if error}<p class="error">{error}</p>{/if}
<div class="reader">
  <div class="host" bind:this={host}></div>
</div>
<footer>
  <span class="chapter">{chapter}</span>
  <span class="num">{formatPage(page)}</span>
  <span class="num pct">{formatPercent(page)}</span>
</footer>

<style>
  .reader { flex: 1; min-height: 0; position: relative; }
  .host { position: absolute; inset: 0; }
  footer { display: flex; align-items: center; gap: 1rem; padding: 0.3rem 1rem; font-size: 0.8rem; color: var(--muted); }
  .chapter { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .num { font-variant-numeric: tabular-nums; }
  .pct { min-width: 3.5em; text-align: right; }
  .error { color: #c0392b; padding: 0 1rem; }
</style>
