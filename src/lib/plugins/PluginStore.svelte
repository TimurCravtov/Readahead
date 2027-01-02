<script module lang="ts">
  import { listStore, type Listed } from './github'

  // What the store had, kept while the app runs: the settings are opened often, and GitHub counts the requests.
  const KEEP_MS = 10 * 60_000
  let kept: { list: Listed[]; at: number } | null = null
  export const lastListed = () => kept?.list ?? null

  declare const __APP_VERSION__: string
</script>

<script lang="ts">
  import { onMount } from 'svelte'
  import { t } from '../i18n'
  import { openLink } from '../platform/links'
  import Dots from '../ui/Dots.svelte'
  import Icon from '../ui/Icon.svelte'
  import { fromStore, isWeb, store } from '../platform/platform'
  import { compareVersions, updateNotes } from '../updates/changelog'
  import { checkForUpdates, installLabel, installUpdate, updater } from '../updates/updater.svelte'
  import WhatsNewDialog from '../updates/WhatsNewDialog.svelte'
  import Developer from './Developer.svelte'
  import { findPlugins } from './find'
  import { STORE } from './github'
  import PluginHead from './PluginHead.svelte'
  import { plugins } from './plugins.svelte'
  import { tagName } from './tags'

  // The plugins in the store's repository on GitHub, to install or update.
  let {
    query,
    tag,
    list = $bindable(),
    onTag,
    onPick,
  }: {
    /** Only those with these words. */
    query: string
    /** Only those with this tag; '' for all. */
    tag: string
    /** What the store has; null until it is known. */
    list: Listed[] | null
    onTag: (tag: string) => void
    onPick: (plugin: Listed) => Promise<void>
  } = $props()

  const tagged = $derived((list ?? []).filter((p) => !tag || p.tags.includes(tag)))
  const found = $derived(findPlugins(tagged, query, (p) => ({ ...p, tags: p.tags.map(tagName) })))
  const elsewhere = $derived(found.filter((p) => plugins.elsewhere.includes(p.id)))
  const rest = $derived(found.filter((p) => !elsewhere.includes(p)))
  let error = $state('')
  /** The one being downloaded. */
  let getting = $state('')

  async function load() {
    error = ''
    if (kept && Date.now() - kept.at < KEEP_MS) return
    try {
      kept = { list: await listStore(), at: Date.now() }
      list = kept.list
    } catch (e) {
      error = String(e)
    }
  }
  onMount(load)

  function stateOf(p: Listed): 'new' | 'old' | 'here' {
    const mine = plugins.list.find((x) => x.id === p.id && x.origin === STORE)
    if (!mine?.manifest) return 'new'
    return compareVersions(mine.manifest.version, p.version) < 0 ? 'old' : 'here'
  }

  /** It is for a newer version of the app than this one. */
  const needsNewer = (p: Listed) => !!p.minAppVersion && compareVersions(__APP_VERSION__, p.minAppVersion) < 0

  /** The plugin the app is being updated for. */
  let updatingFor = $state('')
  /** Why the app could not be updated for it. */
  let noUpdate = $state('')
  let offersUpdate = $state(false)

  async function updateApp(p: Listed) {
    if (isWeb) return location.reload()
    updatingFor = p.id
    noUpdate = ''
    offersUpdate = !!(await checkForUpdates())
    if (!offersUpdate) noUpdate = updater.error || t('upd.latest')
  }
  async function install() {
    await installUpdate()
    if (updater.error) [offersUpdate, noUpdate] = [false, updater.error]
  }

  async function pick(p: Listed) {
    getting = p.id
    await onPick(p).finally(() => (getting = ''))
  }
</script>

