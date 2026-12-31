import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaultSettings } from '../../site/customize/scripts/schema.js'
import { toSpans } from '../../site/customize/scripts/markup.js'
import { channelVisibility, isVisible, normalize, SAMPLES, sendChannel, splitEmoji, TABS, VIEWER } from '../../site/customize/scripts/messages.js'

const texts = markup => toSpans(markup).map(span => span.text).join('')

test('markup becomes plain text spans', () => {
  assert.deepEqual(toSpans('<b>a</b><font color="#50C878">b</font>').map(({ text, bold, color }) => [text, bold, color]),
    [['a', true, null], ['b', false, '#50C878']])
  assert.equal(toSpans('<font color="#[[MENTION_COLOR]]">@me</font>')[0].color, 'mention')
})

test('unknown tags lose their effect, entities decode once', () => {
  assert.equal(texts('<img src=x onerror=alert(1)>hi<script>alert(1)</script>'), 'hi')
  assert.equal(texts('&amp;lt;b&amp;gt; 1 < 2 & 3'), '&lt;b&gt; 1 < 2 & 3')
  assert.equal(toSpans('<font color="red;background:url(x)">a</font>')[0].color, null)
})

test('a sent whisper names the receiver, an invalid message is dropped', () => {
  const sent = SAMPLES.find(message => message.channel === 8 && message.sender === VIEWER)
  assert.equal(normalize(sent, VIEWER).sender, 'To MothFriend')
  assert.equal(normalize({ ...sent, channel: 9 }, VIEWER), null)
})

test('alerts and whispers show in every tab, hidden channels in none', () => {
  const alert = normalize({ timestamp: 0, channel: 2, sender: '', message: '' }, VIEWER)
  const trade = normalize({ timestamp: 0, channel: 3, sender: '', message: '' }, VIEWER)
  assert.ok(TABS.every(tab => isVisible(alert, tab, {})))
  assert.deepEqual(TABS.filter(tab => isVisible(trade, tab, {})).map(tab => tab.label), ['ALL', 'TRADE'])
  assert.equal(isVisible(trade, TABS[0], { showTrade: false }), false)
})

test('an emoji code needs spaces around it', () => {
  assert.deepEqual(splitEmoji('hi :wave: a:wave:'), [{ text: 'hi' }, { text: ' ' }, { emoji: '👋' }, { text: ' ' }, { text: 'a:wave:' }])
  assert.deepEqual(splitEmoji(':constructor:'), [{ text: ':constructor:' }])
})

test('starting in Global keeps Global visible, else a hidden Global sends to Local', () => {
  const settings = defaultSettings()
  settings.channelVisibilitySettings.showGlobal = false
  assert.equal(sendChannel(TABS[0], channelVisibility(settings)).name, 'Global')
  settings.miscellaneousSettings.defaultToGlobalChat = false
  assert.equal(sendChannel(TABS[0], channelVisibility(settings)).name, 'Local')
})
