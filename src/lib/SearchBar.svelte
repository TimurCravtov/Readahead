<script lang="ts" module>
  export interface SearchGroup {
    label: string
    items: { cfi: string; excerpt: { pre: string; match: string; post: string } }[]
  }
</script>

<script lang="ts">
  import { tick, untrack } from 'svelte'
  import Icon from './Icon.svelte'

  // Searching a book: a line that stays up while you go through what it found, with the list of matches under it when
  // wanted. With a mouse it is part of the title bar, where the search button was; on a phone it lies under the bar.
  let {
    query,
    results,
    searching,
    at,
    listOpen,
    under = false,
    inline = false,
    onSubmit,
    onStep,
    onPick,
    onToggleList,
    onClose,
  }: {
    /** What the results are for. */
    query: string
    results: SearchGroup[]
    searching: boolean
    /** The match gone to, counted through all groups; -1 before the first. */
    at: number
    listOpen: boolean
    /** The title bar is up, so the line goes under it. */
    under?: boolean
    /** The line is in the title bar itself. */
    inline?: boolean
    onSubmit: (text: string) => void
    onStep: (by: 1 | -1) => void
    onPick: (index: number) => void
    onToggleList: () => void
    onClose: () => void
  } = $props()

  let text = $state(untrack(() => query))
  let input = $state<HTMLInputElement>()
  let list = $state<HTMLElement>()
  const found = $derived(results.reduce((n, g) => n + g.items.length, 0))
  /** Each group with the number of the matches before it. */
  const groups = $derived(
    results.reduce<(SearchGroup & { from: number })[]>((all, g) => {
      const last = all.at(-1)
      all.push({ ...g, from: last ? last.from + last.items.length : 0 })
      return all
    }, []),
  )
  /** The results shown are those of what is in the field. */
  const current = $derived(!!query && text.trim() === query)

  $effect(() => {
    input?.focus()
  })
  // Opening the list again shows the match you are at.
  $effect(() => {
    if (!listOpen || !list) return
    tick().then(() => list?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'center' }))
  })

  function onKey(e: KeyboardEvent) {
    e.stopPropagation()
    if (e.key === 'Escape') return onClose()
    if (e.key !== 'Enter') return
    e.preventDefault()
    // As in a browser: Enter again goes on to the next match (Shift: the one before).
    if (current && !listOpen && found) onStep(e.shiftKey ? -1 : 1)
    else {
      onSubmit(text.trim())
      // A phone's keyboard would cover half of the list.
      if (matchMedia('(pointer: coarse)').matches) input?.blur()
    }
  }
</script>