{#snippet rows(listed: Listed[])}
  <ul>
    {#each listed as p (p.id)}
      {@const state = stateOf(p)}
      <li>
        {#snippet sub()}{p.version}{#if p.author}{' · '}<Developer author={p.author} url={p.authorUrl} store />{/if}{/snippet}
        <PluginHead banner={p.banner} name={p.name} readme={p.readme} off={state === 'new' && needsNewer(p)} tags={p.tags} {onTag} {sub}>
          {#if state !== 'here' && needsNewer(p)}
            {#if !fromStore}<button class="get" disabled={updater.checking || updater.installing} aria-busy={updater.checking && updatingFor === p.id} onclick={() => updateApp(p)}><span>{t(isWeb ? 'plug.reload' : 'plug.updateApp')}</span>{#if updater.checking && updatingFor === p.id}<Dots small />{/if}</button>{/if}
          {:else if state === 'here'}<span class="here">{t('plug.installed')}</span>
          {:else}<button class="get" disabled={!!getting} aria-busy={getting === p.id} aria-label={`${t(state === 'old' ? 'plug.update' : 'plug.install')}: ${p.name}`} onclick={() => pick(p)}><span>{t(state === 'old' ? 'plug.update' : 'plug.install')}</span>{#if getting === p.id}<Dots small />{/if}</button>{/if}
        </PluginHead>
        {#if state !== 'here' && needsNewer(p)}
          <p class="needs">
            <Icon name="info" size={15} />
            <span>
              {t(state === 'old' ? 'plug.updateNeedsApp' : 'plug.needsApp', { version: p.minAppVersion! })}
              {#if fromStore}{t('upd.fromStore', { store: t(store === 'microsoft' ? 'upd.storeMicrosoft' : store === 'appstore' ? 'upd.storeApple' : 'upd.storePlay') })}{/if}
              {#if noUpdate && updatingFor === p.id}<span role="status">{noUpdate}</span>{/if}
            </span>
          </p>
        {/if}
      </li>
    {/each}
  </ul>
{/snippet}

{#if elsewhere.length}
  <section>
    <h3>{t('plug.elsewhere')}</h3>
    <p class="note">{t('plug.elsewhereNote')}</p>
    {@render rows(elsewhere)}
  </section>
{/if}

<section>
  <h3>{t('plug.store')}</h3>
  <p class="note">
    {t('plug.storeNote')}
    <button class="link" onclick={() => openLink(`https://github.com/${STORE}`)}>GitHub<Icon name="external" size={13} /></button>
  </p>
  {#if list}
    {#if rest.length || !(query.trim() || tag)}{@render rows(rest)}{:else}<p class="note" role="status">{t('search.nothing')}</p>{/if}
  {:else if !error}
    <Dots />
  {/if}
  {#if error}<p class="error" role="alert">{error}. <button class="link" onclick={load}>{t('cat.tryAgain')}</button></p>{/if}
</section>

{#if offersUpdate && updater.available}
  <WhatsNewDialog
    title={t('upd.isAvailable', { version: `v${updater.available.version}` })}
    releases={updateNotes(updater.available)}
    onClose={() => (offersUpdate = false)}
    action={{ label: installLabel(), run: install, disabled: updater.installing }}
  />
{/if}

<style>
  .note { margin: 0 0 0.8rem; color: var(--muted); font-size: 0.82rem; line-height: 1.5; }
  .link { display: inline-flex; align-items: center; gap: 0.25rem; min-height: 0; padding: 0; border: none; background: none; color: var(--accent); font-size: inherit; }
  .link:hover { text-decoration: underline; }
  ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.7rem; }
  li { padding: 0.75rem 0.85rem; border-radius: 12px; background: color-mix(in srgb, var(--fg) 4.5%, transparent); }
  .needs { display: flex; gap: 0.4rem; margin: 0.6rem 0 0; color: var(--muted); font-size: 0.8rem; line-height: 1.45; }
  .needs > :global(svg) { flex-shrink: 0; margin-top: 0.1rem; }
  .here { color: var(--muted); font-size: 0.8rem; }
  .get {
    flex-shrink: 0; padding: 0.4rem 0.95rem; border: none; border-radius: 999px; font-size: 0.82rem; font-weight: 550;
    color: var(--fg); background: color-mix(in srgb, var(--fg) 8%, transparent);
  }
  .get:hover:not(:disabled) { color: var(--fg); background: color-mix(in srgb, var(--fg) 13%, transparent); }
  .get:disabled { opacity: 0.55; }
  /* The dots take the place of the word, and the button keeps its width. */
  .get { display: inline-grid; place-items: center; }
  .get > :global(*) { grid-area: 1 / 1; }
  .get[aria-busy='true'] { opacity: 1; }
  .get[aria-busy='true'] > span:first-child { visibility: hidden; }
  .error { margin: 0.6rem 0 0; color: var(--danger); font-size: 0.84rem; line-height: 1.45; overflow-wrap: anywhere; }
</style>
