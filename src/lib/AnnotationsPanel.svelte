<script lang="ts" module>
  export type PanelTab = 'bookmarks' | 'notes'
</script>

<script lang="ts">
  import Icon from './Icon.svelte'
  import { colorValue, type Highlight } from './highlights'
  import type { Bookmark } from './bookmarks'

  let {
    tab,
    bookmarks,
    highlights,
    bookmarked,
    onTab,
    onClose,
    onToggleBookmark,
    onJump,
    onDeleteBookmark,
    onDeleteHighlight,
  }: {
    tab: PanelTab
    /** Both lists arrive in book order. */
    bookmarks: Bookmark[]
    highlights: Highlight[]
    /** Whether the page on screen is bookmarked. */
    bookmarked: boolean
    onTab: (t: PanelTab) => void
    onClose: () => void
    onToggleBookmark: () => void
    onJump: (cfi: string) => void
    onDeleteBookmark: (cfi: string) => void
    onDeleteHighlight: (cfi: string) => void
  } = $props()
</script>

<aside class="panel" aria-label="Bookmarks and notes">
  <header>
    <div class="tabs" role="tablist">
      <button role="tab" aria-selected={tab === 'bookmarks'} class:active={tab === 'bookmarks'} onclick={() => onTab('bookmarks')}>
        Bookmarks <span class="count">{bookmarks.length}</span>
      </button>
      <button role="tab" aria-selected={tab === 'notes'} class:active={tab === 'notes'} onclick={() => onTab('notes')}>
        Notes <span class="count">{highlights.length}</span>
      </button>
    </div>
    <button class="close" aria-label="Close" onclick={onClose}><Icon name="close" size={16} /></button>
  </header>

  <div class="body">
    {#if tab === 'bookmarks'}
      <button class="add" class:on={bookmarked} onclick={onToggleBookmark}>
        <Icon name="bookmark" size={16} filled={bookmarked} />
        {bookmarked ? 'Remove bookmark from this page' : 'Bookmark this page'}
        <kbd>Ctrl D</kbd>
      </button>

      {#if bookmarks.length}
        <ul>
          {#each bookmarks as b (b.cfi)}
            <li>
              <button class="item" onclick={() => onJump(b.cfi)}>
                <span class="head">
                  <span class="label">{b.label || 'Bookmark'}</span>
                  <span class="pct">{Math.round(b.progress * 100)}%</span>
                </span>
                {#if b.excerpt}<span class="text">{b.excerpt}</span>{/if}
              </button>
              <button class="del" aria-label="Remove bookmark" title="Remove" onclick={() => onDeleteBookmark(b.cfi)}>
                <Icon name="trash" size={15} />
              </button>
            </li>
          {/each}
        </ul>
      {:else}
        <p class="empty">No bookmarks yet. Bookmark a page to come back to it later.</p>
      {/if}
    {:else if highlights.length}
      <ul>
        {#each highlights as h (h.cfi)}
          <li>
            <button class="item" onclick={() => onJump(h.cfi)}>
              <span
                class="text quote"
                class:underline={h.style === 'underline'}
                style="--c: {colorValue(h.color)}"
              >{h.text}</span>
            </button>
            <button class="del" aria-label="Remove highlight" title="Remove" onclick={() => onDeleteHighlight(h.cfi)}>
              <Icon name="trash" size={15} />
            </button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="empty">No notes yet. Select some text to highlight or underline it.</p>
    {/if}
  </div>
</aside>

<style>
  .panel {
    position: absolute; top: 0; right: 0; bottom: 0; z-index: 12; width: min(340px, 90%);
    display: flex; flex-direction: column; background: var(--bg);
    border-left: 1px solid color-mix(in srgb, var(--muted) 28%, transparent);
    box-shadow: -12px 0 32px rgb(0 0 0 / 0.14);
    animation: slide 150ms ease-out;
  }
  @keyframes slide { from { transform: translateX(24px); opacity: 0; } }

  header { display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem 0.6rem 0.5rem 0.75rem; border-bottom: 1px solid color-mix(in srgb, var(--muted) 22%, transparent); }
  .tabs { display: flex; gap: 0.25rem; flex: 1; }
  .tabs button {
    padding: 0.3rem 0.7rem; border: none; border-radius: 8px; font-size: 0.85rem; font-weight: 600; color: var(--muted);
  }
  .tabs button:hover { color: var(--fg); background: color-mix(in srgb, var(--fg) 8%, transparent); }
  .tabs button.active { color: var(--accent); background: color-mix(in srgb, var(--accent) 14%, transparent); }
  .count { font-weight: 400; opacity: 0.7; font-variant-numeric: tabular-nums; }
  .close { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border: none; border-radius: 8px; }
  .close:hover { background: color-mix(in srgb, var(--fg) 10%, transparent); color: var(--fg); }

  .body { flex: 1; min-height: 0; overflow-y: auto; padding: 0.6rem; }

  .add {
    display: flex; align-items: center; gap: 0.5rem; width: 100%; padding: 0.55rem 0.7rem; margin-bottom: 0.6rem;
    border-radius: 10px; border: 1px dashed color-mix(in srgb, var(--muted) 50%, transparent); font-size: 0.85rem; text-align: left;
  }
  .add.on { border-style: solid; border-color: var(--accent); color: var(--accent); background: color-mix(in srgb, var(--accent) 8%, transparent); }
  kbd { margin-left: auto; font: inherit; font-size: 0.7rem; opacity: 0.6; }

  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.2rem; }
  li { position: relative; }
  .item {
    display: flex; flex-direction: column; gap: 0.2rem; width: 100%; padding: 0.55rem 2.2rem 0.55rem 0.7rem;
    border: none; border-radius: 10px; text-align: left; font-size: 0.85rem; color: var(--fg);
  }
  .item:hover { background: color-mix(in srgb, var(--fg) 7%, transparent); color: var(--fg); }
  .head { display: flex; align-items: baseline; gap: 0.5rem; }
  .label { flex: 1; min-width: 0; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pct { font-size: 0.75rem; color: var(--muted); font-variant-numeric: tabular-nums; }
  .text {
    color: var(--muted); font-size: 0.8rem; line-height: 1.35;
    display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
  }
  /* Notes: show each passage the way it is marked in the book. */
  .quote { color: var(--fg); padding: 0.05rem 0.25rem; border-radius: 3px; width: fit-content; max-width: 100%; }
  .quote:not(.underline) { background: color-mix(in srgb, var(--c) 32%, transparent); box-decoration-break: clone; -webkit-box-decoration-break: clone; }
  .quote.underline { text-decoration: underline; text-decoration-color: var(--c); text-decoration-thickness: 2px; text-underline-offset: 3px; padding-left: 0; }

  .del {
    position: absolute; top: 0.45rem; right: 0.4rem; display: grid; place-items: center; width: 26px; height: 26px; padding: 0;
    border: none; border-radius: 7px; opacity: 0; transition: opacity 100ms ease;
  }
  li:hover .del, .del:focus-visible { opacity: 1; }
  .del:hover { background: color-mix(in srgb, #e5484d 16%, transparent); color: #e5484d; }

  .empty { margin: 2rem 1rem; text-align: center; color: var(--muted); font-size: 0.85rem; line-height: 1.5; }
</style>
