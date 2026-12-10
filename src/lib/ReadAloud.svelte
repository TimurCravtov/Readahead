<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import { TTS } from '../../vendor/foliate-js/tts.js'
  import { textWalker } from '../../vendor/foliate-js/text-walker.js'
  import Icon from './Icon.svelte'
  import { speaker, baseLang, type Voice } from './speech'
  import { settings, updateSettings, SPEECH_RATES } from './settings.svelte'
  import { userActive } from './keepAwake'
  import type { FoliateView } from './foliate'

  // Reading the book aloud from the page that is open: a paragraph at a time, the sentence being said marked and kept
  // in view, on into the next chapter. foliate's TTS (vendor/foliate-js/tts.js) splits a chapter into paragraphs and
  // sentences; speech.ts says them.
  let { view, onClose }: { view: FoliateView; onClose: () => void } = $props()

  const voice = speaker()
  const MARK = 'readahead-aloud'
  const XML_NS = 'http://www.w3.org/XML/1998/namespace'

  let playing = $state(false)
  let voices = $state<Voice[]>([])
  let lang = $state('')
  let failed = $state('')

  interface Line { id: string; text: string; mark: string | null }
  let tts: InstanceType<typeof TTS> | null = null
  let doc: Document | null = null
  let section = -1
  let lines: Line[] = []
  let round = 0
  let marked: Window | null = null

  const bookLang = () => {
    const l = (view.book.metadata as { language?: string | string[] } | undefined)?.language
    return (Array.isArray(l) ? l[0] : l) ?? ''
  }

  /** The voices for the language being read; the chosen one is remembered for that language. */
  const forLang = $derived(voices.filter((v) => baseLang(v.lang) === baseLang(lang)))
  const chosen = $derived(settings.speechVoices[baseLang(lang)] ?? null)
  /** The voice that reads: the one picked, else the system's own for the language. */
  const inUse = $derived(
    (forLang.find((v) => v.id === chosen) ?? forLang.find((v) => v.isDefault) ?? forLang[0])?.id ?? null,
  )

  /** Mark the sentence being said, and bring it into view when the voice has gone past the page. */
  function highlight(range: Range) {
    const win = range.startContainer.ownerDocument?.defaultView as (Window & typeof globalThis) | null
    if (!win?.CSS?.highlights) return
    if (marked && marked !== win) (marked as Window & typeof globalThis).CSS.highlights.delete(MARK)
    marked = win
    const d = win.document
    if (!d.getElementById(MARK)) {
      const style = d.createElement('style')
      style.id = MARK
      style.textContent = `::highlight(${MARK}) { background-color: rgb(255 196 0 / 0.38); }`
      d.head?.append(style)
    }
    win.CSS.highlights.set(MARK, new win.Highlight(range))
    follow(range, win)
  }

  function follow(range: Range, win: Window) {
    const frame = win.frameElement as HTMLElement | null
    const box = view.getBoundingClientRect()
    const r = range.getBoundingClientRect()
    if (frame && r.height) {
      const f = frame.getBoundingClientRect()
      const sx = f.width / (frame.clientWidth || f.width)
      const sy = f.height / (frame.clientHeight || f.height)
      const top = f.top + r.top * sy
      const left = f.left + r.left * sx
      if (top >= box.top - 2 && f.top + r.bottom * sy <= box.bottom + 2 && left >= box.left - 2 && left < box.right) return
    }
    if (view.renderer.scrollToAnchor) void view.renderer.scrollToAnchor(range)
    else void view.renderer.goTo({ index: section })
  }

  function unmark() {
    ;(marked as (Window & typeof globalThis) | null)?.CSS?.highlights?.delete(MARK)
    marked = null
  }

  /** Get ready to read chapter `index`, as it is on screen now. */
  function setUp(index: number) {
    const content = view.renderer.getContents?.().find((c) => c.index === index)
    if (!content) return false
    doc = content.doc
    section = index
    tts = new TTS(doc, textWalker, highlight, 'sentence')
    return true
  }

  /** A paragraph's SSML as the sentences to say, each with the mark that shows it. */
  function parse(ssml: string): Line[] {
    const x = new DOMParser().parseFromString(ssml, 'application/xml')
    lang = x.documentElement.getAttributeNS(XML_NS, 'lang') || bookLang() || lang
    const out: Line[] = []
    let current: Line = { id: '', text: '', mark: null }
    const walk = (node: Node) => {
      for (const child of node.childNodes) {
        if (child.nodeType === Node.TEXT_NODE || child.nodeType === Node.CDATA_SECTION_NODE) current.text += child.textContent
        else if (child.nodeType === Node.ELEMENT_NODE) {
          if ((child as Element).localName === 'mark') {
            out.push(current)
            current = { id: '', text: '', mark: (child as Element).getAttribute('name') }
          } else walk(child)
        }
      }
    }
    walk(x.documentElement)
    out.push(current)
    return out
      .map((l) => ({ ...l, text: l.text.replace(/\s+/g, ' ').trim() }))
      .filter((l) => /[\p{L}\p{N}]/u.test(l.text))
      .map((l, i) => ({ ...l, id: `${round}:${i}` }))
  }

  /** Say a paragraph; none left in the chapter: on to the next one. */
  function say(ssml: string | undefined) {
    if (!playing || !voice) return
    if (!ssml) return void nextChapter()
    round++
    lines = parse(ssml)
    if (!lines.length) return say(tts?.next())
    voice.speak(lines, { rate: settings.speechRate, voice: inUse ?? chosen, lang })
  }

  async function nextChapter() {
    const sections = view.book.sections
    let i = section + 1
    while (i < sections.length && sections[i]?.linear === 'no') i++
    if (i >= sections.length) return stop()
    await view.renderer.goTo({ index: i })
    // A PDF page's text comes a moment after the page.
    for (let tries = 0; tries < 20 && !setUp(i); tries++) await new Promise((r) => setTimeout(r, 100))
    if (section !== i) return stop()
    say(tts?.start())
  }

  /** Start from the top of the page on screen. */
  function fromPage() {
    const range = view.lastLocation?.range
    const owner = range?.startContainer.ownerDocument
    const content = view.renderer.getContents?.() ?? []
    const here = content.find((c) => c.doc === owner) ?? content[0]
    if (!here || !setUp(here.index ?? 0)) return null
    try {
      if (range && range.startContainer.ownerDocument === doc) return tts!.from(range)
    } catch {
      // The page is past the chapter's last paragraph.
    }
    return tts!.start()
  }

  function play() {
    if (!voice) return
    failed = ''
    playing = true
    // The chapter was left (the contents, a link): read from where the book is now.
    const stillHere = view.renderer.getContents?.().some((c) => c.doc === doc)
    say(tts && stillHere ? tts.resume() : fromPage() ?? undefined)
  }

  function pause() {
    playing = false
    round++
    voice?.stop()
  }

  function stop() {
    pause()
    unmark()
  }

  /** The paragraph before or after; paused, it is only marked. */
  function step(by: -1 | 1) {
    if (!tts) return
    round++
    voice?.stop()
    if (playing) say(by < 0 ? tts.prev() : tts.next())
    else by < 0 ? tts.prev(true) : tts.next(true)
  }

  function setRate(rate: number) {
    updateSettings({ speechRate: rate })
    if (playing) say(tts?.resume())
  }

  function setVoice(id: string) {
    updateSettings({ speechVoices: { ...settings.speechVoices, [baseLang(lang)]: id } })
    if (playing) say(tts?.resume())
  }

  /** The next speed up, round to the slowest. */
  const nextRate = () => SPEECH_RATES[(SPEECH_RATES.indexOf(settings.speechRate) + 1) % SPEECH_RATES.length]!

  // The voice moved on: show the sentence; a paragraph said: the next one. The screen stays on while it reads.
  if (voice) {
    voice.onStart = (id) => {
      const line = lines.find((l) => l.id === id)
      if (line?.mark) tts?.setMark(line.mark)
      userActive()
    }
    voice.onDone = (id) => {
      if (playing && lines.at(-1)?.id === id) say(tts?.next())
    }
    voice.onError = (message) => {
      failed = message
      pause()
    }
  }

  onMount(() => {
    if (!voice) return
    lang = bookLang()
    voice.voices().then((v) => (voices = v))
    play()
  })
  onDestroy(stop)

  function close() {
    stop()
    onClose()
  }
