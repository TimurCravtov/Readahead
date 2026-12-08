<script lang="ts">
  import type { Snippet } from 'svelte'

  // The controls above a list: search at the left, then a choice and the icon buttons. On a phone the search takes a
  // line of its own, the choice sits at the left edge and the buttons at the right one.
  let { search, children, tools }: { search?: Snippet; children: Snippet; tools?: Snippet } = $props()
</script>

<div class="controls">
  {#if search}<div class="find">{@render search()}</div>{/if}
  {@render children()}
  {#if tools}<div class="tools">{@render tools()}</div>{/if}
</div>

<style>
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin-bottom: 1.1rem; }
  .find { display: flex; flex: 1 1 0; min-width: 0; margin-right: auto; }
  .tools { display: flex; gap: 0.15rem; }
  :global(html.mobile) .controls { margin-bottom: 0.85rem; }
  :global(html.mobile) .find { flex-basis: 100%; }
  :global(html.mobile) .tools { margin: 0 -0.5rem 0 auto; }
</style>
