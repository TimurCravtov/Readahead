<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import Modal from '../ui/Modal.svelte'
  import Icon from '../ui/Icon.svelte'
  import { quotesOf, withoutQuote, type Character } from './characters'

  // Adding a character, or changing one: their name, the other names they go by, and who they are.
  let {
    character,
    isNew,
    quote = '',
    onSave,
    onDelete,
    onCancel,
  }: {
    character: Character
    isNew: boolean
    /** The words they were added from, shown for context. */
    quote?: string
    onSave: (c: Character) => void
    onDelete?: () => void
    onCancel: () => void
  } = $props()

  const start = untrack(() => character)
  let name = $state(start.name)
  let aliases = $state(start.aliases)
  let about = $state(start.about)
  let kept = $state(start)
  let first: HTMLInputElement
  let second: HTMLTextAreaElement

  // A name already in from the selection: straight on to who they are.
  // At the end of what is written, where an added passage is.
  onMount(() => {
    if (!start.name) return first.focus()
    second.focus()
    second.setSelectionRange(about.length, about.length)
    second.scrollTop = second.scrollHeight
  })

  /** The field typed in stays in sight when the keyboard comes up. */
  const keepInView = (e: FocusEvent) =>
    setTimeout(() => (e.target as HTMLElement).scrollIntoView({ block: 'center', behavior: 'smooth' }), 300)

  function save() {
    if (!name.trim()) return first.focus()
    onSave({ ...kept, name: name.trim(), aliases: aliases.trim(), about: about.trim() })
  }

  function keydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      save()
    }
  }
</script>

<Modal title={isNew ? 'New character' : 'Edit character'} onConfirm={save} {onCancel}>
  {#if quote && quote !== name}<p class="quote">{quote}</p>{/if}
  <!-- svelte-ignore a11y_no_static_element_interactions (Ctrl+Enter saves from any field) -->
  <div class="fields" onkeydown={keydown} onfocusin={keepInView}>
    <label>
      <span>Name</span>
      <input bind:this={first} type="text" bind:value={name} maxlength="200" placeholder="Anna Karenina" />
    </label>
    <label>
      <span>Who they are</span>
      <textarea class="about" bind:this={second} bind:value={about} rows="6" maxlength="5000" placeholder="Stiva's sister, married to Karenin…"></textarea>
    </label>
    <label>
      <span>Also called <small>one name a line</small></span>
      <textarea bind:value={aliases} rows="2" maxlength="1000" placeholder="Anna Arkadyevna"></textarea>
    </label>
    {#if quotesOf(kept).length}
      <div class="quotes">
        <span>Quotes</span>
        <ul>
          {#each quotesOf(kept) as q (q.cfi)}
            <li>
              <span class="q">“{q.text}”</span>
              <button type="button" aria-label="Remove quote" title="Remove quote" onclick={() => (kept = withoutQuote(kept, q.cfi))}>
                <Icon name="close" size={14} />
              </button>
            </li>
          {/each}
        </ul>
      </div>
    {/if}
  </div>
  {#if onDelete}<button type="button" class="delete" onclick={onDelete}>Delete character</button>{/if}
</Modal>

<style>
  .quote {
    margin: 0 0 0.7rem; padding-left: 0.6rem; border-left: 3px solid var(--accent); color: var(--muted); font-size: 0.82rem; line-height: 1.4;
    display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .fields { display: flex; flex-direction: column; gap: 0.7rem; }
  label { display: flex; flex-direction: column; gap: 0.3rem; font-size: 0.85rem; font-weight: 600; color: var(--fg); }
  small { font-weight: 400; color: var(--muted); }
  small { margin-left: 0.3rem; }
  textarea {
    display: block; width: 100%; box-sizing: border-box; resize: vertical; padding: 0.55rem 0.7rem; border-radius: 9px; font: inherit;
    font-size: 0.9rem; line-height: 1.45; color: var(--fg); background: var(--bg); outline: none;
    border: 1px solid color-mix(in srgb, var(--muted) 40%, transparent);
  }
  textarea:focus { border-color: var(--accent); }
  .about { min-height: 8em; font-size: 0.95rem; line-height: 1.5; }
  .quotes > span { font-size: 0.85rem; font-weight: 600; }
  .quotes ul { list-style: none; margin: 0.3rem 0 0; padding: 0; display: flex; flex-direction: column; gap: 0.3rem; }
  .quotes li {
    display: flex; align-items: flex-start; gap: 0.4rem; padding: 0.4rem 0.3rem 0.4rem 0.6rem; border-radius: 8px;
    background: color-mix(in srgb, var(--accent) 9%, transparent);
  }
  .q {
    flex: 1; min-width: 0; font-size: 0.85rem; font-style: italic; line-height: 1.4; overflow-wrap: anywhere;
    display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
  }
  .quotes button { display: grid; place-items: center; flex-shrink: 0; width: 28px; height: 28px; padding: 0; border: none; border-radius: 50%; }
  :global(html.mobile) .quotes button { width: 36px; height: 36px; min-height: 0; }
  .delete { margin-top: 0.9rem; padding: 0; border: none; background: none; color: #e5484d; font-size: 0.85rem; }
  :global(html.mobile) textarea { font-size: 1rem; }
  :global(html.mobile) .about { font-size: 1.05rem; }
  :global(html.mobile) label { font-size: 0.9rem; }
  :global(html.mobile) .delete { min-height: 0; font-size: 0.95rem; }
</style>
