<script lang="ts">
  import { coverUrl, type Book } from './library'
  import Icon from './Icon.svelte'

  let {
    book,
    layout = 'grid',
    onOpen,
    onRemove,
  }: {
    book: Book
    layout?: 'grid' | 'list'
    onOpen: (b: Book) => void
    onRemove: (b: Book) => void
  } = $props()

  let menuOpen = $state(false)
  const cover = $derived(coverUrl(book))
  const pct = $derived(Math.round(book.progress * 100))
  const status = $derived(
    book.progress >= 0.995 ? 'Finished' : book.lastReadAt ? `${pct}%` : 'New',
  )

  // Placeholder cover: a stable hue from the title.
  const hue = $derived([...book.title].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7))
</script>

<svelte:window onclick={() => (menuOpen = false)} />

<article class="card {layout}">
  <button class="cover" onclick={() => onOpen(book)} title="Read {book.title}">
    {#if cover}
      <img src={cover} alt="" loading="lazy" />
    {:else}
      <div class="placeholder" style="--h: {hue}">
        <span>{book.title}</span>
      </div>
    {/if}
    {#if book.progress > 0}
      <div class="bar"><div style="width: {Math.max(2, pct)}%"></div></div>
    {/if}
  </button>

  <div class="meta">
    <button class="title" onclick={() => onOpen(book)}>{book.title}</button>
    <div class="author">{book.author || 'Unknown author'}</div>
    <div class="row">
      <span class="status" class:done={status === 'Finished'} class:new={status === 'New'}>
        {#if status === 'Finished'}<Icon name="check" size={12} />{/if}
        {status}
      </span>
      {#if layout === 'list' && book.page && book.totalPages}
        <span class="pages">Page {book.page} of {book.totalPages}</span>
      {/if}
      <span class="format">{book.format.toUpperCase()}</span>
      <div class="menu">
        <button
          class="icon-btn"
          aria-label="More actions"
          onclick={(e) => {
            e.stopPropagation()
            menuOpen = !menuOpen
          }}
        >
          <Icon name="more" />
        </button>
        {#if menuOpen}
          <div class="popover" role="menu">
            <button role="menuitem" onclick={() => onOpen(book)}>
              <Icon name="play" size={14} /> {book.lastReadAt ? 'Continue reading' : 'Start reading'}
            </button>
            <button role="menuitem" class="danger" onclick={() => onRemove(book)}>
              <Icon name="trash" size={14} /> Remove from library
            </button>
          </div>
        {/if}
      </div>
    </div>
  </div>
</article>

<style>
  .card { position: relative; min-width: 0; }
  .card.grid { display: flex; flex-direction: column; gap: 0.6rem; }
  .card.list {
    display: flex; gap: 1rem; align-items: center;
    padding: 0.6rem; border-radius: 12px;
  }
  .card.list:hover { background: color-mix(in srgb, var(--fg) 5%, transparent); }

  .cover {
    position: relative; display: block; padding: 0; border: none; overflow: hidden;
    aspect-ratio: 2 / 3; border-radius: 10px;
    background: color-mix(in srgb, var(--fg) 6%, transparent);
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.12), 0 6px 18px rgb(0 0 0 / 0.08);
    transition: transform 160ms ease, box-shadow 160ms ease;
  }
  .grid .cover { width: 100%; }
  .list .cover { width: 52px; flex-shrink: 0; border-radius: 6px; }
  .cover:hover { transform: translateY(-3px); box-shadow: 0 2px 4px rgb(0 0 0 / 0.14), 0 12px 28px rgb(0 0 0 / 0.14); }
  .cover img { width: 100%; height: 100%; object-fit: cover; display: block; }

  .placeholder {
    width: 100%; height: 100%; display: grid; place-items: center; padding: 12%;
    background: linear-gradient(160deg, hsl(var(--h) 45% 46%), hsl(calc(var(--h) + 40) 50% 30%));
    color: #fff; text-align: center; font-family: Georgia, 'Times New Roman', serif;
    font-size: 0.95rem; line-height: 1.25;
  }
  .list .placeholder { font-size: 0; }
  .placeholder span { display: -webkit-box; -webkit-line-clamp: 5; line-clamp: 5; -webkit-box-orient: vertical; overflow: hidden; }

  .bar { position: absolute; left: 0; right: 0; bottom: 0; height: 4px; background: rgb(0 0 0 / 0.25); }
  .bar div { height: 100%; background: var(--accent); }

  .meta { min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 0.15rem; }
  .title {
    padding: 0; border: none; text-align: left; font-weight: 600; font-size: 0.9rem;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .title:hover { color: var(--accent); }
  .author { color: var(--muted); font-size: 0.8rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .row { display: flex; align-items: center; gap: 0.5rem; margin-top: 0.2rem; font-size: 0.75rem; color: var(--muted); }
  .status { display: inline-flex; align-items: center; gap: 0.2rem; font-variant-numeric: tabular-nums; }
  .status.done { color: #3a9a5b; }
  .status.new { color: var(--accent); }
  .format { margin-left: auto; letter-spacing: 0.04em; font-size: 0.68rem; opacity: 0.8; }

  .menu { position: relative; }
  .icon-btn { display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: none; border-radius: 7px; }
  .icon-btn:hover { background: color-mix(in srgb, var(--fg) 10%, transparent); color: var(--fg); }
  .popover {
    position: absolute; right: 0; bottom: calc(100% + 4px); z-index: 10; min-width: 190px;
    display: flex; flex-direction: column; padding: 4px; border-radius: 10px;
    background: var(--bg); border: 1px solid color-mix(in srgb, var(--muted) 30%, transparent);
    box-shadow: 0 10px 30px rgb(0 0 0 / 0.18);
  }
  .popover button {
    display: flex; align-items: center; gap: 0.5rem; padding: 0.45rem 0.6rem;
    border: none; border-radius: 7px; text-align: left; font-size: 0.82rem; color: var(--fg);
  }
  .popover button:hover { background: color-mix(in srgb, var(--fg) 8%, transparent); color: var(--fg); }
  .popover .danger, .popover .danger:hover { color: #e5484d; }
</style>
