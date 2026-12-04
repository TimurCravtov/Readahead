<script lang="ts">
  import Home from './lib/Home.svelte'
  import Reader from './lib/Reader.svelte'
  import type { Book } from './lib/library'

  // The book being read, or null for the library.
  let reading = $state<Book | null>(null)
</script>

<main>
  {#if reading}
    {#key reading.id}
      <Reader book={reading} onBack={() => (reading = null)} />
    {/key}
  {:else}
    <Home onOpen={(b) => (reading = b)} />
  {/if}
</main>

<style>
  main { display: flex; flex-direction: column; height: 100%; }
</style>
