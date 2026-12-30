import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { applyTheme, defaultDesign, hasTheme, migrate, readDesign } from '../site/scripts/customizer/design.js'
import { createStore } from '../site/scripts/customizer/store.js'

test('migrations run in order from the version of the design', () => {
  const steps = [design => ({ ...design, trail: 'a' }), design => ({ ...design, trail: `${design.trail ?? ''}b` })]
  assert.deepEqual(migrate({ version: 1 }, steps), { version: 3, trail: 'ab' })
  assert.deepEqual(migrate({ version: 2 }, steps), { version: 3, trail: 'b' })
  assert.throws(() => migrate({ version: 4 }, steps))
})

test('invalid parts of a stored design fall back to the default', () => {
  const stored = defaultDesign()
  stored.screen.width = '1920'
  stored.settings.fontSettings.fontSize = 'huge'
  stored.settings.chatBoxSettings.chatBoxWidth = 700
  const design = readDesign(stored)
  assert.deepEqual(design.screen, { width: 1920, height: 1080 })
  assert.equal(design.settings.fontSettings.fontSize, 16)
  assert.equal(design.settings.chatBoxSettings.chatBoxWidth, 700)
})

test('every preset contains only valid values', async () => {
  const presets = JSON.parse(await readFile(new URL('../site/presets.json', import.meta.url), 'utf8'))
  for (const { name, design } of presets) assert.deepEqual(readDesign(design).settings, design.settings, name)
})

test('every theme has valid values, applies fully and differs from the others', async () => {
  const themes = JSON.parse(await readFile(new URL('../site/themes.json', import.meta.url), 'utf8'))
  for (const { name, settings } of themes) {
    const design = { ...defaultDesign(), settings: applyTheme(defaultDesign().settings, settings) }
    assert.deepEqual(readDesign(design), design, name)
    assert.deepEqual(themes.filter(other => hasTheme(design.settings, other.settings)).map(other => other.name), [name])
  }
})

test('live steps of one edit are one undo step', () => {
  const store = createStore(0, () => {})
  store.change(1)
  store.change(2)
  store.commit()
  store.replace(3)
  store.undo()
  assert.equal(store.value, 2)
  store.undo()
  assert.equal(store.value, 0)
  store.redo()
  store.redo()
  assert.equal(store.value, 3)
})
