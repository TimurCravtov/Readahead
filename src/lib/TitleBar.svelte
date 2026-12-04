<script lang="ts">
  import type { Snippet } from 'svelte'
  import { getCurrentWindow } from '@tauri-apps/api/window'
  import Icon from './Icon.svelte'
  import logo from '../assets/logo.png'

  let { title = '', leading, actions }: { title?: string; leading?: Snippet; actions?: Snippet } = $props()

  // Only Windows runs undecorated (src-tauri/tauri.windows.conf.json);
  // macOS and Linux keep their native title bars.
  const custom = navigator.userAgent.includes('Windows')
  const win = getCurrentWindow()
  let maximized = $state(false)

  $effect(() => {
    if (!custom) return
    const sync = async () => (maximized = await win.isMaximized())
    sync()
    const unlisten = win.onResized(sync)
    return () => {
      unlisten.then((f) => f())
    }
  })
</script>

{#if custom}
  <div class="titlebar" class:maximized data-tauri-drag-region>
    {#if leading}<div class="leading">{@render leading()}</div>{/if}
    <img class="logo" src={logo} alt="" data-tauri-drag-region />
    <!-- The app name shows only where there is no book title to show instead. -->
    {#if !title}<span class="app" data-tauri-drag-region>Readahead</span>{/if}
    <span class="title" data-tauri-drag-region>{title}</span>
    <div class="actions">{@render actions?.()}</div>
    <div class="controls">
      <button aria-label="Minimize" onclick={() => win.minimize()}>
        <Icon name="minimize" />
      </button>
      <button aria-label={maximized ? 'Restore' : 'Maximize'} onclick={() => win.toggleMaximize()}>
        <Icon name={maximized ? 'restore' : 'maximize'} />
      </button>
      <button class="close" aria-label="Close" onclick={() => win.close()}>
        <Icon name="close" />
      </button>
    </div>
  </div>
{:else}
  <div class="toolbar">
    {#if leading}<div class="leading">{@render leading()}</div>{/if}
    <span class="title">{title}</span>
    <div class="actions">{@render actions?.()}</div>
  </div>
{/if}

<style>
  .titlebar,
  .toolbar {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    height: 40px;
    flex-shrink: 0;
    padding-left: 0.75rem;
    user-select: none;
    border-bottom: 1px solid color-mix(in srgb, var(--muted) 25%, transparent);
  }
  .toolbar { padding-right: 0.75rem; }
  .logo { width: 20px; height: 20px; border-radius: 50%; }
  .app { font-weight: 600; font-size: 0.85rem; }
  .title { color: var(--muted); font-size: 0.85rem; }
  .title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .actions, .leading { display: flex; gap: 0.25rem; }
  .leading { margin-left: -0.25rem; }

  .controls { display: flex; align-self: stretch; gap: 2px; padding: 4px; }
  .controls button {
    display: grid;
    place-items: center;
    width: 40px;
    padding: 0;
    border: none;
    border-radius: 8px;
    color: var(--fg);
    background: transparent;
    transition: background-color 120ms ease, color 120ms ease;
  }
  .controls button:hover { background: color-mix(in srgb, var(--fg) 10%, transparent); color: var(--fg); }
  .controls button:active { background: color-mix(in srgb, var(--fg) 16%, transparent); }
  .controls .close:hover { background: #e5484d; color: #fff; }
  .controls .close:active { background: #c93c41; color: #fff; }
</style>
