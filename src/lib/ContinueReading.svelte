<script lang="ts">
  import { coverUrl, type Book } from './library'
  import Icon from './Icon.svelte'

  let { book, onOpen, onHide }: { book: Book; onOpen: (b: Book) => void; onHide: () => void } = $props()
  const percent = $derived(Math.round(book.progress * 100))
</script>

<section class="hero">
  <button class="hero-close" aria-label="Hide Continue reading" title="Hide" onclick={onHide}>
    <Icon name="close" size={16} />
  </button>
  <button class="hero-cover" onclick={() => onOpen(book)}>
    {#if coverUrl(book)}
      <img src={coverUrl(book)} alt="" />
    {:else}
      <div class="hero-ph"><Icon name="book" size={32} /></div>
    {/if}
  </button>
  <div class="hero-meta">
    <span class="eyebrow">Continue reading</span>
    <h1>{book.title}</h1>
    <p class="hero-author">{book.author || 'Unknown author'}</p>
    <div class="hero-progress">
      <div class="track"><div style="width: {percent}%"></div></div>
      <span>
        {percent}%
        {#if book.page && book.totalPages}· page {book.page} of {book.totalPages}{/if}
      </span>
    </div>
    <button class="resume" onclick={() => onOpen(book)}>
      <Icon name="play" size={14} /> Resume
    </button>
  </div>
</section>

<style>
  .hero {
    position: relative; display: flex; gap: 1.5rem; align-items: center; padding: 1.25rem; margin-bottom: 1.75rem;
    border-radius: 16px; background: color-mix(in srgb, var(--fg) 4%, transparent);
  }
  .hero-close {
    position: absolute; top: 0.5rem; right: 0.5rem; display: grid; place-items: center; width: 30px; height: 30px; padding: 0;
    border: none; border-radius: 8px; color: var(--muted);
  }
  .hero-close:hover { background: color-mix(in srgb, var(--fg) 10%, transparent); color: var(--fg); }
  .hero-cover {
    width: 110px; aspect-ratio: 2 / 3; padding: 0; border: none; border-radius: 10px; overflow: hidden; flex-shrink: 0;
    box-shadow: 0 8px 24px rgb(0 0 0 / 0.2);
  }
  .hero-cover img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .hero-ph { width: 100%; height: 100%; display: grid; place-items: center; color: var(--muted); }
  .hero-meta { min-width: 0; flex: 1; display: flex; flex-direction: column; align-items: flex-start; gap: 0.35rem; }
  .eyebrow { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); font-weight: 600; }
  h1 { margin: 0; font-size: 1.4rem; line-height: 1.2; font-family: Georgia, 'Times New Roman', serif; }
  .hero-author { margin: 0; color: var(--muted); font-size: 0.9rem; }
  .hero-progress { display: flex; align-items: center; gap: 0.75rem; width: 100%; max-width: 420px; margin: 0.4rem 0 0.6rem; font-size: 0.8rem; color: var(--muted); font-variant-numeric: tabular-nums; }
  .track { flex: 1; height: 6px; border-radius: 3px; background: color-mix(in srgb, var(--fg) 12%, transparent); overflow: hidden; }
  .track div { height: 100%; background: var(--accent); border-radius: 3px; }
  .resume {
    display: inline-flex; align-items: center; gap: 0.4rem; height: 30px; padding: 0 0.8rem;
    font-size: 0.85rem; border: none; border-radius: 8px; background: var(--accent); color: #fff;
  }
  .resume:hover { color: #fff; filter: brightness(1.08); }
</style>
