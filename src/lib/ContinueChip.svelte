<script lang="ts">
  import type { Book } from './library'
  import Icon from './Icon.svelte'

  // "Continue reading" in the title bar: the book you were last in, one click from where you stopped.
  let { book, onOpen, onHide }: { book: Book; onOpen: (b: Book) => void; onHide: () => void } = $props()
  const percent = $derived(Math.round(book.progress * 100))
  const name = $derived(book.author ? `${book.author} – ${book.title}` : book.title)
  const label = $derived(`Continue reading ${name} (${percent}%)`)
</script>

<div class="chip">
  <button class="open" title={label} aria-label={label} onclick={() => onOpen(book)}>
    <span class="name">{name}</span>
    <span class="pct">{percent}%</span>
    <span class="play"><Icon name="play" size={14} filled /></span>
  </button>
  <button class="close" title="Hide" aria-label="Hide Continue reading" onclick={onHide}>
    <Icon name="close" size={12} />
  </button>
  <span class="bar" style="width: {percent}%"></span>
</div>

<style>
  .chip {
    position: relative; display: flex; align-items: center; min-width: 0; max-width: 360px; height: 32px;
    border-radius: 8px; overflow: hidden; background: color-mix(in srgb, var(--fg) 6%, transparent);
  }
  .chip:hover { background: color-mix(in srgb, var(--fg) 10%, transparent); }
  button { height: 100%; min-height: 0; border: none; background: transparent; color: inherit; }
  .open { display: flex; align-items: center; gap: 0.6rem; min-width: 0; padding: 0 0.3rem 0 0.8rem; font-size: 0.85rem; }
  .play { display: grid; place-items: center; flex-shrink: 0; color: var(--accent); }
  .name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pct { flex-shrink: 0; color: var(--muted); font-variant-numeric: tabular-nums; }
  .close { display: grid; place-items: center; flex-shrink: 0; width: 24px; padding: 0; color: var(--muted); }
  .close:hover { color: var(--fg); }
  /* How far into the book, as a line along the bottom edge. */
  .bar { position: absolute; left: 0; bottom: 0; height: 2px; background: var(--accent); pointer-events: none; }

  :global(html.mobile) .chip { height: 40px; max-width: none; }
  :global(html.mobile) .close { width: 32px; }
</style>
