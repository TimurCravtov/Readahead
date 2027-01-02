/** A picture a plugin has made of its numbers (`api.shareCard`): what is on it. The app draws it, as its own statistics. */
export interface SharedCard {
  id: string
  /** On the button for it, when there is more than one. */
  name: string
  title: string
  about: string
  period: string
  main: { value: number; label: string }
  facts: { value: number; label: string }[]
  chart: { kind: 'calendar'; from: string; to: string; levels: Record<string, number> } | { kind: 'goal'; done: number; of: number }
}

/** The most days a calendar has: a year, from the Monday before it to the Sunday after. */
const MOST_DAYS = 380

const timeOf = (day: string) => Date.parse(`${day}T00:00:00Z`)

const words = (v: unknown, what: string, most: number, least = 1): string => {
  if (v == null && !least) return ''
  if (typeof v !== 'string') throw new TypeError(`${what} must be text`)
  const s = v.trim()
  if (s.length < least) throw new TypeError(`${what} is empty`)
  if (s.length > most) throw new RangeError(`${what} is longer than ${most} characters`)
  return s
}
const count = (v: unknown, what: string, least = 0): number => {
  if (!Number.isInteger(v) || (v as number) < least || (v as number) > 1e9) throw new TypeError(`${what} must be a whole number from ${least} to 1000000000`)
  return v as number
}
const object = (v: unknown, what: string): Record<string, unknown> => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new TypeError(`${what} must be an object`)
  return v as Record<string, unknown>
}
const day = (v: unknown, what: string): string => {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v) || Number.isNaN(timeOf(v))) throw new TypeError(`${what} must be a day, like 2027-01-31`)
  return v
}
const fact = (v: unknown, what: string) => {
  const f = object(v, what)
  return { value: count(f.value, `value of ${what}`), label: words(f.label, `label of ${what}`, 80) }
}

function chartOf(v: unknown): SharedCard['chart'] {
  const c = object(v, 'chart')
  if (c.kind === 'goal') return { kind: 'goal', done: count(c.done, 'done'), of: count(c.of, 'of', 1) }
  if (c.kind !== 'calendar') throw new TypeError("kind of chart must be 'calendar' or 'goal'")
  const [from, to] = [day(c.from, 'from'), day(c.to, 'to')]
  const days = (timeOf(to) - timeOf(from)) / 86_400_000
  if (days < 0 || days > MOST_DAYS) throw new RangeError(`A calendar has from 1 to ${MOST_DAYS} days`)
  const levels: Record<string, number> = {}
  for (const [at, level] of Object.entries(object(c.levels, 'levels'))) {
    if (![0, 1, 2, 3, 4].includes(level as number)) throw new TypeError('A level must be 0, 1, 2, 3 or 4')
    if (day(at, 'A key of levels') >= from && at <= to) levels[at] = level as number
  }
  return { kind: 'calendar', from, to, levels }
}

/** What a plugin gave, looked through: { cards, show }. */
export function cardsOf(given: unknown): { cards: SharedCard[]; show: string } {
  const { cards, show } = object(given, 'What is shared')
  if (!Array.isArray(cards) || !cards.length || cards.length > 4) throw new TypeError('cards must be a list of 1 to 4 cards')
  const made = cards.map((v): SharedCard => {
    const c = object(v, 'A card')
    if (c.facts != null && (!Array.isArray(c.facts) || c.facts.length > 3)) throw new TypeError('facts must be a list of up to 3')
    const title = words(c.title, 'title', 80)
    return {
      id: words(c.id, 'id', 60),
      name: words(c.name ?? title, 'name', 40),
      title,
      about: words(c.about, 'about', 120, 0),
      period: words(c.period, 'period', 80, 0),
      main: fact(c.main, 'main'),
      facts: ((c.facts as unknown[] | undefined) ?? []).map((f) => fact(f, 'a fact')),
      chart: chartOf(c.chart),
    }
  })
  if (new Set(made.map((c) => c.id)).size < made.length) throw new TypeError('Two cards have the same id')
  return { cards: made, show: made.find((c) => c.id === show)?.id ?? made[0]!.id }
}
