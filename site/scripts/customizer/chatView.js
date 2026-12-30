import { chatRect, ENTRY_HEIGHT, TAB_HEIGHT, userListRect } from './geometry.js'
import {
  channelVisibility, isVisible, normalize, PLAYERS_ON_SERVER, SAMPLES, sendChannel, SERVER_TAB, splitEmoji, TABS, VIEWER,
} from './messages.js'

/** Preview family and line height factor (ascent plus descent) of each font of the mod. */
const FONT_FACES = {
  $TextChatFont: ['Chat Roboto Condensed', 1.296],
  Arial: ['Chat Arial', 1.117],
  ArialNarrow: ['Chat Arial Narrow', 1.132],
  Calibri: ['Chat Calibri', 1.221],
  ComicSans: ['Chat Comic Sans', 1.394],
  Georgia: ['Chat Georgia', 1.136],
  TimesNewRoman: ['Chat Times', 1.106],
  Verdana: ['Chat Verdana', 1.215],
}
const LEADING = 2
const GUTTER = 2
const HIDDEN_CHANNEL_ALPHA = 0.1
const DRAFT = 'See you at camp'

const MESSAGES = SAMPLES.map(message => normalize(message, VIEWER))
const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })

function element(className, text = '') {
  const node = document.createElement('span')
  node.className = className
  node.textContent = text
  return node
}

