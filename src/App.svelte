<script lang="ts">
  import { invoke } from '@tauri-apps/api/core'
  import { open } from '@tauri-apps/plugin-dialog'
  import '../vendor/foliate-js/view.js'
  import type { FoliateView, FoliateRelocate } from './lib/foliate'

  let host = $state<HTMLDivElement>()
  let view = $state<FoliateView | null>(null)
  let title = $state('')
  let progress = $state(0)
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
      const name = path.split(/[\/]/).pop() ?? 'book'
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
    view.addEventListener('relocate', (e) => {
      progress = (e as CustomEvent<FoliateRelocate>).detail.fraction
    })
    await view.open(file)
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

<svelte:window onkeydown={onKey} />

<main>
  <header>
    <strong>Readiohead</strong>
    <span class="title">{title}</span>
    <span class="pct">{view ? `${Math.round(progress * 100)}%` : ''}</span>
    <button onclick={pickBook}>Open book…</button>
  </header>
  {#if error}<p class="error">{error}</p>{/if}
  <div class="reader">
    <div class="host" bind:this={host}></div>
    {#if !view}<p class="empty">Open an EPUB, MOBI, AZW3, FB2 or CBZ file to start reading.</p>{/if}
  </div>
</main>

<style>
  main { display: flex; flex-direction: column; height: 100%; }
  header { display: flex; align-items: center; gap: 1rem; padding: 0.5rem 1rem; border-bottom: 1px solid color-mix(in srgb, var(--muted) 35%, transparent); }
  .title { flex: 1; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pct { color: var(--muted); font-variant-numeric: tabular-nums; }
  .reader { flex: 1; min-height: 0; position: relative; }
  .host { position: absolute; inset: 0; }
  .empty { position: absolute; inset: 0; display: grid; place-items: center; color: var(--muted); margin: 0; }
  .error { color: #c0392b; padding: 0 1rem; }
</style>
