<script lang="ts">
  import Icon from './Icon.svelte'
  import SearchBox from './SearchBox.svelte'
  import { isMobile } from './platform'
  import { SORTS, type Sort, type Layout } from './libraryView'

  let {
    query = $bindable(),
    sort = $bindable(),
    layout = $bindable(),
  }: {
    query: string
    sort: Sort
    layout: Layout
  } = $props()
</script>

<div class="controls">
  <!-- A phone has its search in the title bar (Home). -->
  {#if !isMobile}<div class="find"><SearchBox bind:query /></div>{/if}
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
  .find { display: flex; flex: 1 1 0; min-width: 0; margin-right: auto; }
  select {
    height: 30px; padding: 0 0.5rem; border: none; border-radius: 8px; font: inherit; font-size: 0.85rem;
    color: var(--fg); background: color-mix(in srgb, var(--fg) 6%, transparent);
  }
  select option { background: var(--bg); color: var(--fg); }
  .seg { display: flex; padding: 2px; border-radius: 8px; background: color-mix(in srgb, var(--fg) 6%, transparent); }
  .seg button { display: grid; place-items: center; width: 30px; height: 26px; padding: 0; border: none; border-radius: 6px; }
  .seg button.active { background: var(--bg); color: var(--fg); box-shadow: 0 1px 3px rgb(0 0 0 / 0.15); }
  :global(html.mobile) .seg { margin-left: auto; }
  /* As high as the sort box beside it, not the 44px a phone gives buttons; wider instead, to stay easy to hit. */
  :global(html.mobile) .seg button { min-height: 0; width: 38px; }
</style>