<div class="search" class:under class:inline class:listing={listOpen && !!query} role="search">
  <div class="line">
    <label class="field">
      <Icon name="search" size={15} />
      <input
        bind:this={input}
        bind:value={text}
        type="search"
        enterkeyhint="search"
        placeholder="Search in this book"
        aria-label="Search in this book"
        onkeydown={onKey}
      />
    </label>
    {#if current}
      <button class="count" onclick={onToggleList} aria-expanded={listOpen} title="Show or hide the results">
        {at >= 0 ? `${at + 1}/${found}` : found}{searching ? '…' : ''}
      </button>
      <button class="step back" disabled={!found} onclick={() => onStep(-1)} aria-label="Previous result" title="Previous (Shift+Enter)">
        <Icon name="chevron" size={18} />
      </button>
      <button class="step" disabled={!found} onclick={() => onStep(1)} aria-label="Next result" title="Next (Enter)">
        <Icon name="chevron" size={18} />
      </button>
    {/if}
    <button class="step" onclick={onClose} aria-label="Close search" title="Close (Esc)">
      <Icon name="close" size={16} />
    </button>
  </div>

  {#if listOpen && query}
    <div class="list" bind:this={list}>
      {#if query.length < 2}
        <p class="empty">Type at least two letters.</p>
      {:else}
        {#each groups as g (g.from)}
          <h3>{g.label || 'Untitled section'}</h3>
          {#each g.items as r, i (r.cfi)}
            <button class="match" class:current={g.from + i === at} aria-current={g.from + i === at} onclick={() => onPick(g.from + i)}>
              {r.excerpt.pre}<mark>{r.excerpt.match}</mark>{r.excerpt.post}
            </button>
          {/each}
        {/each}
        {#if searching}<p class="empty">Searching…</p>{:else if !found}<p class="empty">Nothing found.</p>{/if}
      {/if}
    </div>
  {/if}
</div>

<style>
  /* A mouse: a card at the top right, which leaves the page in view beside the list. */
  .search {
    position: absolute; top: 0.5rem; right: 0.75rem; z-index: 13; width: min(400px, calc(100% - 1.5rem)); max-height: 70%;
    display: flex; flex-direction: column; overflow: hidden; border-radius: 14px; background: var(--bg); color: var(--fg);
    border: 1px solid color-mix(in srgb, var(--muted) 30%, transparent); box-shadow: 0 12px 34px rgb(0 0 0 / 0.22);
    animation: drop 160ms ease-out;
  }
  .search.under { top: calc(46px + 0.5rem); }
  @keyframes drop { from { translate: 0 -8px; opacity: 0; } }
  .line { display: flex; align-items: center; gap: 0.15rem; flex-shrink: 0; padding: 0.4rem 0.4rem 0.4rem 0.5rem; }
  .field {
    flex: 1; min-width: 0; display: flex; align-items: center; gap: 0.5rem; height: 34px; padding: 0 0.75rem; border-radius: 999px;
    color: var(--muted); background: color-mix(in srgb, var(--fg) 7%, transparent);
  }
  input { flex: 1; min-width: 0; border: none; outline: none; background: transparent; color: var(--fg); font: inherit; font-size: 0.9rem; }
  input::-webkit-search-cancel-button { display: none; }
  button { border: none; background: transparent; color: var(--fg); min-height: 0; }
  button:disabled { opacity: 0.3; cursor: default; }
  .count { flex-shrink: 0; padding: 0 0.45rem; height: 32px; border-radius: 8px; font-size: 0.8rem; color: var(--muted); font-variant-numeric: tabular-nums; }
  .step { display: grid; place-items: center; flex-shrink: 0; width: 32px; height: 32px; padding: 0; border-radius: 50%; }
  .step:hover:not(:disabled), .count:hover { background: color-mix(in srgb, var(--fg) 9%, transparent); color: var(--fg); }
  /* The icon points right: the next match is below, the one before above. */
  .step :global(svg) { rotate: 90deg; }
  .step.back :global(svg) { rotate: -90deg; }
  .step[aria-label='Close search'] :global(svg) { rotate: none; }

  .list { flex: 1; min-height: 0; overflow-y: auto; padding: 0 0.4rem 0.5rem; border-top: 1px solid color-mix(in srgb, var(--muted) 20%, transparent); }
  h3 { margin: 0.8rem 0.5rem 0.25rem; font-size: 0.75rem; font-weight: 600; color: var(--muted); }
  .match {
    display: block; width: 100%; padding: 0.5rem 0.6rem; border-radius: 10px; text-align: left; font-size: 0.85rem; line-height: 1.4;
  }
  .match:hover { background: color-mix(in srgb, var(--fg) 7%, transparent); color: var(--fg); }
  .match.current { background: color-mix(in srgb, var(--accent) 13%, transparent); }
  mark { background: color-mix(in srgb, var(--accent) 35%, transparent); color: inherit; border-radius: 2px; padding: 0 1px; }
  .empty { margin: 1.2rem; text-align: center; color: var(--muted); font-size: 0.85rem; }

  /* In the title bar: the field grows out to the left of where the button was, and the list hangs under it. */
  .search.inline {
    position: relative; top: auto; right: auto; width: min(440px, 46vw); max-height: none; overflow: visible; border: none;
    border-radius: 0; background: transparent; box-shadow: none; animation: widen 180ms ease-out;
  }
  @keyframes widen { from { clip-path: inset(0 0 0 100%); } to { clip-path: inset(0); } }
  .inline .line { padding: 0; }
  .inline .field { height: 32px; }
  .inline .list {
    position: absolute; top: calc(100% + 8px); right: 0; width: 100%; min-width: 340px; max-height: min(70vh, 560px);
    padding-top: 0; border: 1px solid color-mix(in srgb, var(--muted) 30%, transparent); border-radius: 14px;
    background: var(--bg); box-shadow: 0 12px 34px rgb(0 0 0 / 0.22); user-select: none;
  }

  /* A phone: the line across the screen, and the list over the whole page. */
  :global(html.mobile) .search {
    left: 0; right: 0; top: 0; width: auto; max-height: none; border-radius: 0; border-width: 0 0 1px; box-shadow: 0 8px 20px rgb(0 0 0 / 0.18);
  }
  :global(html.mobile) .search.under { top: 52px; }
  :global(html.mobile) .search.listing { bottom: 0; }
  :global(html.mobile) .line { padding: 0.4rem 0.3rem 0.4rem 0.6rem; }
  :global(html.mobile) .field { height: 42px; }
  :global(html.mobile) input { font-size: 1rem; }
  :global(html.mobile) .count { height: 42px; font-size: 0.9rem; }
  :global(html.mobile) .step { width: 40px; height: 42px; }
  :global(html.mobile) .match { padding: 0.7rem 0.6rem; font-size: 1rem; }
  :global(html.mobile) h3 { font-size: 0.85rem; }
</style>
