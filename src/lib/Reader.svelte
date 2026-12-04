<script lang="ts">
  import { onMount } from 'svelte'
  import '../../vendor/foliate-js/view.js'
  import type { FoliateView, FoliateRelocate, PageInfo, TocItem } from './foliate'
  import { ScreenPages, pageInfoFrom, formatPage, formatPercent } from './pageinfo'
  import { bookCSS, onThemeChange } from './bookStyles'
  import { readBookFile, saveProgress, type Book } from './library'
  import TitleBar from './TitleBar.svelte'
  import Icon from './Icon.svelte'
  import ProgressBar from './ProgressBar.svelte'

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

  let stage: HTMLDivElement
  let controlsVisible = $state(false)
  /** 0..1 position under the pointer while dragging the progress line, else null. */
  let scrub = $state<number | null>(null)
  let hovering = false
  let hideTimer: ReturnType<typeof setTimeout> | undefined

  // The progress line lives in an overlay that appears on a click in the middle
  // of the page or when the pointer nears the top or bottom edge, and hides
  // itself after a few idle seconds.
  const HIDE_AFTER_MS = 3000
  const EDGE_BOTTOM = 100
  const EDGE_TOP = 40

  function armHide() {
    clearTimeout(hideTimer)
    if (hovering || scrub !== null) return
    hideTimer = setTimeout(() => (controlsVisible = false), HIDE_AFTER_MS)
  }
  function showControls() {
    controlsVisible = true
    armHide()
  }
  function hideControls() {
    clearTimeout(hideTimer)
    controlsVisible = false
  }

  /** Pointer position in window coordinates, whether it came from the page or its iframe. */
  function onPoint(x: number, y: number) {
    const r = stage.getBoundingClientRect()
    if (x < r.left || x > r.right) return
    if (y > r.bottom - EDGE_BOTTOM || y < r.top + EDGE_TOP) showControls()
    else if (controlsVisible) armHide()
  }

  /** Left quarter: previous page. Right quarter: next page. Middle: show or hide controls. */
  function onZoneClick(x: number) {
    const r = stage.getBoundingClientRect()
    const f = (x - r.left) / r.width
    if (f < 0.25) view?.goLeft()
    else if (f > 0.75) view?.goRight()
    else if (controlsVisible) hideControls()
    else showControls()
  }

  // Foliate uses null (not undefined) for "no sub-chapters", so guard both.
  const flattenToc = (items: TocItem[] | null | undefined): string[] =>
    (items ?? []).flatMap((i) => [...(i.href ? [i.href] : []), ...flattenToc(i.subitems)])

  /** Where the progress line sits: first page at the left end, last page at the right end. */
  const position = $derived(page && page.total > 1 ? page.current / (page.total - 1) : 0)

  /** Chapter starts along the progress line. */
  const ticks = $derived.by(() => {
    const p = page // re-measure whenever the page info (and so the chapter sizes) changes
    const v = view
    if (!p || !v || !screens || v.isFixedLayout || p.total < 3) return []
    const found = new Set<number>()
    for (const href of flattenToc(v.book.toc)) {
      const index = v.resolveNavigation(href)?.index
      if (typeof index !== 'number') continue
      const start = screens.startOf(index)
      if (start != null && start > 0 && start < p.total - 1) found.add(start / (p.total - 1))
    }
    return [...found].sort((a, b) => a - b)
  })

  /** The page the line points at while dragging, in the same shape as `page`. */
  const previewPage = $derived.by((): PageInfo | null => {
    if (scrub === null || !page) return null
    return { ...page, current: Math.round(scrub * Math.max(0, page.total - 1)) }
  })

  async function seek(f: number) {
    const v = view
    if (!v || !page) return
    const target = Math.round(f * Math.max(0, page.total - 1))
    if (v.isFixedLayout) {
      await v.goTo(target)
      return
    }
    const where = screens?.locate(target)
    if (where) await v.renderer.goTo({ index: where.index, anchor: where.fraction })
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
      clearTimeout(hideTimer)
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
      // Pointer events inside the iframe have iframe-relative coordinates;
      // add the frame's own offset to get window coordinates.
      const toWindow = (ev: MouseEvent): [number, number] => {
        const r = doc.defaultView?.frameElement?.getBoundingClientRect()
        return [ev.clientX + (r?.left ?? 0), ev.clientY + (r?.top ?? 0)]
      }
      doc.addEventListener('mousemove', (ev) => onPoint(...toWindow(ev)))
      doc.addEventListener('click', (ev) => {
        // Leave links, double-clicks and text selections alone.
        if (ev.defaultPrevented || ev.detail > 1) return
        if ((ev.target as Element | null)?.closest?.('a, button, input, select, textarea, summary')) return
        if (doc.getSelection()?.isCollapsed === false) return
        onZoneClick(toWindow(ev)[0])
      })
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
<div
  class="stage"
  role="presentation"
  bind:this={stage}
  onpointermove={(e) => onPoint(e.clientX, e.clientY)}
>
  <!-- Clicks on the page margins reach us here; clicks on the text arrive via the iframe handler. -->
  <div
    class="reader"
    role="presentation"
    onclick={(e) => {
      if (e.target === e.currentTarget || (e.target as Element).tagName === 'FOLIATE-VIEW') onZoneClick(e.clientX)
    }}
  >
    <div class="host" bind:this={host}></div>
  </div>
  {#if error}<p class="error">{error}</p>{/if}
  <footer class:faded={controlsVisible}>
    <span class="chapter">{chapter}</span>
    <span class="num">{formatPage(page)}</span>
    <span class="num pct">{formatPercent(page)}</span>
  </footer>

  <div
    class="controls"
    class:visible={controlsVisible}
    role="toolbar"
    tabindex="-1"
    aria-label="Reading controls"
    aria-hidden={!controlsVisible}
    onpointerenter={() => {
      hovering = true
      clearTimeout(hideTimer)
    }}
    onpointerleave={() => {
      hovering = false
      armHide()
    }}
  >
    <ProgressBar
      value={position}
      {ticks}
      onScrub={(v) => (scrub = v)}
      onSeek={seek}
    />
    <div class="labels">
      <span class="chapter">{chapter}</span>
      <span class="num">{formatPage(previewPage ?? page)}</span>
      <span class="num pct">{formatPercent(previewPage ?? page)}</span>
    </div>
  </div>
</div>

<style>
  .stage { flex: 1; min-height: 0; position: relative; display: flex; flex-direction: column; }
  .reader { flex: 1; min-height: 0; position: relative; }
  .host { position: absolute; inset: 0; }
  footer { display: flex; align-items: center; gap: 1rem; padding: 0.3rem 1rem; font-size: 0.8rem; color: var(--muted); }
  .chapter { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .num { font-variant-numeric: tabular-nums; }
  .pct { min-width: 3.5em; text-align: right; }
  .error { position: absolute; top: 0.5rem; left: 1rem; right: 1rem; z-index: 5; margin: 0; color: #c0392b; }
  footer { transition: opacity 150ms ease; }
  footer.faded { opacity: 0; }

  .controls {
    position: absolute; left: 0; right: 0; bottom: 0; z-index: 10;
    padding: 0.3rem 1rem 0.4rem;
    background: color-mix(in srgb, var(--bg) 92%, transparent);
    backdrop-filter: blur(10px);
    border-top: 1px solid color-mix(in srgb, var(--muted) 22%, transparent);
    box-shadow: 0 -10px 28px rgb(0 0 0 / 0.08);
    opacity: 0; transform: translateY(10px); pointer-events: none;
    transition: opacity 150ms ease, transform 150ms ease;
  }
  .controls.visible { opacity: 1; transform: none; pointer-events: auto; }
  .labels { display: flex; align-items: center; gap: 1rem; font-size: 0.8rem; color: var(--muted); }
</style>
