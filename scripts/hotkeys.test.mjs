// npm test: the keys of plugins' commands (src/lib/plugins/hotkeys.ts).

import assert from 'node:assert/strict'
import test from 'node:test'
import { hotkey, pressed, problemOf } from '../src/lib/plugins/hotkeys.ts'

test('keys are brought into one form', () => {
  assert.equal(hotkey('Alt + Ctrl+A'), 'ctrl+alt+a')
  for (const wrong of ['A', 'Shift+A', 'Ctrl', 'Ctrl+Hyper+A', 'Ctrl+F']) assert.throws(() => hotkey(wrong), wrong)
})

test('a key press has the same form, on any keyboard', () => {
  assert.equal(pressed({ key: 'a', code: 'KeyA', ctrlKey: true, altKey: true }), 'ctrl+alt+a')
  assert.equal(pressed({ key: 'ф', code: 'KeyA', ctrlKey: true, altKey: true }), 'ctrl+alt+a')
  assert.equal(pressed({ key: 'a', code: 'KeyQ', ctrlKey: true }), 'ctrl+a')
  assert.equal(pressed({ key: 'a', code: 'KeyA', shiftKey: true }), '')
})

test('the reader is told what is wrong with keys', () => {
  assert.equal(problemOf('ctrl+alt+a'), null)
  assert.equal(problemOf('shift+a'), 'form')
  assert.equal(problemOf('ctrl+escape'), 'form')
  for (const own of ['ctrl+f', 'ctrl+w', 'alt+arrowleft']) assert.equal(problemOf(own), 'taken')
})
