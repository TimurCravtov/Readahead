<script lang="ts">
  import { onMount } from 'svelte'
  import { onBackButtonPress } from '@tauri-apps/api/app'
  import { getCurrentWindow } from '@tauri-apps/api/window'
  import Home from './lib/Home.svelte'
  import Reader from './lib/Reader.svelte'
  import type { Book } from './lib/library'

  // The book being read, or null for the library.
  let reading = $state<Book | null>(null)

  // Android's back button: the same as Esc in the reader (which closes whatever is open, then
  // leaves the book); from the library it leaves the app.
  onMount(() => {
    if (!/Android/i.test(navigator.userAgent)) return
    const listener = onBackButtonPress(() => {
      if (reading) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      else getCurrentWindow().close()
    })
    return () => {
      listener.then((l) => l.unregister())
    }
  })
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
  /* On phones the page runs edge to edge: keep clear of the status bar, notch and gesture bar. */
  main {
    display: flex; flex-direction: column; height: 100%; box-sizing: border-box;
    padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
  }
</style>
