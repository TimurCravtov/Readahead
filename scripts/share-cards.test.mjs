// npm test: the pictures a plugin can have made of its numbers (src/lib/plugins/shareCards.ts).

import assert from 'node:assert/strict'
import test from 'node:test'
import { cardsOf } from '../src/lib/plugins/shareCards.ts'

const card = (more = {}) => ({ id: 'day', title: 'Daily goal', main: { value: 18, label: 'of 20 minutes' }, chart: { kind: 'goal', done: 3, of: 24 }, ...more })
const calendar = (more = {}) => card({ chart: { kind: 'calendar', from: '2026-12-01', to: '2026-12-31', levels: { '2026-12-05': 4 }, ...more } })

test('a card is taken with what it lacks filled in', () => {
  const { cards, show } = cardsOf({ cards: [card(), { ...calendar(), id: 'b' }], show: 'b' })
  assert.equal(show, 'b')
  assert.deepEqual([cards[0].name, cards[0].about, cards[0].facts], ['Daily goal', '', []])
  assert.equal(cardsOf({ cards: [card()], show: 'nothing' }).show, 'day')
})

test('days outside the calendar are left out', () => {
  assert.deepEqual(cardsOf({ cards: [calendar({ levels: { '2026-12-05': 4, '2025-01-01': 2 } })] }).cards[0].chart.levels, { '2026-12-05': 4 })
})

test('what cannot be drawn is refused', () => {
  for (const wrong of [
    [], [card(), card()], [card({ title: ' ' })], [card({ main: { value: 1.5, label: 'x' } })], [card({ facts: [1, 2, 3, 4] })],
    [card({ chart: { kind: 'pie' } })], [card({ chart: { kind: 'goal', done: 1, of: 0 } })], [card({ title: 'x'.repeat(81) })],
    [calendar({ from: '2020-01-01' })], [calendar({ from: '2027-01-01' })], [calendar({ to: '2026-13-01' })], [calendar({ levels: { '2026-12-05': 5 } })],
  ])
    assert.throws(() => cardsOf({ cards: wrong }), undefined, JSON.stringify(wrong))
})
