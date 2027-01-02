<script lang="ts">
  import { onMount } from 'svelte'
  import CardStudio from '../ui/CardStudio.svelte'
  import { animDuration } from '../ui/motion'
  import { QUOTE_RATIOS, QUOTE_THEMES, loadQuoteOptions, readyCardFonts, saveQuoteOptions, type QuoteCardOptions } from '../ui/quoteCard'
  import { canRecord, makeBackdrop, play, record, renderStatsCard, type StatsCard } from './statsCard'

  // A card of numbers as a picture or a video: the app's statistics, or what a plugin counts.
  let {
    title,
    name,
    card,
    kinds = [],
    kind = '',
    onKind = () => {},
    onClose,
  }: {
    title: string
    /** Of the file, without its extension. */
    name: string
    card: StatsCard
    /** The cards to choose from. */
    kinds?: { id: string; label: string }[]
    kind?: string
    onKind?: (id: string) => void
    onClose: () => void
  } = $props()

  const PREFS = 'readahead:statsCard'
  const themes = QUOTE_THEMES.filter((x) => x.id !== 'cover')
  let opts = $state<QuoteCardOptions>(loadQuoteOptions(PREFS, { theme: 'midnight', ratio: 'portrait' }))
  let canvas = $state<HTMLCanvasElement>()
  let fontsReady = $state(false)

  const theme = $derived(QUOTE_THEMES.find((x) => x.id === opts.theme) ?? QUOTE_THEMES[0]!)
  const ratio = $derived(QUOTE_RATIOS.find((x) => x.id === opts.ratio) ?? QUOTE_RATIOS[0]!)
  const backdrop = $derived(makeBackdrop(theme, ratio.width, ratio.height))

  let at = $state(animDuration(1) ? 0 : 1)
  let stop = () => {}
  function replay() {
    stop()
    stop = play((n) => (at = n))
  }
  const whole = () => (stop(), (at = 1), draw(1))
  const draw = (n: number) => canvas && renderStatsCard(canvas, backdrop, card, theme, n)
  $effect(() => {
    void fontsReady
    draw(at)
  })

  onMount(() => {
    readyCardFonts().then(() => {
      fontsReady = true
      if (animDuration(1)) replay()
    })
    return () => stop()
  })

  async function film() {
    stop()
    try {
      return await record(canvas!, (n) => void draw(n))
    } finally {
      whole()
    }
  }
</script>

<CardStudio
  {title}
  {name}
  {themes}
  {opts}
  onOpts={(o) => ((opts = o), saveQuoteOptions(o, PREFS))}
  bind:canvas
  ready={whole}
  record={canRecord() ? film : undefined}
  onReplay={replay}
  {kinds}
  {kind}
  onKind={(id) => {
    onKind(id)
    if (animDuration(1)) replay()
  }}
  {onClose}
/>
