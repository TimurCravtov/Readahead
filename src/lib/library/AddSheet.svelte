<script lang="ts">
  import { cubicOut } from 'svelte/easing'
  import { fade, fly } from 'svelte/transition'
  import Icon from '../ui/Icon.svelte'
  import { settings } from '../settings/settings.svelte'

  // Phones: the ways to add books, in a sheet that comes up from the bottom, as Android's own do. A tap outside it,
  // a swipe down or Back puts it away.
  let { onFiles, onCatalogs, onClose }: { onFiles: () => void; onCatalogs: () => void; onClose: () => void } = $props()

  const time = (ms: number) => (settings.animations ? ms : 0)

  let from: number | null = null
  let pulled = $state(0)
  const down = (e: TouchEvent) => (from = e.touches[0]!.clientY)
  const move = (e: TouchEvent) => from !== null && (pulled = Math.max(0, e.touches[0]!.clientY - from))
  function up() {
    if (pulled > 70) onClose()
    else pulled = 0
    from = null
  }

  function keydown(e: KeyboardEvent) {
    if (e.key !== 'Escape') return
    e.stopPropagation()
    onClose()
  }
</script>

<svelte:window onkeydown={keydown} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="scrim" onclick={onClose} transition:fade={{ duration: time(200) }}></div>
<div
  class="sheet"
  role="dialog"
  tabindex="-1"
  aria-modal="true"
  aria-label="Add books"
  style="translate: 0 {pulled}px"
  class:held={pulled > 0}
  transition:fly={{ y: 320, opacity: 1, duration: time(260), easing: cubicOut }}
  ontouchstart={down}
  ontouchmove={move}
  ontouchend={up}
  ontouchcancel={up}
>
  <div class="handle"></div>
  <h2>Add books</h2>
  <button onclick={onFiles}>
    <span class="round"><Icon name="upload" size={22} /></span>
    <span class="words">
      <span>Import files</span>
      <small>EPUB, MOBI, FB2, PDF, Word and more</small>
    </span>
  </button>
  <button onclick={onCatalogs}>
    <span class="round"><Icon name="globe" size={22} /></span>
    <span class="words">
      <span>Online catalogs</span>
      <small>Free libraries (OPDS) or your own</small>
    </span>
  </button>
</div>

<style>
  .scrim { position: fixed; inset: 0; z-index: 100; background: rgb(0 0 0 / 0.5); }
  .sheet {
    position: fixed; left: 0; right: 0; bottom: 0; z-index: 101; max-width: 560px; margin: 0 auto; outline: none;
    padding: 0 0 calc(0.6rem + env(safe-area-inset-bottom)); border-radius: 28px 28px 0 0; color: var(--fg);
    background: color-mix(in srgb, var(--fg) 7%, var(--bg)); touch-action: none; -webkit-user-select: none; user-select: none;
    transition: translate 180ms ease-out;
  }
  .sheet.held { transition: none; }
  .handle { width: 32px; height: 4px; margin: 0.8rem auto 0.6rem; border-radius: 2px; background: color-mix(in srgb, var(--fg) 30%, transparent); }
  h2 { margin: 0; padding: 0.2rem 1.5rem 0.6rem; font-size: 0.85rem; font-weight: 600; color: var(--muted); }
  button {
    display: flex; align-items: center; gap: 1rem; width: 100%; height: auto; padding: 0.7rem 1.5rem; border: none;
    border-radius: 0; text-align: left; font-size: 1.05rem; color: var(--fg); background: none;
    -webkit-tap-highlight-color: transparent;
  }
  button:hover { color: var(--fg); }
  button:active { background: color-mix(in srgb, var(--fg) 9%, transparent); }
  .round { display: grid; place-items: center; flex-shrink: 0; width: 44px; height: 44px; border-radius: 50%; color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, transparent); }
  .words { display: flex; flex-direction: column; gap: 0.1rem; min-width: 0; }
  small { color: var(--muted); font-size: 0.8rem; }
</style>
