<script lang="ts">
  import Icon from './Icon.svelte'
  import { FILTERS, SORTS, type Filter, type Sort, type Layout } from './libraryView'

  let {
    filter = $bindable(),
    query = $bindable(),
    sort = $bindable(),
    layout = $bindable(),
    counts,
  }: {
    filter: Filter
    query: string
    sort: Sort
    layout: Layout
    counts: Record<Filter, number>
  } = $props()
</script>

<div class="controls">
  <div class="chips" role="tablist">
    {#each FILTERS as f}
      <button role="tab" aria-selected={filter === f.id} class:active={filter === f.id} onclick={() => (filter = f.id)}>
        {f.label} <span class="count">{counts[f.id]}</span>
      </button>
    {/each}
  </div>
  <label class="search">
    <Icon name="search" size={15} />
    <input type="search" placeholder="Search title, author or tag" bind:value={query} />
  </label>
  <select bind:value={sort} aria-label="Sort by">
    {#each SORTS as s}<option value={s.id}>{s.label}</option>{/each}
  </select>
  <div class="seg" role="group" aria-label="Layout">
    <button aria-label="Grid" class:active={layout === 'grid'} onclick={() => (layout = 'grid')}>
      <Icon name="grid" size={15} />
    </button>
    <button aria-label="List" class:active={layout === 'list'} onclick={() => (layout = 'list')}>
      <Icon name="list" size={15} />
    </button>
  </div>
</div>

<style>
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin-bottom: 1.25rem; }
  .chips { display: flex; gap: 0.3rem; margin-right: auto; }
  .chips button {
    height: 30px; padding: 0 0.75rem; font-size: 0.82rem; border: none; border-radius: 999px;
    background: color-mix(in srgb, var(--fg) 6%, transparent);
  }
  .chips button:hover { color: var(--fg); background: color-mix(in srgb, var(--fg) 10%, transparent); }
  .chips button.active { background: var(--fg); color: var(--bg); }
  .count { opacity: 0.6; margin-left: 0.15rem; font-variant-numeric: tabular-nums; }

  .search {
    display: flex; align-items: center; gap: 0.4rem; height: 30px; padding: 0 0.6rem; border-radius: 8px;
    color: var(--muted); background: color-mix(in srgb, var(--fg) 6%, transparent);
  }
  .search input { width: 190px; border: none; outline: none; background: transparent; color: var(--fg); font: inherit; font-size: 0.85rem; }
  select {
    height: 30px; padding: 0 0.5rem; border: none; border-radius: 8px; font: inherit; font-size: 0.85rem;
    color: var(--fg); background: color-mix(in srgb, var(--fg) 6%, transparent);
  }
  select option { background: var(--bg); color: var(--fg); }
  .seg { display: flex; padding: 2px; border-radius: 8px; background: color-mix(in srgb, var(--fg) 6%, transparent); }
  .seg button { display: grid; place-items: center; width: 30px; height: 26px; padding: 0; border: none; border-radius: 6px; }
  .seg button.active { background: var(--bg); color: var(--fg); box-shadow: 0 1px 3px rgb(0 0 0 / 0.15); }
</style>
