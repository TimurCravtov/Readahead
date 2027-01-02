// npm test: the themes a plugin can give the app (src/lib/plugins/themes.ts).

import assert from 'node:assert/strict'
import test from 'node:test'
import { themeOf } from '../src/lib/plugins/themes.ts'

const light = { bg: '#FFFFFF', fg: '#000000', muted: '#555555', accent: '#316AC5' }
const clean = (css) => `clean ${css}`

test('a theme has colours for a light app, a dark one, or both, and its CSS is cleaned', () => {
  assert.deepEqual(themeOf({ light, css: 'a {}' }, clean), { light: { ...light, bg: '#ffffff', accent: '#316ac5' }, dark: null, css: 'clean a {}' })
  assert.equal(themeOf({ dark: light }, clean).light, null)
})

test('nothing takes the theme back', () => {
  for (const none of [null, undefined, {}, { css: null }]) assert.equal(themeOf(none, clean), null)
})

test('colours that are not #rrggbb, or missing, are refused', () => {
  for (const bg of ['white', '#fff', 'light-dark(#fff, #000)', '#ffffff; x', undefined, 7]) assert.throws(() => themeOf({ light: { ...light, bg } }, clean), /bg of light/)
  for (const bad of ['blue', [light], 7]) assert.throws(() => themeOf(bad, clean), TypeError)
  assert.throws(() => themeOf({ dark: 'black' }, clean), /dark must be an object/)
})
