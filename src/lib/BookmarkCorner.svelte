<script lang="ts">
  import { onDestroy } from 'svelte'
  import Icon from './Icon.svelte'

  // The ribbon on a bookmarked page, and the menu behind it. A mouse resting on the ribbon opens the menu; so do a
  // click, a tap and a long press (which arrives as `contextmenu`).
  let {
    name,
    open = $bindable(false),
    onRename,
    onRemove,
  }: { name: string; open?: boolean; onRename: () => void; onRemove: () => void } = $props()

  const DWELL_MS = 450
  /** Time to get from the ribbon to the menu, or to come back, before it closes. */
  const LINGER_MS = 350
  let timer: ReturnType<typeof setTimeout> | undefined
  onDestroy(() => clearTimeout(timer))

  function enter(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return
    clearTimeout(timer)
    if (!open) timer = setTimeout(() => (open = true), DWELL_MS)
  }

  function leave(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return
    clearTimeout(timer)
    if (open) timer = setTimeout(() => (open = false), LINGER_MS)
  }

  function show(e: Event) {
    e.preventDefault()
    clearTimeout(timer)
    open = true
  }
</script>

<!-- A tap anywhere else closes the menu, without also turning the page. -->
{#if open}<div class="away" role="presentation" onclick={() => (open = false)}></div>{/if}

<div class="corner" role="presentation" onpointerenter={enter} onpointerleave={leave}>
  <button class="hit" aria-label="This page is bookmarked" aria-haspopup="menu" aria-expanded={open} onclick={show} oncontextmenu={show}>
    <span class="ribbon"></span>
  </button>
  {#if open}
    <div class="menu" role="menu">
      <span class="name">{name}</span>
      <button role="menuitem" onclick={onRename}><Icon name="pencil" size={16} /> Change name</button>
      <button role="menuitem" class="danger" onclick={onRemove}><Icon name="trash" size={16} /> Remove bookmark</button>
    </div>
  {/if}
</div>

<style>
  .away { position: absolute; inset: 0; z-index: 8; }
  .corner { position: absolute; top: 0; right: 0; z-index: 9; }
  .hit {
    display: block; width: 52px; height: 40px; padding: 0; border: none; background: transparent;
    -webkit-touch-callout: none; user-select: none; -webkit-user-select: none;
  }
  .hit:hover { background: transparent; }
  .ribbon {
    position: absolute; top: 0; right: 18px; width: 14px; height: 24px; background: var(--accent);
    clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%);
  }
  .menu {
    position: absolute; top: 32px; right: 10px; width: max-content; min-width: 200px; max-width: min(78vw, 280px);
    display: flex; flex-direction: column; padding: 4px; border-radius: 10px;
    background: var(--bg); border: 1px solid color-mix(in srgb, var(--muted) 30%, transparent);
    box-shadow: 0 10px 30px rgb(0 0 0 / 0.22);
    transform-origin: top right; animation: pop 160ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  @keyframes pop { from { opacity: 0; transform: scale(0.85); } }
  .name {
    padding: 0.4rem 0.6rem 0.3rem; font-size: 0.75rem; color: var(--muted);
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .menu button {
    display: flex; align-items: center; gap: 0.55rem; padding: 0.5rem 0.6rem;
    border: none; border-radius: 7px; text-align: left; font-size: 0.85rem; color: var(--fg); background: transparent;
  }
  .menu button:hover { background: color-mix(in srgb, var(--fg) 8%, transparent); color: var(--fg); }
  .menu .danger, .menu .danger:hover { color: #e5484d; }
  :global(html.mobile) .menu { min-width: 230px; }
  :global(html.mobile) .menu button { min-height: 48px; font-size: 1rem; }
  :global(html.mobile) .name { font-size: 0.85rem; }
</style>
