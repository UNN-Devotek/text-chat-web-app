import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parse, serialize } from '../../site/customize/scripts/ini.js'
import { defaultSettings, SCHEMA } from '../../site/customize/scripts/schema.js'

test('a written file reads back unchanged', () => {
  const settings = defaultSettings()
  settings.chatBoxSettings['chatBoxLocation-X-Coordinate'] = -320
  settings.chatBoxSettings.chatBackgroundOpacity = 1
  settings.fontSettings.globalColor = '00FF00'
  settings.miscellaneousSettings.openChatKey = 'insert'
  const { settings: read, problems, found } = parse(serialize(settings))
  assert.deepEqual(read, settings)
  assert.deepEqual(problems, [])
  assert.equal(found, Object.values(SCHEMA).flatMap(Object.keys).length)
})

test('bridgeMode comes before the first section, where the mod expects it', () => {
  assert.match(serialize(defaultSettings()), /^bridgeMode = false\r\n\[channelVisibilitySettings\]\r\n/)
})

test('a value that the mod could reject keeps the default and is reported', () => {
  const { settings, problems } = parse([
    '\uFEFF; comment', '[chatBoxSettings]', 'chatBoxWidth = 510.5', 'chatBackgroundColor = #3g3g3g', 'chatBackground = True',
    'chatBackgroundOpacity = 2', '[miscellaneousSettings]', 'openChatKey = f10', 'constructor = 1',
    '[channelVisibilitySettings]', 'showEvent = constructor', 'showTrade = __proto__',
  ].join('\n'))
  assert.deepEqual(settings, defaultSettings())
  assert.deepEqual(problems.map(({ line }) => line), [3, 4, 5, 6, 8, 9, 11, 12])
})

test('reads short colors, a leading # and the old name color key', () => {
  const { settings } = parse('[fontSettings]\nalertColor=#abc\n[miscellaneousSettings]\nenableRandomNameColors = true')
  assert.equal(settings.fontSettings.alertColor, 'AABBCC')
  assert.equal(settings.miscellaneousSettings.enableNameColors, true)
})

test('a tiny opacity is not written in exponent form', () => {
  const { settings } = parse('[chatBoxSettings]\nchatBackgroundOpacity = 0.0000001')
  assert.match(serialize(settings), /chatBackgroundOpacity = 0\r\n/)
})

test('only the last copy of a repeated section counts', () => {
  const { settings } = parse('[emojiSettings]\nemojiScale = 9\n[emojiSettings]\nshowEmojis = false')
  assert.deepEqual(settings.emojiSettings, { emojiScale: 4, showEmojis: false })
})
