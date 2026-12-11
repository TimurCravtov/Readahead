<script lang="ts">
  import { onMount } from 'svelte'
  import Icon from '../ui/Icon.svelte'
  import { sync, syncNow, ago } from './sync.svelte'

  // Shown in the title bar while Google Drive is the sync target: one glance says
  // whether everything is up to date, and a click syncs now.
  let now = $state(Date.now())
  onMount(() => {
    const t = setInterval(() => (now = Date.now()), 30_000)
    return () => clearInterval(t)
  })

  const phase = $derived(sync.busy ? 'busy' : sync.error ? 'error' : 'ok')

  const label = $derived(
    phase === 'busy'
      ? 'Syncing with Google Drive…'
      : phase === 'error'
        ? `Sync problem: ${sync.error}. Click to try again.`
        : sync.status?.lastSync
          ? `Google Drive: synced ${ago(sync.status.lastSync, now)}${sync.summary ? ` (${sync.summary})` : ''}. Click to sync now.`
          : 'Google Drive: not synced yet. Click to sync now.',
  )
</script>

{#if sync.status?.provider === 'gdrive' && !sync.status.paused}
  <button
    class="ghost nav sync"
    class:error={phase === 'error'}
    class:busy={phase === 'busy'}
    title={label}
    aria-label={label}
    disabled={phase === 'busy'}
    onclick={syncNow}
  >
    <span class="icon" aria-hidden="true">
      <Icon name={phase === 'error' ? 'cloudAlert' : 'cloud'} size={20} />
    </span>
  </button>
{/if}

<style>
  .sync { position: relative; }
  .icon { position: relative; display: grid; place-items: center; }
  .sync.error { color: var(--accent); }
  /* While a sync runs the cloud takes the accent color and breathes. */
  .sync.busy { opacity: 1; color: var(--accent); }
  .busy .icon { animation: breathe 1.2s ease-in-out infinite; }
  @keyframes breathe { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }
  @media (prefers-reduced-motion: reduce) { .busy .icon { animation: none; } }
</style>