function place(node, { x, y, width, height }) {
  Object.assign(node.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` })
  return node
}

function backdrop(rect, color, alpha) {
  const node = place(element('chat-part'), rect)
  Object.assign(node.style, { background: `#${color}`, opacity: alpha })
  return node
}

function setFont(node, name, size) {
  const [family, factor] = FONT_FACES[name]
  const lineHeight = size * factor + LEADING
  Object.assign(node.style, { fontFamily: `"${family}"`, fontSize: `${size}px`, lineHeight: `${lineHeight}px` })
  return lineHeight
}

function bodyNodes(message, settings) {
  const { fontSettings, emojiSettings, notificationSettings } = settings
  const mentionColor = !message.old && message.mention && notificationSettings.enableMentions
    ? `#${fontSettings.mentionsColor}` : ''
  return message.spans.flatMap(span => {
    const parts = emojiSettings.showEmojis ? splitEmoji(span.text) : [{ text: span.text }]
    return parts.map(({ text, emoji }) => {
      const node = element(emoji ? 'chat-emoji' : '', emoji ?? text)
      if (emoji) node.style.setProperty('--emoji-size', `${fontSettings.fontSize + emojiSettings.emojiScale}px`)
      if (span.bold) node.style.fontWeight = '700'
      if (span.italic) node.style.fontStyle = 'italic'
      if (span.underline) node.style.textDecoration = 'underline'
      node.style.color = span.color === 'mention' ? mentionColor : span.color ?? ''
      return node
    })
  })
}

function messageLine(message, settings) {
  const { fontSettings, miscellaneousSettings: options } = settings
  const line = element('chat-line')
  line.style.color = message.lineColor ?? `#${fontSettings[message.channel.colorKey]}`
  if (options.enableTimestamps) {
    const time = element('chat-time', clock.format(message.timestamp))
    time.style.fontSize = `${fontSettings.fontSize - 2}px`
    line.append(time, ' ')
  }
  line.append(`[${options.shortenChannelTags ? message.channel.short : message.channel.name}]`)
  const flair = element('', message.flair || ' ')
  const name = element('', `${message.sender}:`)
  if (options.enableNameColors) {
    flair.style.color = message.flairColor ?? ''
    if (!message.old) name.style.color = message.nameColor ?? ''
  }
  line.append(flair, name, ' ', ...bodyNodes(message, settings))
  return line
}

function tabRow(settings, activeTab, open) {
  const { chatBoxTabSettings: style } = settings
  const visibility = channelVisibility(settings)
  // The mod dims TRADE only once the player types.
  const dimmed = { GLOBAL: !visibility.showGlobal, TRADE: !visibility.showTrade && open }
  const width = settings.chatBoxSettings.chatBoxWidth / TABS.length
  return TABS.flatMap(({ label }, index) => {
    const rect = { x: index * width, y: 0, width, height: TAB_HEIGHT }
    const color = index === activeTab ? style.chatBoxTabColorFocused : style.chatBoxTabColorUnfocused
    const text = place(element('chat-part chat-tab', label), rect)
    setFont(text, style.chatBoxTabFont, 16)
    text.style.lineHeight = `${TAB_HEIGHT}px`
    text.style.color = `#${style.chatBoxTabTextColor}`
    if (dimmed[label]) text.style.opacity = HIDDEN_CHANNEL_ALPHA
    return [backdrop(rect, color, style.chatBoxTabColorOpacity), text]
  })
}

function messageArea(settings, activeTab) {
  const { chatBoxSettings: box, fontSettings } = settings
  const area = place(element('chat-part chat-messages'), {
    x: 0, y: TAB_HEIGHT, width: box.chatBoxWidth, height: box.chatBoxHeight,
  })
  const lineHeight = setFont(area, fontSettings.chatBoxFont, fontSettings.fontSize)
  // The mod scrolls by whole lines, so a cut line never shows.
  const lines = Math.max(1, Math.floor((box.chatBoxHeight - 2 * GUTTER) / lineHeight))
  area.style.height = `${lines * lineHeight + GUTTER}px`
  const visibility = channelVisibility(settings)
  area.append(...MESSAGES
    .filter(message => isVisible(message, TABS[activeTab], visibility))
    .map(message => messageLine(message, settings)))
  return area
}

function entryBox(settings, activeTab) {
  const { chatEntryBoxSettings: style, chatBoxSettings: box, fontSettings } = settings
  const y = TAB_HEIGHT + box.chatBoxHeight
  const width = box.chatBoxWidth
  const channel = sendChannel(TABS[activeTab], channelVisibility(settings))
  const indicator = place(element('chat-part chat-indicator', channel.short), { x: 0, y, width: 30, height: ENTRY_HEIGHT })
  indicator.style.background = `#${fontSettings[channel.colorKey]}`
  const draft = place(element('chat-part chat-draft', DRAFT), { x: 30, y, width: Math.max(0, width - 84), height: ENTRY_HEIGHT })
  draft.style.color = `#${style.chatEntryFontColor}`
  const counter = place(element('chat-part chat-counter', `${DRAFT.length}/300`), { x: width - 53, y: y + 7, width: 52, height: 17 })
  return [backdrop({ x: 0, y, width, height: ENTRY_HEIGHT }, style.chatEntryBackgroundColor, style.chatEntryOpacity),
    indicator, draft, counter]
}

function userList(settings) {
  const rect = userListRect(settings)
  const list = place(element('chat-part chat-users'), rect)
  list.style.color = `#${settings.chatBoxTabSettings.chatBoxTabTextColor}`
  list.append(...PLAYERS_ON_SERVER.map(player => {
    const row = element('chat-user', player)
    row.style.transform = `scaleX(${rect.textScale})`
    return row
  }))
  return [backdrop(rect, settings.chatBoxSettings.chatBackgroundColor, settings.userListSettings.userListOpacity), list]
}

/** Draws the chat into the container in stage units. */
export function drawChat(container, settings, { tab: selectedTab, open }) {
  const { chatBoxSettings: box, chatBoxTabSettings, userListSettings } = settings
  // Without tabs the mod stays on ALL.
  const tab = chatBoxTabSettings.showChatBoxTabs ? selectedTab : 0
  place(container, chatRect(settings))
  const parts = []
  if (chatBoxTabSettings.showChatBoxTabs) parts.push(...tabRow(settings, tab, open))
  if (box.chatBackground) {
    parts.push(backdrop({ x: 0, y: TAB_HEIGHT, width: box.chatBoxWidth, height: box.chatBoxHeight },
      box.chatBackgroundColor, box.chatBackgroundOpacity))
  }
  const messages = messageArea(settings, tab)
  parts.push(messages)
  if (open) parts.push(...entryBox(settings, tab))
  if (userListSettings.showUserList && (tab === SERVER_TAB || !chatBoxTabSettings.showChatBoxTabs)) {
    parts.push(...userList(settings))
  }
  container.replaceChildren(...parts)
  messages.scrollTop = messages.scrollHeight
}
