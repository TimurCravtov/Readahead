<script lang="ts" module>
  type Tab = 'theme' | 'text' | 'layout' | 'sync' | 'more'
  /** The tab used last, so the panel opens where you left it. */
  let lastTab: Tab = 'theme'
</script>

<script lang="ts">
  import {
    settings,
    updateSettings,
    THEMES,
    HIGHLIGHT_PALETTES,
    FONTS,
    LAYOUTS,
    FONT_SIZE_MIN,
    FONT_SIZE_MAX,
    ALIGNS,
    PAGE_TURNS,
    KEEP_AWAKE,
    LINE_HEIGHT,
    PARAGRAPH_SPACING,
    INDENT,
    MARGIN_MIN,
    MARGIN_MAX,
    currentPalette,
    customPalette,
    type CustomColors,
    type LayoutName,
    type ThemeName,
  } from './settings.svelte'
  import Icon, { type IconName } from './Icon.svelte'
  import SyncSection from './SyncSection.svelte'
  import UpdateSection from './UpdateSection.svelte'
  import ReminderSection from './ReminderSection.svelte'
  import { bridge as reminders } from './reminder'
  import AboutDialog from './AboutDialog.svelte'
  import { fullscreen, toggleFullscreen } from './fullscreen.svelte'
  import { isMobile } from './platform'

  /** Fixed-layout books (comics) have no text to reflow, so only the theme applies. */
  // "above": a panel over the book, above the reader's controls. "page": the library's settings, on a page of their own.
  let { fixedLayout = false, pdf = false, placement = 'above' }: { fixedLayout?: boolean; pdf?: boolean; placement?: 'above' | 'page' } = $props()

  // The settings are in tabs. Over a book they are in a panel of one fixed height, so the page behind it stays in view
  // while a setting changes.
  const TABS: { id: Tab; label: string }[] = [
    { id: 'theme', label: 'Theme' },
    { id: 'text', label: 'Text' },
    { id: 'layout', label: 'Layout' },
    { id: 'sync', label: 'Sync' },
    { id: 'more', label: 'More' },
  ]
  // Syncing is about the library, not one book, so its tab is only in the library's panel.
  const tabs = $derived(
    TABS.filter((t) => (t.id === 'sync' ? placement === 'page' : !fixedLayout || t.id === 'theme' || t.id === 'more')),
  )
  let tab = $state<Tab>(lastTab)
  let aboutOpen = $state(false)
  const active = $derived(tabs.some((t) => t.id === tab) ? tab : 'theme')
  $effect(() => {
    lastTab = tab
  })
  /** Whether a group of settings is on show: only the chosen tab's. */
  const show = (t: Tab) => active === t

  /** Where the "keep screen on" slider sits. */
  const at = $derived(Math.max(0, KEEP_AWAKE.findIndex((k) => k.id === settings.keepAwake)))
  // While the thumb is dragged it follows the finger anywhere; the choice is the nearest stop, and on release the thumb settles there.
  let dragging = $state(false)
  let thumb = $state(0)
  let settling = 0
  /** Let go: glide the thumb to the nearest stop (at once when animations are off). */
  function settle() {
    cancelAnimationFrame(settling)
    const from = thumb
    const to = Math.round(thumb)
    if (!settings.animations || from === to) return void (dragging = false)
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 220)
      thumb = from + (to - from) * (1 - (1 - t) ** 3)
      if (t < 1) settling = requestAnimationFrame(step)
      else dragging = false
    }
    settling = requestAnimationFrame(step)
  }

  const themeName = (id: string) => THEMES.find((t) => t.id === id)?.label ?? id

  /** How a theme's swatch looks: its own colors; "System" is half light, half dark; an unmade custom theme a rainbow. */
  function swatch(id: ThemeName): string {
    const t = THEMES.find((x) => x.id === id)!
    if (id === 'system') return 'background: linear-gradient(135deg, #fbfaf7 50%, #121212 50%); color: #888'
    if (id === 'custom' && !settings.customTheme) return 'background: conic-gradient(#e5484d, #f5a524, #46a758, #3e8fd5, #8e4ec6, #e5484d); color: #fff'
    const p = id === 'custom' ? customPalette(settings.customTheme) : t.palette!
    return `background: ${p.bg}; color: ${p.fg}`
  }

  function pickTheme(id: ThemeName) {
    // The first time, a custom theme starts from the colors on screen, so it is a tweak and not a blank page.
    if (id === 'custom' && !settings.customTheme) {
      const p = currentPalette()
      updateSettings({ theme: id, customTheme: { bg: p.bg, fg: p.fg, accent: p.accent } })
    } else updateSettings({ theme: id })
  }

  const COLORS: { key: keyof CustomColors; label: string }[] = [
    { key: 'bg', label: 'Page' },
    { key: 'fg', label: 'Text' },
    { key: 'accent', label: 'Accent' },
  ]

  // CSS is applied while typing, but not on every key: re-laying out the book each time would stutter.
  let cssTimer: ReturnType<typeof setTimeout> | undefined
  function typeCss(key: 'bookCss' | 'appCss', value: string) {
    clearTimeout(cssTimer)
    cssTimer = setTimeout(() => updateSettings({ [key]: value }), 500)
  }

  const layoutIcon: Record<LayoutName, IconName> = {
    scroll: 'layoutScroll',
    single: 'layoutSingle',
    double: 'layoutDouble',
  }
