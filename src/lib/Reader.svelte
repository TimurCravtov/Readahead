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

  onMount(() => {
    const offTheme = onThemeChange(() => view?.renderer.setStyles?.(bookCSS()))
    open().catch((e) => (error = String(e)))
    return () => {
      offTheme()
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
      page = pageInfoFrom(detail, v.isFixedLayout, v.renderer, screens)
      chapter = detail.tocItem?.label ?? ''
      queueSave({
        location: detail.cfi,
        progress: page && page.total > 0 ? (page.current + 1) / page.total : detail.fraction,
        page: page ? page.current + 1 : null,
        totalPages: page?.total ?? null,
      })
    })
    await v.open(file)
    v.renderer.setStyles?.(bookCSS())
    screens = new ScreenPages(v.book.sections)
    await v.init({ lastLocation: book.location, showTextStart: !book.location })
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === 'Escape') return onBack()
    if (!view) return
    if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') view.goRight()
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') view.goLeft()
  }
</script>

<!-- Screen counts depend on the layout; remeasure after a resize. -->
<svelte:window onkeydown={onKey} onresize={() => screens?.reset()} />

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