</script>

<div class="aloud" role="toolbar" aria-label="Read aloud">
  {#if !voice}
    <span class="note">There are no voices to read aloud with here.</span>
  {:else}
    <button onclick={() => step(-1)} title="Previous paragraph" aria-label="Previous paragraph"><Icon name="back" size={18} /></button>
    <button class="main" onclick={() => (playing ? pause() : play())} title={playing ? 'Pause' : 'Read aloud'} aria-label={playing ? 'Pause' : 'Play'}>
      <Icon name={playing ? 'pause' : 'play'} size={18} />
    </button>
    <button onclick={() => step(1)} title="Next paragraph" aria-label="Next paragraph"><Icon name="chevron" size={18} /></button>
    <button class="rate" onclick={() => setRate(nextRate())} title="Speed">{settings.speechRate}×</button>
    {#if forLang.length > 1}
      <select onchange={(e) => setVoice((e.target as HTMLSelectElement).value)} title="Voice" aria-label="Voice">
        {#each forLang as v (v.id)}
          <option value={v.id} selected={v.id === inUse}>{v.name.replace(/^Microsoft /, '').replace(/ - .*$/, '')}</option>
        {/each}
      </select>
    {/if}
    {#if failed}<span class="note">Stopped: {failed}</span>{/if}
  {/if}
  <button onclick={close} title="Stop reading aloud" aria-label="Stop reading aloud"><Icon name="close" size={16} /></button>
</div>

<style>
  .aloud {
    margin: 0 auto; width: max-content; max-width: calc(100% - 1.5rem); box-sizing: border-box;
    display: flex; align-items: center; gap: 0.2rem; padding: 0.35rem 0.45rem;
    border-radius: 999px; background: var(--bg); color: var(--fg);
    border: 1px solid color-mix(in srgb, var(--fg) 12%, transparent);
    box-shadow: 0 8px 30px rgb(0 0 0 / 0.22), 0 2px 6px rgb(0 0 0 / 0.12);
    font-family: system-ui, sans-serif; font-size: 0.85rem;
    animation: rise 200ms cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  @keyframes rise { from { opacity: 0; translate: 0 16px; } }
  :global(html.no-motion) .aloud { animation: none; }
  button {
    display: grid; place-items: center; min-width: 36px; height: 36px; padding: 0 0.4rem; border: none; border-radius: 999px;
    background: transparent; color: inherit; font: inherit; font-variant-numeric: tabular-nums;
  }
  button:hover { background: color-mix(in srgb, var(--fg) 8%, transparent); }
  .main { background: var(--accent); color: #fff; width: 40px; height: 40px; }
  .main:hover { background: color-mix(in srgb, var(--accent) 85%, #000); }
  .rate { min-width: 48px; font-weight: 600; }
  select {
    max-width: 9rem; height: 32px; padding: 0 0.4rem; border-radius: 999px; font: inherit;
    border: 1px solid color-mix(in srgb, var(--fg) 15%, transparent); background: transparent; color: inherit;
  }
  select option { background: var(--bg); color: var(--fg); }
  .note { padding: 0 0.6rem; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