</script>

<!-- A slider whose null value means "Book" (leave the book's own spacing alone). -->
{#snippet slider(
  label: string,
  value: number | null,
  r: { min: number; max: number; step: number; start: number },
  fmt: (n: number) => string,
  set: (v: number | null) => void,
)}
  <div class="row">
    <div class="row-head">
      <span>{label}</span>
      <span class="val">{value === null ? 'Book' : fmt(value)}</span>
      <button class="reset" disabled={value === null} onclick={() => set(null)} aria-label="Reset {label}">Reset</button>
    </div>
    <input
      type="range"
      min={r.min}
      max={r.max}
      step={r.step}
      value={value ?? r.start}
      aria-label={label}
      oninput={(e) => set(+e.currentTarget.value)}
    />
  </div>
{/snippet}

<div class="panel" class:page={placement === 'page'} role={placement === 'page' ? 'region' : 'dialog'} aria-label="Appearance">
  <div class="tabs" role="tablist">
    {#each tabs as t}
      <button role="tab" aria-selected={active === t.id} class:active={active === t.id} onclick={() => (tab = t.id)}>{t.label}</button>
    {/each}
    <!-- The marker under the chosen tab; the tabs are all one width, so it moves by whole tabs. -->
    <i class="marker" style="width: {100 / tabs.length}%; translate: {tabs.findIndex((t) => t.id === active) * 100}% 0"></i>
  </div>
  <div class="body">
  {#snippet pdfPages()}
    <section>
      <h3>PDF</h3>
      <label class="switch">
        <span>Dark pages (invert colours)</span>
        <input
          type="checkbox"
          role="switch"
          checked={settings.pdfInvert}
          onchange={(e) => updateSettings({ pdfInvert: e.currentTarget.checked })}
        />
      </label>
    </section>
  {/snippet}
  {#if show('theme')}
  {#if placement === 'page'}<p class="note">These apply to every book you read.</p>{/if}
  {#if pdf}{@render pdfPages()}{/if}
  <section>
    <h3>Theme</h3>
    <div class="themes">
      {#each THEMES as t}
        <button
          class="theme"
          class:active={settings.theme === t.id}
          class:paired={settings.theme !== t.id && (settings.lightTheme === t.id || settings.darkTheme === t.id)}
          onclick={() => pickTheme(t.id)}
          aria-pressed={settings.theme === t.id}
        >
          <span class="swatch" style={swatch(t.id)}>Aa</span>
          <span class="name">{t.label}</span>
        </button>
      {/each}
    </div>
    <p class="note">
      The top left corner of a page switches between your last light and dark themes:
      {themeName(settings.lightTheme)} and {themeName(settings.darkTheme)}.
    </p>

    {#if settings.theme === 'custom' && settings.customTheme}
      <div class="colors">
        {#each COLORS as c}
          <label>
            <input
              type="color"
              value={settings.customTheme[c.key]}
              oninput={(e) => updateSettings({ customTheme: { ...settings.customTheme!, [c.key]: e.currentTarget.value } })}
            />
            <span>{c.label}</span>
          </label>
        {/each}
      </div>
    {/if}

    <details class="css">
      <summary>Custom CSS</summary>
      <p class="note">Your own styles. Add <code>!important</code> to override the theme.</p>
      <label>
        <span>Book pages</span>
        <textarea
          rows="5"
          spellcheck="false"
          autocapitalize="off"
          autocomplete="off"
          placeholder="p {'{'} letter-spacing: 0.02em !important; {'}'}"
          value={settings.bookCss}
          oninput={(e) => typeCss('bookCss', e.currentTarget.value)}
        ></textarea>
      </label>
      <label>
        <span>App</span>
        <textarea
          rows="5"
          spellcheck="false"
          autocapitalize="off"
          autocomplete="off"
          placeholder={'.panel { border-radius: 4px; }'}
          value={settings.appCss}
          oninput={(e) => typeCss('appCss', e.currentTarget.value)}
        ></textarea>
      </label>
    </details>
  </section>

    <section>
      <h3>Highlight colours</h3>
      <div class="palettes">
        {#each HIGHLIGHT_PALETTES as p}
          {@const chosen = p.colors.join() === settings.highlightColors.join()}
          <button class="palette" class:active={chosen} aria-pressed={chosen} onclick={() => updateSettings({ highlightColors: [...p.colors] })}>
            <span class="dots">{#each p.colors as c}<i style="background: {c}"></i>{/each}</span>
            <span>{p.name}</span>
          </button>
        {/each}
      </div>
      <p class="note">Or tap a colour to change it. Highlights you already made follow.</p>
      <div class="shades">
        {#each settings.highlightColors as c, i}
          <input
            type="color"
            aria-label="Highlight colour {i + 1}"
            value={c}
            oninput={(e) => updateSettings({ highlightColors: settings.highlightColors.map((old, j) => (j === i ? e.currentTarget.value : old)) })}
          />
        {/each}
      </div>
    </section>
  {/if}

  <!-- Under the themes on the settings page; a PDF being read has it first. -->
  {#if placement === 'page' && show('theme')}{@render pdfPages()}{/if}

  {#if !fixedLayout}
    {#if show('text')}
    <section>
      <h3>Font</h3>
      <div class="fonts">
        {#each FONTS as f}
          <button
            class="font"
            class:active={settings.font === f.id}
            style={f.stack ? `font-family: ${f.stack}` : ''}
            onclick={() => updateSettings({ font: f.id })}
            aria-pressed={settings.font === f.id}
          >
            {f.label}
            {#if settings.font === f.id}<Icon name="check" size={14} />{/if}
          </button>
        {/each}
      </div>

      <div class="size">
        <button
          aria-label="Smaller text"
          disabled={settings.fontSize <= FONT_SIZE_MIN}
          onclick={() => updateSettings({ fontSize: settings.fontSize - 1 })}
        >
          <Icon name="minus" size={16} />
        </button>
        <input
          type="range"
          min={FONT_SIZE_MIN}
          max={FONT_SIZE_MAX}
          step="1"
          value={settings.fontSize}
          aria-label="Text size"
          oninput={(e) => updateSettings({ fontSize: +e.currentTarget.value })}
        />
        <button
          aria-label="Larger text"
          disabled={settings.fontSize >= FONT_SIZE_MAX}
          onclick={() => updateSettings({ fontSize: settings.fontSize + 1 })}
        >
          <Icon name="plus" size={16} />
        </button>
        <span class="px">{settings.fontSize} px</span>
      </div>
    </section>
    <section>
      <h3>Spacing</h3>
      {@render slider('Line spacing', settings.lineHeight, LINE_HEIGHT, (n) => n.toFixed(2), (v) => updateSettings({ lineHeight: v }))}
      {@render slider('Paragraph spacing', settings.paragraphSpacing, PARAGRAPH_SPACING, (n) => `${n.toFixed(1)} em`, (v) => updateSettings({ paragraphSpacing: v }))}
      {@render slider('First-line indent', settings.indent, INDENT, (n) => `${n} em`, (v) => updateSettings({ indent: v }))}
      <div class="row">
        <div class="row-head"><span>Alignment</span></div>
        <div class="aligns">
          {#each ALIGNS as a}
            <button
              class="align"
              class:active={settings.align === a.id}
              onclick={() => updateSettings({ align: a.id })}
              aria-pressed={settings.align === a.id}
            >
              {a.label}
            </button>
          {/each}
        </div>
      </div>
    </section>
    {/if}

    {#if show('layout')}
    <section>
      <h3>Layout</h3>
      <div class="layouts">
        {#each LAYOUTS as l}
          <button
            class="layout"
            class:active={settings.layout === l.id}
            onclick={() => updateSettings({ layout: l.id })}
            aria-pressed={settings.layout === l.id}
          >
            <Icon name={layoutIcon[l.id]} size={22} />
            <span>{l.label}</span>
          </button>
        {/each}
      </div>
    </section>

    {#if isMobile}
      <section>
        <h3>Buttons</h3>
        <label class="switch">
          <span>Turn pages with the volume buttons</span>
          <input
            type="checkbox"
            role="switch"
            checked={settings.volumeKeys}
            onchange={(e) => updateSettings({ volumeKeys: e.currentTarget.checked })}
          />
        </label>
      </section>
    {/if}

    <section>
      <h3>Page turn animation</h3>
      {#if !settings.animations}<p class="note">All animations are off, under More.</p>{/if}
      <div class="aligns turns">
        {#each PAGE_TURNS as p}
          <button
            class="align"
            class:active={settings.pageTurn === p.id}
            onclick={() => updateSettings({ pageTurn: p.id })}
            aria-pressed={settings.pageTurn === p.id}
          >
            {p.label}
          </button>
        {/each}
      </div>
    </section>

    <section>
      <h3>Margins</h3>
      <div class="margins">
        <span>None</span>
        <input
          type="range"
          min={MARGIN_MIN}
          max={MARGIN_MAX}
          step="1"
          value={settings.margins}
          aria-label="Page margins"
          oninput={(e) => updateSettings({ margins: +e.currentTarget.value })}
        />
        <span>Large</span>
      </div>
    </section>
    {/if}

  {/if}

  {#if show('more')}
  {#if placement === 'page'}
    <section>
      <h3>Library</h3>
      <label class="switch">
        <span>Show Continue reading</span>
        <input
          type="checkbox"
          role="switch"
          checked={settings.showContinue}
          onchange={(e) => updateSettings({ showContinue: e.currentTarget.checked })}
        />
      </label>
    </section>
  {/if}

  {#if placement === 'page' && reminders}<ReminderSection />{/if}

  <section>
    <h3>Motion</h3>
    <label class="switch">
      <span>Animations</span>
      <input
        type="checkbox"
        role="switch"
        checked={settings.animations}
        onchange={(e) => updateSettings({ animations: e.currentTarget.checked })}
      />
    </label>
  </section>

  <section>
    <h3>Keep screen on</h3>
    <div class="row">
      <div class="row-head">
        <span>Turn the screen off after</span>
        {#key at}<span class="val change">{KEEP_AWAKE[at]!.label}</span>{/key}
      </div>
      <div class="stops">
        <div class="rail">
          {#each KEEP_AWAKE as k, i}
            <i class:on={i <= at} class:now={i === at} style="left: calc(9.5px + (100% - 19px) * {i / (KEEP_AWAKE.length - 1)})"></i>
          {/each}
        </div>
        <input
          type="range"
          min="0"
          max={KEEP_AWAKE.length - 1}
          step="any"
          value={dragging ? thumb : at}
          aria-label="Keep screen on"
          aria-valuetext={KEEP_AWAKE[at]!.label}
          oninput={(e) => {
            cancelAnimationFrame(settling)
            dragging = true
            thumb = +e.currentTarget.value
            updateSettings({ keepAwake: KEEP_AWAKE[Math.round(thumb)]!.id })
          }}
          onchange={settle}
        />
      </div>
    </div>
    <p class="note">
      While you read. {settings.keepAwake === 'system'
        ? "The screen turns off when your system's timeout says so."
        : settings.keepAwake === 'always'
          ? 'It stays on while a book is open.'
          : `It turns off after ${settings.keepAwake} minutes without a touch, key or page turn.`}
    </p>
  </section>

  <section>
    <h3>Full screen</h3>
    {#if !isMobile}
      <button class="fs" onclick={toggleFullscreen}>
        <Icon name={fullscreen.on ? 'exitFullscreen' : 'fullscreen'} size={16} />
        {fullscreen.on ? 'Exit full screen' : 'Enter full screen'}
        <kbd>F11</kbd>
      </button>
    {/if}
    <label class="switch">
      <span>Show time and battery</span>
      <input
        type="checkbox"
        role="switch"
        checked={settings.fullscreenInfo}
        onchange={(e) => updateSettings({ fullscreenInfo: e.currentTarget.checked })}
      />
    </label>
  </section>

  <UpdateSection />

  <section>
    <h3>About</h3>
    <button class="fs" onclick={() => (aboutOpen = true)}>
      <Icon name="info" size={16} />
      About Readahead
    </button>
  </section>
  {/if}

  {#if show('sync') && placement === 'page'}<SyncSection />{/if}
  </div>
</div>

{#if aboutOpen}<AboutDialog onClose={() => (aboutOpen = false)} />{/if}

<style>
  .switch { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; cursor: pointer; }
  .panel {
    position: absolute; right: 0.75rem; bottom: calc(100% + 0.5rem); width: 300px;
    max-height: calc(100vh - 140px); overflow-y: auto;
    display: flex; flex-direction: column; gap: 1rem; padding: 0.9rem;
    border-radius: 14px; background: var(--bg);
    border: 1px solid color-mix(in srgb, var(--muted) 30%, transparent);
    box-shadow: 0 14px 40px rgb(0 0 0 / 0.22);
    color: var(--fg); font-size: 0.85rem; text-align: left;
  }
  .body { display: flex; flex-direction: column; gap: 1rem; }

  .palettes { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 0.4rem; }
  .palette {
    display: flex; flex-direction: column; align-items: center; gap: 0.35rem; padding: 0.5rem 0.3rem; border-radius: 10px;
    font-size: 0.75rem; background: color-mix(in srgb, var(--fg) 5%, transparent);
  }
  .palette.active { border-color: var(--accent); color: var(--accent); }
  .palettes + .note { margin-top: 0.9rem; }
  .dots { display: flex; gap: 3px; }
  .dots i { width: 13px; height: 13px; border-radius: 50%; }
  .shades { display: flex; justify-content: space-between; gap: 0.4rem; }
  .shades input { flex: 1; min-width: 0; height: 36px; padding: 2px; border: none; border-radius: 8px; background: transparent; cursor: pointer; }

  /* A panel of one fixed height (it does not grow or shrink from tab to tab) with tabs along its top;
     only the chosen tab's settings scroll inside it. */
  .panel { overflow: hidden; padding: 0; gap: 0; height: min(58dvh, 440px); max-height: none; }
  .panel .body { flex: 1; min-height: 0; overflow-y: auto; padding: 0.8rem 0.9rem 1rem; }
  .tabs {
    position: relative; display: flex; flex-shrink: 0; /* the tabs share the width: no sideways scrolling */
    margin: 0.3rem 0.5rem 0; border-bottom: 1px solid color-mix(in srgb, var(--muted) 20%, transparent);
  }
  .tabs button {
    flex: 1 1 0; min-width: 0; padding: 0.55rem 0 0.65rem; border: none; border-radius: 10px; background: transparent;
    color: var(--muted); font-size: 0.85rem; font-weight: 600; transition: color 200ms ease;
  }
  .tabs button:hover { color: var(--fg); }
  .tabs button.active { color: var(--fg); }
  .marker {
    position: absolute; left: 0; bottom: -2px; display: flex; justify-content: center; pointer-events: none;
    transition: translate 300ms cubic-bezier(0.3, 0.9, 0.2, 1);
  }
  .marker::after { content: ''; width: 26px; height: 3px; border-radius: 3px; background: var(--accent); }
  /* A tab's settings ease in as it is chosen. */
  .body > :global(*) { animation: tab-in 200ms ease-out; }
  @keyframes tab-in { from { opacity: 0; translate: 0 6px; } }
  /* Fonts as wrapping chips and smaller swatches, so a tab shows more at once. */
  .panel .fonts { flex-direction: row; flex-wrap: wrap; gap: 0.35rem; }
  .panel .font, :global(html.mobile) .panel .font {
    padding: 0.45rem 0.8rem; border-radius: 999px; font-size: 0.95rem; background: color-mix(in srgb, var(--fg) 6%, transparent);
  }
  .panel .font.active, :global(html.mobile) .panel .font.active { background: color-mix(in srgb, var(--accent) 14%, transparent); }
  .panel .swatch, :global(html.mobile) .panel .swatch { height: 40px; font-size: 1.05rem; }
  .panel .theme, :global(html.mobile) .panel .theme { font-size: 0.78rem; }
  .fs {
    display: flex; align-items: center; gap: 0.5rem; width: 100%; margin-bottom: 0.6rem; padding: 0.5rem 0.7rem;
    border-radius: 8px; font-size: 0.85rem; color: var(--fg);
    background: color-mix(in srgb, var(--fg) 6%, transparent);
  }
  .fs:hover { background: color-mix(in srgb, var(--fg) 11%, transparent); color: var(--fg); }
  .fs kbd { margin-left: auto; font: inherit; font-size: 0.72rem; color: var(--muted); }
  .note { margin: 0; color: var(--muted); font-size: 0.78rem; }
  /* One style for every group's heading, the ones drawn by other components (updates, reminder) included. */
  .panel .body :global(section h3) {
    margin: 0 0 0.75rem; font-size: 0.85rem; font-weight: 600; letter-spacing: 0; text-transform: none; color: var(--muted);
  }
  button { border: 1px solid transparent; }

  .themes { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0.4rem; }
  .colors { display: flex; gap: 0.6rem; margin-top: 0.6rem; }
  .colors label { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 0.3rem; font-size: 0.75rem; color: var(--muted); }
  .colors input[type='color'] {
    width: 100%; height: 34px; padding: 0; border: 1px solid color-mix(in srgb, var(--muted) 40%, transparent);
    border-radius: 8px; background: transparent; cursor: pointer;
  }
  .css { margin-top: 0.7rem; }
  .css summary { cursor: pointer; font-size: 0.85rem; padding: 0.2rem 0; }
  .css .note { margin: 0.4rem 0; }
  .css label { display: flex; flex-direction: column; gap: 0.25rem; margin-top: 0.5rem; font-size: 0.75rem; color: var(--muted); }
  .css textarea {
    width: 100%; resize: vertical; padding: 0.5rem; border-radius: 8px; color: var(--fg); background: transparent;
    border: 1px solid color-mix(in srgb, var(--muted) 40%, transparent);
    font: 0.78rem/1.4 'Cascadia Mono', Consolas, Menlo, monospace;
  }
  .css textarea:focus { outline: none; border-color: var(--accent); }
  .theme { display: flex; flex-direction: column; align-items: center; gap: 0.3rem; padding: 0.35rem; border-radius: 12px; background: transparent; font-size: 0.72rem; }
  .swatch {
    display: grid; place-items: center; width: 100%; height: 38px; border-radius: 8px; font-family: Georgia, serif; font-size: 1rem;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--muted) 35%, transparent);
  }
  /* The chosen theme: a ring around its colour, clear of it, and its name in the accent. */
  .theme.active { color: var(--accent); }
  /* The other of your light and dark themes, which the page's corner switches to: a faint tint. */
  .theme.paired { background: color-mix(in srgb, var(--accent) 14%, transparent); }
  .theme.active .swatch { outline: 2px solid var(--accent); outline-offset: 2px; }
  .theme:hover { color: var(--accent); }

  .fonts { display: flex; flex-direction: column; gap: 0.1rem; margin-bottom: 0.7rem; }
  .font {
    display: flex; align-items: center; justify-content: space-between;
    padding: 0.45rem 0.6rem; border-radius: 8px; text-align: left; font-size: 0.9rem;
  }
  .font:hover { background: color-mix(in srgb, var(--fg) 8%, transparent); color: var(--fg); }
  .font.active { background: color-mix(in srgb, var(--accent) 14%, transparent); color: var(--accent); }

  .size { display: flex; align-items: center; gap: 0.5rem; }
  .size button { display: grid; place-items: center; width: 28px; height: 28px; padding: 0; border-radius: 8px; flex-shrink: 0; }
  .size button:hover:not(:disabled) { background: color-mix(in srgb, var(--fg) 8%, transparent); color: var(--fg); }
  .size button:disabled { opacity: 0.35; cursor: default; }
  .size input { flex: 1; min-width: 0; accent-color: var(--accent); }
  .px { width: 3.2em; text-align: right; color: var(--muted); font-variant-numeric: tabular-nums; }

  .margins { display: flex; align-items: center; gap: 0.6rem; color: var(--muted); font-size: 0.75rem; }
  .margins input { flex: 1; min-width: 0; accent-color: var(--accent); }

  .row { display: flex; flex-direction: column; gap: 0.25rem; margin-bottom: 0.7rem; }
  .row:last-child { margin-bottom: 0; }
  .row-head { display: flex; align-items: center; gap: 0.5rem; }
  .row-head > span:first-child { flex: 1; }
  .val { color: var(--muted); font-variant-numeric: tabular-nums; }
  .reset { padding: 0.1rem 0.4rem; border-radius: 6px; font-size: 0.72rem; color: var(--muted); }
  .reset:hover:not(:disabled) { background: color-mix(in srgb, var(--fg) 8%, transparent); color: var(--accent); }
  .reset:disabled { visibility: hidden; }
  .row input[type='range'] { width: 100%; accent-color: var(--accent); }
  /* A slider with a dot for each choice: the track is drawn here so the dots sit on it, under the thumb. */
  .stops { position: relative; }
  .stops input { position: relative; display: block; }
  .rail { position: absolute; inset: 0; pointer-events: none; }
  .rail::before {
    content: ''; position: absolute; left: 0; right: 0; top: 50%; height: 5px; margin-top: -2.5px; border-radius: 3px;
    background: color-mix(in srgb, var(--fg) 14%, transparent);
  }
  .rail i {
    position: absolute; top: 50%; width: 9px; height: 9px; margin: -4.5px 0 0 -4.5px; border-radius: 50%;
    background: color-mix(in srgb, var(--fg) 35%, var(--bg)); transition: background 200ms ease, scale 250ms cubic-bezier(0.3, 1.6, 0.4, 1);
  }
  .rail i.on { background: var(--accent); }
  .rail i.now { scale: 1.45; }
  /* The value's words slide in when the choice changes. */
  .change { animation: change 220ms ease-out; }
  @keyframes change { from { opacity: 0; translate: 0 4px; } }
  .panel .stops input[type='range']::-webkit-slider-runnable-track { background: transparent; }
  .aligns { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.3rem; }
  .aligns.turns { grid-template-columns: repeat(4, 1fr); }
  .align { padding: 0.4rem 0; border-radius: 8px; font-size: 0.8rem; background: color-mix(in srgb, var(--fg) 5%, transparent); }
  .align:hover { color: var(--accent); }
  .align.active { border-color: var(--accent); color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, transparent); }

  .layouts { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 0.4rem; }
  .layout {
    display: flex; flex-direction: column; align-items: center; gap: 0.3rem; padding: 0.55rem 0.2rem;
    border-radius: 10px; font-size: 0.75rem; background: color-mix(in srgb, var(--fg) 5%, transparent);
  }
  .layout:hover { color: var(--accent); }
  .layout.active { border-color: var(--accent); color: var(--accent); background: color-mix(in srgb, var(--accent) 10%, transparent); }

  /* Phones: a sheet across the whole width above the bar, with room for fingers. */
  :global(html.mobile) .panel {
    left: 0; right: 0; width: auto; bottom: 100%; gap: 1.3rem; padding: 1rem 1rem 1.2rem;
    max-height: 68dvh; border-radius: 18px 18px 0 0; border-width: 1px 0 0; font-size: 1.05rem;
  }
  :global(html.mobile) .panel .body :global(section h3) { font-size: 0.95rem; }
  :global(html.mobile) .note { font-size: 0.9rem; }
  :global(html.mobile) .themes { gap: 0.6rem; }
  :global(html.mobile) .theme { font-size: 0.9rem; gap: 0.4rem; }
  :global(html.mobile) .swatch { height: 56px; font-size: 1.3rem; }
  :global(html.mobile) .colors input[type='color'] { height: 48px; }
  :global(html.mobile) .css summary { padding: 0.5rem 0; font-size: 1rem; }
  :global(html.mobile) .css textarea { font-size: 0.9rem; }
  :global(html.mobile) .font { padding: 0.8rem 0.8rem; font-size: 1.05rem; }
  :global(html.mobile) .size { gap: 0.6rem; }
  :global(html.mobile) .size button { width: 52px; height: 52px; font-size: 1.1rem; }
  :global(html.mobile) .px { width: 3.6em; font-size: 1rem; }
  :global(html.mobile) .margins { font-size: 0.95rem; gap: 0.8rem; }
  :global(html.mobile) .row { margin-bottom: 1rem; gap: 0.4rem; }
  :global(html.mobile) .reset { padding: 0.45rem 0.8rem; font-size: 0.9rem; }
  :global(html.mobile) .align { padding: 0.8rem 0; font-size: 1rem; }
  :global(html.mobile) .layout { padding: 0.8rem 0.2rem; font-size: 0.95rem; }
  /* Phones: shorter than the full sheet, so the page above it can be seen. */
  :global(html.mobile) .panel { padding: 0; gap: 0; height: min(46dvh, 380px); max-height: none; font-size: 1rem; }
  :global(html.mobile) .panel .body { gap: 1.2rem; padding: 0.9rem 1rem 1.2rem; }
  :global(html.mobile) .tabs button { padding: 0.55rem 0; font-size: 0.95rem; }

  /* As a page: no box, and the page scrolls rather than something inside it. Last, to win over the rules above. */
  .panel.page, :global(html.mobile) .panel.page {
    position: static; width: auto; height: auto; max-height: none; overflow: visible;
    border: none; border-radius: 0; box-shadow: none; background: transparent;
  }
  /* As a page, every group of settings is a card. */
  .panel.page .tabs { margin: 0; }
  .panel.page .body, :global(html.mobile) .panel.page .body { gap: 0.8rem; overflow: visible; padding: 1rem 0 0; }
  .panel.page .body > .note { padding: 0 0.3rem; }
  .panel.page .body :global(section) { padding: 1.1rem; border-radius: 18px; background: color-mix(in srgb, var(--fg) 4.5%, transparent); }
  /* On a card the chips and choices need a touch more colour to stand out from it. */
  .panel.page .font:not(.active), :global(html.mobile) .panel.page .font:not(.active),
  .panel.page .align:not(.active), .panel.page .layout:not(.active), .panel.page .palette:not(.active) {
    background: color-mix(in srgb, var(--fg) 7%, transparent);
  }
  .panel.page .fs { margin: 0 0 0.6rem; padding: 0.7rem 0.85rem; border: none; border-radius: 12px; font-size: 0.95rem; background: color-mix(in srgb, var(--fg) 7%, transparent); }
  .panel.page .fs:last-child { margin-bottom: 0; }
  /* A phone has little width to spare: the cards reach closer to the edges than the rest of the page. */
  :global(html.mobile) .panel.page { margin: 0 -1.25rem; }

  /* Sliders: a thin rounded track with a round handle, the same over a book and on the page. */
  .panel input[type='range'] { appearance: none; -webkit-appearance: none; height: 28px; margin: 0; background: transparent; cursor: pointer; }
  .panel input[type='range']::-webkit-slider-runnable-track { height: 5px; border-radius: 3px; background: color-mix(in srgb, var(--fg) 14%, transparent); }
  .panel input[type='range']::-webkit-slider-thumb {
    appearance: none; -webkit-appearance: none; width: 19px; height: 19px; margin-top: -7px; border-radius: 50%;
    background: var(--accent); box-shadow: 0 1px 4px rgb(0 0 0 / 0.35);
  }
</style>
