<script lang="ts">
  import type { Snippet } from 'svelte'
  import { bookMenu, closeBookMenu } from './bookMenu.svelte'

  let { children }: { children: Snippet } = $props()

  let menuEl = $state<HTMLElement>()
  // Keep the menu on screen: it opens down and right of the point, flipping when there is no room.
  const left = $derived(Math.max(8, Math.min(bookMenu.x, innerWidth - (menuEl?.offsetWidth ?? 250) - 8)))
  const top = $derived.by(() => {
    const h = menuEl?.offsetHeight ?? 260
    return bookMenu.y + h + 8 > innerHeight ? Math.max(8, bookMenu.y - h) : bookMenu.y
  })

  const outside = (e: Event) => !menuEl?.contains(e.target as Node)

  /** A new touch elsewhere (the start of a swipe) closes the menu. Not on a "more" button, whose tap toggles it. */
  function onTouch(e: TouchEvent) {
    if (outside(e) && !(e.target as Element).closest('[aria-haspopup="menu"]')) closeBookMenu()
  }
</script>

<!-- The menu stays put on the screen, so it goes when what it belongs to scrolls away. -->
<svelte:window
  onclick={closeBookMenu}
  onkeydown={(e) => e.key === 'Escape' && closeBookMenu()}
  onblur={closeBookMenu}
  onscrollcapture={(e) => outside(e) && closeBookMenu()}
  ontouchstartcapture={onTouch}
/>

<!-- The popup behind a book's or folder's "more" button and right click. Opened with `openMenu`. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
  class="popover"
  role="menu"
  tabindex="-1"
  bind:this={menuEl}
  style="left: {left}px; top: {top}px; outline: none"
  onclick={(e) => e.stopPropagation()}
  oncontextmenu={(e) => e.preventDefault()}
>
  {@render children()}
</div>

<style>
  .popover {
    position: fixed; z-index: 100; min-width: 230px; max-width: 290px;
    display: flex; flex-direction: column; padding: 4px; border-radius: 10px;
    background: var(--bg); border: 1px solid color-mix(in srgb, var(--muted) 30%, transparent);
    box-shadow: 0 10px 30px rgb(0 0 0 / 0.22);
  }
  .popover :global(button) {
    display: flex; align-items: center; gap: 0.5rem; padding: 0.45rem 0.6rem;
    border: none; border-radius: 7px; text-align: left; font-size: 0.82rem; color: var(--fg);
  }
  .popover :global(button:hover) { background: color-mix(in srgb, var(--fg) 8%, transparent); color: var(--fg); }
  .popover :global(.danger), .popover :global(.danger:hover) { color: #e5484d; }
  .popover :global(hr) { width: 100%; margin: 4px 0; border: none; border-top: 1px solid color-mix(in srgb, var(--muted) 25%, transparent); }
</style>
