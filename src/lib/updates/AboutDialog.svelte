<script lang="ts">
  import { openLink } from '../platform/links'
  import { onMount } from 'svelte'
  import logo from '../../assets/logo.png'
  import Icon from '../ui/Icon.svelte'
  import { updater, loadCurrentVersion } from './updater.svelte'
  import { changelog } from './changelog'
  import ReleaseNotesList from './ReleaseNotesList.svelte'

  let { onClose }: { onClose: () => void } = $props()

  const REPO = 'https://github.com/TimurCravtov/Readahead'

  let closeButton = $state<HTMLButtonElement>()
  /** Showing what changed in each version, in place of the about text. */
  let showLog = $state(false)

  /** Move the dialog to the page's root, so no panel around it can clip it or stack above it. */
  function toBody(node: HTMLElement) {
    document.body.appendChild(node)
    return { destroy: () => node.remove() }
  }

  onMount(() => {
    loadCurrentVersion()
    closeButton?.focus()
  })

  function keydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onClose()
    }
  }
</script>

<svelte:window onkeydown={keydown} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="backdrop" use:toBody onclick={onClose}>
  <div class="dialog" role="dialog" tabindex="-1" aria-modal="true" aria-label="About Readahead" onclick={(e) => e.stopPropagation()}>
    {#if showLog}
      <header>
        <button class="icon" onclick={() => (showLog = false)} aria-label="Back" title="Back"><Icon name="back" /></button>
        <h2>What's new</h2>
        <button class="icon" bind:this={closeButton} onclick={onClose} aria-label="Close" title="Close (Esc)"><Icon name="close" size={18} /></button>
      </header>
      <div class="log"><ReleaseNotesList releases={changelog} /></div>
    {:else}
      <img src={logo} alt="" />
      <h2>Readahead</h2>
      <p class="version">{updater.currentVersion ? `Version ${updater.currentVersion}` : ' '}</p>
      <p class="about">An ebook reader for your computer and phone, with notes, highlights and sync through your own Google Drive.</p>
      <div class="links">
        {#if changelog.length}
          <button class="repo" onclick={() => (showLog = true)}>
            <Icon name="info" size={16} />
            <span>What's new</span>
          </button>
        {/if}
        <a class="repo" href={REPO} onclick={(e) => (e.preventDefault(), openLink(REPO))}>
          <Icon name="external" size={16} />
          <span>github.com/TimurCravtov/Readahead</span>
        </a>
      </div>
      <div class="buttons">
        <button bind:this={closeButton} onclick={onClose}>Close</button>
      </div>
    {/if}
  </div>
</div>

<style>
  .backdrop {
    position: fixed; inset: 0; z-index: 100; display: grid; grid-template-columns: minmax(0, 1fr); justify-items: center; align-content: center; padding: 1rem;
    background: rgb(0 0 0 / 0.45); backdrop-filter: blur(2px); animation: fade 120ms ease-out;
  }
  .dialog {
    display: flex; flex-direction: column; align-items: center; max-height: min(85vh, 680px); box-sizing: border-box;
    width: 100%; max-width: 360px; padding: 1.4rem 1.2rem 1rem; border-radius: 16px; color: var(--fg); text-align: center;
    background: color-mix(in srgb, var(--fg) 5%, var(--bg));
    border: 1px solid color-mix(in srgb, var(--muted) 30%, transparent);
    box-shadow: 0 20px 60px rgb(0 0 0 / 0.35); animation: pop 140ms ease-out;
  }
  img { width: 56px; height: 56px; }
  h2 { margin: 0.5rem 0 0; font-size: 1.25rem; letter-spacing: -0.01em; }
  .version { margin: 0.15rem 0 0.9rem; color: var(--muted); font-size: 0.82rem; min-height: 1.2em; }
  .about { margin: 0 0 1rem; color: var(--muted); font-size: 0.9rem; line-height: 1.5; }
  .repo {
    display: inline-flex; align-items: center; gap: 0.45rem; max-width: 100%; padding: 0.5rem 0.8rem; border-radius: 10px;
    font-size: 0.88rem; color: var(--accent); text-decoration: none;
    border: 1px solid color-mix(in srgb, var(--muted) 35%, transparent);
  }
  .repo span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .links { display: flex; flex-direction: column; align-items: center; gap: 0.5rem; max-width: 100%; }
  button.repo { background: none; }
  /* What's new: back and close at opposite corners, the name between them. */
  header { display: flex; align-items: center; align-self: stretch; gap: 0.5rem; margin: -0.6rem -0.5rem 0.6rem; }
  header h2 { flex: 1; margin: 0; font-size: 1.1rem; }
  .icon, :global(html.mobile) .icon {
    display: grid; place-items: center; flex-shrink: 0; width: 40px; height: 40px; min-height: 0; padding: 0;
    border: none; border-radius: 50%; background: transparent; color: var(--fg);
  }
  .icon:hover { background: color-mix(in srgb, var(--fg) 9%, transparent); color: var(--fg); }
  .log { align-self: stretch; min-height: 0; overflow-y: auto; margin-right: -0.6rem; padding-right: 0.6rem; }
  .repo:hover { background: color-mix(in srgb, var(--accent) 10%, transparent); }
  .buttons { display: flex; justify-content: center; margin-top: 1.1rem; }
  button { padding: 0.5rem 1.4rem; border-radius: 9px; font-size: 0.9rem; border-color: color-mix(in srgb, var(--muted) 40%, transparent); }

  :global(html.mobile) .dialog { max-width: 420px; }
  :global(html.mobile) button, :global(html.mobile) .repo { min-height: 46px; font-size: 1rem; }

  @keyframes fade { from { opacity: 0; } }
  @keyframes pop { from { opacity: 0; transform: translateY(8px) scale(0.98); } }
</style>
