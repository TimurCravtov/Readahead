<script lang="ts">
  import { invoke } from '@tauri-apps/api/core'
  import { open } from '@tauri-apps/plugin-dialog'
  import '../vendor/foliate-js/view.js'
  import type { FoliateView, FoliateRelocate, PageInfo } from './lib/foliate'
  import { ScreenPages, pageInfoFrom, formatPage, formatPercent } from './lib/pageinfo'
  import TitleBar from './lib/TitleBar.svelte'
  import Icon from './lib/Icon.svelte'
  import { bookCSS, onThemeChange } from './lib/bookStyles'

  let screens: ScreenPages | null = null

  // Re-color the open book when the OS switches light/dark.
  $effect(() => onThemeChange(() => view?.renderer.setStyles?.(bookCSS())))

  let host = $state<HTMLDivElement>()
  let view = $state<FoliateView | null>(null)
  let title = $state('')
  let chapter = $state('')
  let page = $state<PageInfo | null>(null)
  let error = $state('')

  const filters = [
    { name: 'Books', extensions: ['epub', 'mobi', 'azw3', 'fb2', 'cbz'] },
  ]

  async function pickBook() {
    error = ''
    const path = await open({ multiple: false, filters })
    if (typeof path !== 'string') return
    try {
      // Raw binary over IPC (no JSON number-array overhead).
      const bytes = await invoke<ArrayBuffer>('read_book', { path })
      const name = path.split(/[\\/]/).pop() ?? 'book'
      await openFile(new File([bytes], name))
    } catch (e) {
      error = String(e)
    }
  }

  async function openFile(file: File) {
    view?.remove()
    view = document.createElement('foliate-view') as FoliateView
    view.style.cssText = 'display:block;width:100%;height:100%'
    host!.append(view)
    page = null
    chapter = ''
    const v = view
    v.addEventListener('relocate', (e) => {
      const detail = (e as CustomEvent<FoliateRelocate>).detail
      // Readest also skips late relocates that carry no location.
      if (!detail.location && !v.isFixedLayout) return
      page = pageInfoFrom(detail, v.isFixedLayout, v.renderer, screens)
      chapter = detail.tocItem?.label ?? ''
    })
    await view.open(file)
    view.renderer.setStyles?.(bookCSS())
    screens = new ScreenPages(view.book.sections)
    const t = view.book.metadata?.title
    title = typeof t === 'string' ? t : Object.values(t ?? {})[0] ?? file.name
    await view.init({ showTextStart: true })
  }

  function onKey(e: KeyboardEvent) {
    if (!view) return
    if (e.key === 'ArrowRight' || e.key === 'PageDown') view.goRight()
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') view.goLeft()
  }
</script>

<!-- Screen counts depend on the layout; remeasure after a resize. -->
<svelte:window onkeydown={onKey} onresize={() => screens?.reset()} />

<main>
  <TitleBar {title}>
    {#snippet actions()}
      <button class="open" onclick={pickBook} title="Open book">
        <Icon name="book" />
        <span>Open</span>
      </button>
    {/snippet}
  </TitleBar>
  {#if error}<p class="error">{error}</p>{/if}
  <div class="reader">
    <div class="host" bind:this={host}></div>
    {#if !view}<p class="empty">Open an EPUB, MOBI, AZW3, FB2 or CBZ file to start reading.</p>{/if}
  </div>
  {#if view}
    <footer>
      <span class="chapter">{chapter}</span>
      <span class="num">{formatPage(page)}</span>
      <span class="num pct">{formatPercent(page)}</span>
    </footer>
  {/if}
</main>

<style>
  main { display: flex; flex-direction: column; height: 100%; }
  .open {
    display: flex; align-items: center; gap: 0.4rem;
    height: 30px; padding: 0 0.7rem; font-size: 0.85rem;
    border: none; border-radius: 8px;
  }
  .open:hover { background: color-mix(in srgb, var(--fg) 10%, transparent); color: var(--fg); }
  footer { display: flex; align-items: center; gap: 1rem; padding: 0.3rem 1rem; font-size: 0.8rem; color: var(--muted); }
  .chapter { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .num { font-variant-numeric: tabular-nums; }
  .pct { min-width: 3.5em; text-align: right; }
  .reader { flex: 1; min-height: 0; position: relative; }
  .host { position: absolute; inset: 0; }
  .empty { position: absolute; inset: 0; display: grid; place-items: center; color: var(--muted); margin: 0; }
  .error { color: #c0392b; padding: 0 1rem; }
</style>
