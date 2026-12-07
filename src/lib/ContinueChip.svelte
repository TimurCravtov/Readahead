<script lang="ts">
  import type { Book } from './library'
  import Icon from './Icon.svelte'

  // "Continue reading" at the top of the library: the book you were last in, one click from where you stopped.
  let { book, onOpen, onHide }: { book: Book; onOpen: (b: Book) => void; onHide: () => void } = $props()
  const percent = $derived(Math.round(book.progress * 100))
  const name = $derived(book.author ? `${book.author} – ${book.title}` : book.title)
  const label = $derived(`Continue reading ${name} (${percent}%)`)
</script>

<div class="chip" data-book={book.id}>
  <button class="open" title={label} aria-label={label} onclick={() => onOpen(book)}>
    <span class="name">{name}</span>
    <span class="pct">{percent}%</span>
    <span class="play"><Icon name="play" size={17} filled /></span>
  </button>
  <button class="close" title="Hide" aria-label="Hide Continue reading" onclick={onHide}>
    <Icon name="close" size={14} />
  </button>
  <span class="bar" style="width: {percent}%"></span>
</div>

<style>
  .chip {
    position: relative; display: flex; align-items: center; min-width: 0; max-width: 520px; height: 36px;
    border-radius: 9px; overflow: hidden; background: color-mix(in srgb, var(--fg) 6%, transparent);
  }
  .chip:hover { background: color-mix(in srgb, var(--fg) 10%, transparent); }
  button { height: 100%; min-height: 0; border: none; background: transparent; color: inherit; }
  .open { display: flex; align-items: center; gap: 0.6rem; min-width: 0; padding: 0 0.35rem 0 0.95rem; font-size: 0.95rem; }
  .play { display: grid; place-items: center; flex-shrink: 0; color: var(--accent); }
  .name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pct { flex-shrink: 0; color: var(--muted); font-variant-numeric: tabular-nums; }
  .close { display: grid; place-items: center; flex-shrink: 0; width: 28px; padding: 0; color: var(--muted); }
  .close:hover { color: var(--fg); }
  /* How far into the book, as a line along the bottom edge. */
  .bar { position: absolute; left: 0; bottom: 0; height: 2px; background: var(--accent); pointer-events: none; }

  /* On a phone it spans the page, with the percent and the play button at the far end. */
  :global(html.mobile) .chip { height: 48px; max-width: none; flex: 1; }
  :global(html.mobile) .open { flex: 1; font-size: 1rem; }
  :global(html.mobile) .name { flex: 1; text-align: left; }
  :global(html.mobile) .close { width: 32px; }
</style>
