<script lang="ts">
  import { t } from '../i18n'
  import Icon from '../ui/Icon.svelte'
  import { pressed, problemOf } from './hotkeys'
  import { hotkeyOf, iconOf, keysOf, nameOf, sameKeys, withKeys, type Added } from './plugins.svelte'
  import { isChanged, setKeys } from './keys.svelte'

  // The keys of what a plugin adds, each on a button: press it, then the keys it is to have.
  let { plugin }: { plugin: string } = $props()
  const all = $derived(withKeys().filter((x) => x.plugin === plugin))

  /** The one that waits for keys, and what was wrong with those pressed last. */
  let asking = $state<string | null>(null)
  let wrong = $state<{ name: string; text: string } | null>(null)
  const isMod = (key: string) => ['Control', 'Alt', 'AltGraph', 'Shift', 'Meta'].includes(key)

  function press(x: Added, e: KeyboardEvent) {
    const name = nameOf(x)
    if (asking !== name) return
    // Tab goes on to the next button, as anywhere.
    if (e.key === 'Tab' && !e.ctrlKey && !e.altKey) return
    e.preventDefault()
    e.stopPropagation()
    if (isMod(e.key) || e.repeat) return
    if (e.key === 'Escape') return stop()
    const keys = pressed(e)
    const problem = problemOf(keys)
    const other = problem ? undefined : sameKeys(keys, x)
    if (problem === 'taken') wrong = { name, text: t('plug.keysTaken', { keys: keysOf(keys) }) }
    else if (problem) wrong = { name, text: t('plug.keysForm') }
    else if (other) wrong = { name, text: t('plug.keysUsed', { keys: keysOf(keys), name: other.name }) }
    else {
      setKeys(name, keys === x.hotkey ? null : keys)
      stop()
    }
  }
  function stop() {
    asking = null
    wrong = null
  }
</script>

{#if all.length}
  <div class="shortcuts">
    <span class="title">{t('plug.shortcuts')}</span>
    {#each all as x (nameOf(x))}
      {@const name = nameOf(x)}
      {@const keys = hotkeyOf(x)}
      <div class="line">
        <Icon name={iconOf(x)} size={15} />
        <span class="name">{x.name}</span>
        {#if asking !== name && isChanged(name) && x.hotkey && keys !== x.hotkey}
          <button class="side" onclick={() => setKeys(name, null)} title={t('plug.keysUsual', { keys: keysOf(x.hotkey) })} aria-label={t('plug.keysUsual', { keys: keysOf(x.hotkey) })}><Icon name="undo" size={14} /></button>
        {/if}
        {#if asking !== name && keys}
          <button class="side" onclick={() => setKeys(name, x.hotkey ? '' : null)} title={t('plug.keysNone')} aria-label={t('plug.keysNone')}><Icon name="close" size={14} /></button>
        {/if}
        <button class="keys" class:asking={asking === name} class:none={!keys} aria-label="{x.name}: {keys ? keysOf(keys) : t('plug.keysSet')}" onclick={() => ((wrong = null), (asking = asking === name ? null : name))} onkeydown={(e) => press(x, e)} onblur={() => asking === name && stop()}>
          {asking === name ? t('plug.keysPress') : keys ? keysOf(keys) : t('plug.keysSet')}
        </button>
      </div>
      {#if wrong?.name === name}<p role="alert">{wrong.text}</p>{/if}
    {/each}
  </div>
{/if}

<style>
  .shortcuts { display: flex; flex-direction: column; gap: 0.35rem; }
  .title { color: var(--muted); font-size: 0.8rem; line-height: 1.4; }
  .line { display: flex; align-items: center; gap: 0.5rem; min-height: 30px; font-size: 0.84rem; }
  .line > :global(svg) { flex-shrink: 0; color: var(--muted); }
  .name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
  .side { display: grid; place-items: center; flex-shrink: 0; width: 26px; height: 26px; padding: 0; border: none; border-radius: 50%; color: var(--muted); background: none; }
  .side:hover { color: var(--fg); background: color-mix(in srgb, var(--fg) 10%, transparent); }
  .keys {
    flex-shrink: 0; min-width: 5rem; padding: 0.3rem 0.75rem; border: 1px solid transparent; border-radius: 999px; font-size: 0.8rem; font-weight: 550;
    color: var(--fg); background: color-mix(in srgb, var(--fg) 8%, transparent);
  }
  .keys:hover { color: var(--fg); background: color-mix(in srgb, var(--fg) 13%, transparent); }
  .keys.none { color: var(--muted); }
  .keys.asking { border-color: var(--accent); color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, transparent); outline: none; }
  p { margin: 0 0 0.2rem; color: var(--danger); font-size: 0.8rem; text-align: right; }
</style>
