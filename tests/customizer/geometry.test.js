import assert from 'node:assert/strict'
import { test } from 'node:test'
import { anchorPosition, clampPosition, fullRect, resizeRect, visibleArea } from '../../site/customize/scripts/geometry.js'
import { defaultSettings } from '../../site/customize/scripts/schema.js'

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.01, `${actual} is not ${expected}`)

test('the stage fills 16:9 screens and is centered on others', () => {
  assert.deepEqual(visibleArea({ width: 3840, height: 2160 }), { scale: 2, left: 0, top: 0, width: 1920, height: 1080 })
  const ultrawide = visibleArea({ width: 3440, height: 1440 })
  close(ultrawide.left, -330)
  close(ultrawide.width, 2580)
  close(visibleArea({ width: 1920, height: 1200 }).top, -60)
})

test('the chat stays inside the screen', () => {
  const area = visibleArea({ width: 1920, height: 1080 })
  const size = { width: 510, height: 174 }
  assert.deepEqual(clampPosition({ x: 9999, y: -5 }, size, area), { x: 1410, y: 0 })
  assert.deepEqual(clampPosition({ x: 50, y: 50 }, { width: 4000, height: 4000 }, area), { x: 0, y: 0 })
  assert.deepEqual(anchorPosition(0.5, 1, size, area), { x: 705, y: 906 })
})

test('resizing from the top left keeps the opposite corner', () => {
  const limits = { minWidth: 200, minHeight: 84, left: 0, top: 0, right: 1920, bottom: 1080 }
  const start = { x: 100, y: 100, width: 500, height: 200 }
  assert.deepEqual(resizeRect(start, 'nw', -50, -20, limits), { x: 50, y: 80, width: 550, height: 220 })
  assert.deepEqual(resizeRect(start, 'nw', 900, 900, limits), { x: 400, y: 216, width: 200, height: 84 })
  assert.deepEqual(resizeRect(start, 'w', -900, 0, limits), { x: 0, y: 100, width: 600, height: 200 })
})

test('the user list counts for the size only if it shows', () => {
  const settings = defaultSettings()
  close(fullRect(settings).width, 510 + 150 * 0.8333)
  settings.userListSettings.showUserList = false
  assert.equal(fullRect(settings).width, 510)
})
