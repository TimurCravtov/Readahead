<script lang="ts">
  import { coverUrl, type Book } from './library'
  import Icon from './Icon.svelte'

  // "Continue reading" in the title bar: the book you were last in, one click from where you stopped.
  let { book, onOpen, onHide }: { book: Book; onOpen: (b: Book) => void; onHide: () => void } = $props()
  const percent = $derived(Math.round(book.progress * 100))
  const label = $derived(`Continue reading “${book.title}” (${percent}%)`)
</script>

<div class="chip">
  <button class="open" title={label} aria-label={label} onclick={() => onOpen(book)}>
    {#if coverUrl(book)}
      <img src={coverUrl(book)} alt="" />
    {:else}
      <span class="ph"><Icon name="book" size={12} /></span>
    {/if}
    <span class="what">Continue</span>
    <span class="name">{book.title}</span>
    <span class="pct">{percent}%</span>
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
  .open { display: flex; align-items: center; gap: 0.5rem; min-width: 0; padding: 0 0.4rem 0 0.35rem; font-size: 0.85rem; }
  img, .ph { flex-shrink: 0; width: 16px; height: 24px; border-radius: 2px; object-fit: cover; }
  .ph { display: grid; place-items: center; color: var(--muted); background: color-mix(in srgb, var(--fg) 10%, transparent); }
  .what { flex-shrink: 0; font-size: 0.68rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.07em; color: var(--accent); }
  .name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .pct { flex-shrink: 0; color: var(--muted); font-variant-numeric: tabular-nums; }
  .close { display: grid; place-items: center; flex-shrink: 0; width: 24px; padding: 0; color: var(--muted); }
  .close:hover { color: var(--fg); }
  /* How far into the book, as a line along the bottom edge. */
  .bar { position: absolute; left: 0; bottom: 0; height: 2px; background: var(--accent); pointer-events: none; }

  :global(html.mobile) .chip { height: 40px; max-width: none; }
  :global(html.mobile) .what { display: none; }
  :global(html.mobile) .close { width: 32px; }
</style>
