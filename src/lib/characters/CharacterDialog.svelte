<script lang="ts">
  import { onMount, untrack } from 'svelte'
  import { cubicOut } from 'svelte/easing'
  import { fade } from 'svelte/transition'
  import Icon from '../ui/Icon.svelte'
  import { settings } from '../settings/settings.svelte'
  import { isMobile } from '../platform/platform'
  import { hueOf, initials, quotesOf, withoutQuote, type Character } from './characters'

  // Adding a character, or changing one: their name, who they are, the other names they go by (as chips), and the
  // quotes kept for them. A phone shows it over the whole screen, as its own apps do; a computer, as a card.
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
  let about = $state(start.about)
  let others = $state(start.aliases.split('\n').map((a) => a.trim()).filter(Boolean))
  let typed = $state('')
  let kept = $state(start)
  let first: HTMLInputElement
  let second: HTMLTextAreaElement

  const badge = $derived(initials(name))
  const hue = $derived(hueOf(name))

  // A name already in from the selection: straight on to who they are, at the end of what is written (where an added
  // passage is).
  onMount(() => {
    if (!start.name) return first.focus()
    second.focus()
    second.setSelectionRange(about.length, about.length)
    second.scrollTop = second.scrollHeight
  })

  /** The field typed in stays in sight when the keyboard comes up: the fields scroll, and nothing else (scrollIntoView
   *  would move the whole dialog too, its bar off the top of the screen). */
  let body: HTMLDivElement
  const keepInView = (e: FocusEvent) =>
    setTimeout(() => {
      const field = (e.target as HTMLElement).getBoundingClientRect()
      const area = body.getBoundingClientRect()
      const top = body.scrollTop + field.top - area.top - Math.max(0, area.height - field.height) / 2
      body.scrollTo({ top, behavior: settings.animations ? 'smooth' : 'auto' })
    }, 300)

  /** The name typed in the chips' field becomes a chip (Enter, a comma, or leaving the field). */
  function addOther() {
    const n = typed.replace(/,/g, ' ').trim()
    typed = ''
    if (n && n !== name.trim() && !others.some((o) => o.toLowerCase() === n.toLowerCase())) others = [...others, n]
  }

  function save() {
    if (!name.trim()) return first.focus()
    addOther()
    onSave({ ...kept, name: name.trim(), aliases: others.join('\n'), about: about.trim() })
  }

  function keydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      onCancel()
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      save()
    }
  }

  function chipKey(e: KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      addOther()
    } else if (e.key === 'Backspace' && !typed && others.length) others = others.slice(0, -1)
  }

  const time = (ms: number) => (settings.animations ? ms : 0)
  // A phone's: up from the bottom; a computer's card: grows a little into place.
  const enter = (_node: Element) => ({
    duration: time(isMobile ? 280 : 200),
    easing: cubicOut,
    css: (t: number, u: number) => (isMobile ? `translate: 0 ${u * 40}px; opacity: ${t}` : `scale: ${0.96 + 0.04 * t}; opacity: ${t}`),
  })
</script>

