<script lang="ts">
  import Icon from './Icon.svelte'

  // The library's search field: among the library's controls on desktop, in the title bar on a phone.
  let { query = $bindable() }: { query: string } = $props()
</script>

<label class="search">
  <Icon name="search" size={15} />
  <input type="search" placeholder="Search" title="Search title, author or tag" aria-label="Search title, author or tag" bind:value={query} />
</label>

<style>
  .search {
    display: flex; align-items: center; gap: 0.4rem; height: 30px; padding: 0 0.6rem; border-radius: 8px;
    flex: 1 1 0; min-width: 0; max-width: 320px;
    color: var(--muted); background: color-mix(in srgb, var(--fg) 6%, transparent);
  }
  input {
    width: 100%; min-width: 0; border: none; outline: none; background: transparent; color: var(--fg); font: inherit;
    font-size: 0.85rem;
  }
  :global(html.mobile) .search { height: 40px; max-width: none; border-radius: 10px; }
  :global(html.mobile) input { font-size: 1rem; }
</style>
