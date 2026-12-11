<script lang="ts">
  import { untrack } from 'svelte'
  import Icon from './Icon.svelte'
  import { openLink } from './links'
  import { previews, searchEngines, searchWith, type Preview } from './lookup'

  // Searching for selected words: what Wikipedia says, right here, and the other engines a tap away.
  let { words, language, onClose }: { words: string; language: string; onClose: () => void } = $props()

  let query = $state(untrack(() => words))
  /** What the results are for: the field is searched on Enter, not on every key. */
  let asked = $state(untrack(() => words))
  let results = $state<Preview[] | null>(null)
  let failed = $state(false)
  const engines = $derived(searchEngines())

  $effect(() => {
    const stop = new AbortController()
    results = null
    failed = false
    previews(asked, language, stop.signal).then(
      (r) => (results = r),
      (e) => {
        if (stop.signal.aborted) return
        console.warn('No preview', e)
        failed = true
      },
    )
    return () => stop.abort()
  })
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions (Escape is the reader's) -->
<div class="backdrop" onclick={onClose}></div>
<div class="sheet" role="dialog" aria-label="Search">
  <form
    onsubmit={(e) => {
      e.preventDefault()
      if (query.trim()) asked = query.trim()
    }}
  >
    <label class="field"><Icon name="search" size={15} /><input type="search" enterkeyhint="search" aria-label="Search for" bind:value={query} /></label>
    <button type="button" class="close" aria-label="Close" onclick={onClose}><Icon name="close" size={16} /></button>
  </form>

  <div class="engines">
    {#each engines as engine, i (engine.id)}
      <button class:usual={i === 0} onclick={() => searchWith(engine, query.trim() || asked, language)}>{engine.label}</button>
    {/each}
  </div>

  <ul>
    {#each results ?? [] as r (r.url)}
      <li>
        <button onclick={() => openLink(r.url)}>
          <span class="about"><strong>{r.title}</strong><span>{r.text}</span></span>
          {#if r.image}<img src={r.image} alt="" />{/if}
        </button>
      </li>
    {/each}
  </ul>
  <p class="state">
    {#if failed}Couldn't reach Wikipedia. The engines above still work.
    {:else if !results}Searching…
    {:else if !results.length}Nothing on Wikipedia ({language}) for this.
    {:else}From Wikipedia ({language}){/if}
  </p>
</div>

<style>
  .backdrop { position: fixed; inset: 0; z-index: 45; background: rgb(0 0 0 / 0.3); }
  .sheet {
    position: fixed; z-index: 46; left: 50%; bottom: 0; transform: translateX(-50%); width: min(560px, 100%); max-height: 70vh;
    display: flex; flex-direction: column; gap: 0.6rem; padding: 0.7rem 0.7rem calc(0.5rem + env(safe-area-inset-bottom));
    border-radius: 18px 18px 0 0; background: var(--bg); color: var(--fg);
    border: 1px solid color-mix(in srgb, var(--muted) 28%, transparent); border-bottom: none;
    box-shadow: 0 -10px 36px rgb(0 0 0 / 0.25);
  }
  form { display: flex; gap: 0.4rem; }
  .field {
    display: flex; flex: 1; min-width: 0; align-items: center; gap: 0.5rem; padding: 0 0.7rem; height: 38px; border-radius: 19px;
    background: color-mix(in srgb, var(--fg) 7%, transparent); color: var(--muted);
  }
  .field input { flex: 1; min-width: 0; border: none; outline: none; background: transparent; color: var(--fg); font: inherit; }
  .close { display: grid; place-items: center; width: 38px; padding: 0; border: none; border-radius: 50%; }
  .engines { display: flex; flex-shrink: 0; gap: 0.35rem; overflow-x: auto; scrollbar-width: none; }
  .engines button {
    flex-shrink: 0; padding: 0.3rem 0.8rem; border: none; border-radius: 999px; font-size: 0.85rem;
    background: color-mix(in srgb, var(--fg) 7%, transparent);
  }
  .engines button.usual { background: color-mix(in srgb, var(--accent) 18%, transparent); color: var(--accent); font-weight: 600; }
  ul { margin: 0; padding: 0; list-style: none; overflow-y: auto; min-height: 0; }
  li button {
    display: flex; align-items: flex-start; gap: 0.7rem; width: 100%; padding: 0.55rem 0.4rem; border: none; border-radius: 10px; text-align: left;
  }
  li button:hover { color: var(--fg); background: color-mix(in srgb, var(--fg) 7%, transparent); }
  .about { display: flex; flex: 1; min-width: 0; flex-direction: column; gap: 0.15rem; }
  .about span {
    color: var(--muted); font-size: 0.82rem; line-height: 1.4;
    display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  img { width: 48px; height: 48px; flex-shrink: 0; object-fit: cover; border-radius: 8px; }
  .state { margin: 0; text-align: center; color: var(--muted); font-size: 0.75rem; }
</style>