<svelte:window onkeydown={keydown} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="backdrop" onclick={onCancel} transition:fade={{ duration: time(180) }}></div>
<div class="dialog" role="dialog" aria-modal="true" aria-label={isNew ? 'New character' : 'Edit character'} transition:enter>
  <header>
    <button type="button" class="icon" aria-label="Close" title="Close (Esc)" onclick={onCancel}><Icon name="close" size={20} /></button>
    <h2>{isNew ? 'New character' : 'Edit character'}</h2>
    <button type="button" class="save" title="Save (Ctrl+Enter)" onclick={save}>Save</button>
  </header>

  <div class="body" bind:this={body} onfocusin={keepInView}>
    <div class="who" style="--h: {hue}">
      <span class="badge" class:blank={!badge}>{#if badge}{badge}{:else}<Icon name="person" size={28} />{/if}</span>
      <input
        bind:this={first}
        class="name"
        type="text"
        bind:value={name}
        maxlength="200"
        placeholder="Name"
        aria-label="Name"
        enterkeyhint="next"
        onkeydown={(e) => e.key === 'Enter' && !e.ctrlKey && (e.preventDefault(), second.focus())}
      />
      {#if quote && quote !== name}<p class="from">from “{quote}”</p>{/if}
    </div>

    <label class="field">
      <span class="label">Who they are</span>
      <textarea bind:this={second} bind:value={about} rows="5" maxlength="5000" placeholder="Stiva's sister, married to Karenin…"></textarea>
    </label>

    <div class="field">
      <label class="label" for="also-called">Also called</label>
      <div class="chips">
        {#each others as o, i (o)}
          <span class="chip">
            {o}
            <button type="button" aria-label="Remove {o}" onclick={() => (others = others.filter((_, j) => j !== i))}><Icon name="close" size={13} /></button>
          </span>
        {/each}
        <input
          id="also-called"
          type="text"
          bind:value={typed}
          maxlength="200"
          placeholder={others.length ? 'Another name' : 'Anna Arkadyevna, Anya…'}
          enterkeyhint="done"
          onkeydown={chipKey}
          onblur={addOther}
        />
      </div>
    </div>

    {#if quotesOf(kept).length}
      <div class="field">
        <span class="label">Quotes</span>
        <ul class="quotes">
          {#each quotesOf(kept) as q (q.cfi)}
            <li>
              <span class="q">{q.text}</span>
              <button type="button" aria-label="Remove quote" title="Remove quote" onclick={() => (kept = withoutQuote(kept, q.cfi))}>
                <Icon name="close" size={14} />
              </button>
            </li>
          {/each}
        </ul>
      </div>
    {/if}

    {#if onDelete}
      <button type="button" class="delete" onclick={onDelete}><Icon name="trash" size={17} /> Delete character</button>
    {/if}
  </div>
</div>

<style>
  .backdrop { position: fixed; inset: 0; z-index: 100; background: rgb(0 0 0 / 0.45); }
  .dialog {
    --fill: color-mix(in srgb, var(--fg) 6%, transparent);
    position: fixed; z-index: 101; left: 50%; top: 50%; translate: -50% -50%; width: min(440px, calc(100% - 2rem));
    max-height: calc(100% - 3rem); display: flex; flex-direction: column; overflow: clip;
    border-radius: 22px; color: var(--fg); background: color-mix(in srgb, var(--fg) 4%, var(--bg));
    box-shadow: 0 24px 70px rgb(0 0 0 / 0.4);
  }

  header { display: flex; align-items: center; gap: 0.25rem; flex-shrink: 0; padding: 0.5rem 0.6rem; }
  h2 { flex: 1; margin: 0; font-size: 1.05rem; font-weight: 600; }
  .icon { display: grid; place-items: center; width: 40px; height: 40px; padding: 0; border: none; border-radius: 50%; color: var(--fg); background: none; }
  .icon:hover { background: var(--fill); }
  .save {
    padding: 0.5rem 1.1rem; border: none; border-radius: 999px; font-weight: 600; font-size: 0.92rem;
    color: color-mix(in srgb, var(--accent) 85%, var(--fg)); background: color-mix(in srgb, var(--accent) 14%, transparent);
  }
  .save:hover { color: var(--accent); background: color-mix(in srgb, var(--accent) 22%, transparent); }

  .body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 0.4rem 1.2rem 1.3rem; display: flex; flex-direction: column; gap: 1.1rem; }

  /* Their badge, in a colour of their own, and the name under it, large. */
  .who { display: flex; flex-direction: column; align-items: center; gap: 0.6rem; }
  .badge {
    display: grid; place-items: center; width: 76px; height: 76px; border-radius: 50%; font-size: 1.7rem; font-weight: 600; letter-spacing: 0.02em;
    color: color-mix(in srgb, hsl(var(--h) 65% 55%) 80%, var(--fg)); background: color-mix(in srgb, hsl(var(--h) 60% 50%) 20%, transparent);
    transition: background 300ms ease, color 300ms ease;
  }
  .badge.blank { color: var(--muted); background: var(--fill); }
  .name {
    width: 100%; box-sizing: border-box; padding: 0.35rem 0.5rem; border: none; border-bottom: 2px solid transparent; border-radius: 0;
    font: inherit; font-size: 1.4rem; font-weight: 600; text-align: center; color: var(--fg); background: none; outline: none;
    transition: border-color 200ms ease;
  }
  .name:focus { border-bottom-color: var(--accent); }
  .name::placeholder { color: color-mix(in srgb, var(--muted) 70%, transparent); }
  .from {
    margin: -0.3rem 0 0; max-width: 100%; color: var(--muted); font-size: 0.8rem; font-style: italic; text-align: center;
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }

  /* Filled fields: no box drawn around them, a line in the accent under the one typed in. */
  .field { display: flex; flex-direction: column; gap: 0.4rem; }
  .label { padding-left: 0.2rem; font-size: 0.78rem; font-weight: 600; letter-spacing: 0.02em; color: var(--muted); }
  textarea, .chips {
    width: 100%; box-sizing: border-box; border: none; border-radius: 14px; background: var(--fill);
    box-shadow: inset 0 -2px 0 transparent; transition: box-shadow 200ms ease, background 200ms ease;
  }
  textarea {
    display: block; min-height: 7.5em; resize: none; padding: 0.75rem 0.9rem; font: inherit; font-size: 0.98rem; line-height: 1.55;
    color: var(--fg); outline: none;
  }
  textarea:focus, .chips:focus-within { box-shadow: inset 0 -2px 0 var(--accent); background: color-mix(in srgb, var(--fg) 8%, transparent); }

  .chips { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; padding: 0.5rem 0.6rem; min-height: 48px; }
  .chip {
    display: inline-flex; align-items: center; gap: 0.15rem; padding: 0.3rem 0.25rem 0.3rem 0.7rem; border-radius: 999px;
    font-size: 0.88rem; background: color-mix(in srgb, var(--fg) 9%, var(--bg));
    border: 1px solid color-mix(in srgb, var(--muted) 25%, transparent); animation: pop 180ms ease-out;
  }
  @keyframes pop { from { scale: 0.85; opacity: 0; } }
  .chip button { display: grid; place-items: center; width: 22px; height: 22px; min-height: 0; padding: 0; border: none; border-radius: 50%; color: var(--muted); background: none; }
  .chip button:hover { color: var(--fg); background: var(--fill); }
  .chips input { flex: 1; min-width: 8rem; padding: 0.3rem 0.2rem; border: none; font: inherit; font-size: 0.95rem; color: var(--fg); background: none; outline: none; }

  .quotes { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.4rem; }
  .quotes li {
    display: flex; align-items: flex-start; gap: 0.4rem; padding: 0.55rem 0.35rem 0.55rem 0.8rem; border-radius: 14px;
    background: var(--fill); border-left: 3px solid color-mix(in srgb, var(--accent) 70%, transparent);
  }
  .q {
    flex: 1; min-width: 0; font-size: 0.88rem; font-style: italic; line-height: 1.45; overflow-wrap: anywhere;
    display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
  }
  .quotes button { display: grid; place-items: center; flex-shrink: 0; width: 28px; height: 28px; min-height: 0; padding: 0; border: none; border-radius: 50%; color: var(--muted); background: none; }

  .delete {
    display: flex; align-items: center; justify-content: center; gap: 0.5rem; margin-top: 0.3rem; padding: 0.75rem; border: none;
    border-radius: 14px; font-size: 0.92rem; color: #e5484d; background: color-mix(in srgb, #e5484d 9%, transparent);
  }
  .delete:hover { color: #e5484d; background: color-mix(in srgb, #e5484d 15%, transparent); }

  /* A phone: the whole screen, under the status bar, its bar on top as in its own apps. */
  :global(html.mobile) .dialog {
    inset: 0; left: 0; top: 0; translate: none; width: auto; max-height: none; border-radius: 0; box-shadow: none;
    padding-top: env(safe-area-inset-top); padding-bottom: env(safe-area-inset-bottom); background: var(--bg);
  }
  :global(html.mobile) header { padding: 0.4rem 0.5rem; min-height: 56px; }
  :global(html.mobile) h2 { font-size: 1.15rem; }
  :global(html.mobile) .icon { width: 44px; height: 44px; }
  :global(html.mobile) .save { min-height: 40px; padding: 0 1.3rem; font-size: 1rem; }
  :global(html.mobile) .body { padding: 0.8rem 1.1rem 2rem; gap: 1.3rem; }
  :global(html.mobile) .badge { width: 88px; height: 88px; font-size: 2rem; }
  :global(html.mobile) .name { font-size: 1.6rem; }
  :global(html.mobile) textarea { font-size: 1.05rem; }
  :global(html.mobile) .chips input, :global(html.mobile) .chip { font-size: 1rem; }
  :global(html.mobile) .chip button { width: 28px; height: 28px; }
  :global(html.mobile) .quotes button { width: 36px; height: 36px; }
  :global(html.mobile) .delete { min-height: 50px; font-size: 1rem; }
</style>
