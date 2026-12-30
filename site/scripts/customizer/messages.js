import { hexColor, toSpans } from './markup.js'

/** Index is the channel number of the relay. */
export const CHANNELS = [
  { name: 'Local', short: 'L', colorKey: 'localColor' },
  { name: 'Global', short: 'G', colorKey: 'globalColor', visibilityKey: 'showGlobal' },
  { name: 'Alert', short: 'A', colorKey: 'alertColor' },
  { name: 'Trade', short: 'T', colorKey: 'tradeColor', visibilityKey: 'showTrade' },
  { name: 'Party', short: 'P', colorKey: 'partyColor' },
  { name: 'Clan', short: 'C', colorKey: 'clanColor' },
  { name: 'Event', short: 'E', colorKey: 'eventColor', visibilityKey: 'showEvent' },
  { name: 'Server', short: 'S', colorKey: 'serverColor' },
  { name: 'Whisper', short: 'W', colorKey: 'whisperColor', visibilityKey: 'showWhispers' },
]
const [LOCAL, GLOBAL, ALERT, TRADE, PARTY, CLAN, EVENT, SERVER, WHISPER] = CHANNELS.keys()

/** Alerts and whispers show in every tab. */
export const TABS = [
  { label: 'ALL', channels: [LOCAL, GLOBAL, TRADE, PARTY, CLAN, EVENT, SERVER], sendsTo: GLOBAL },
  { label: 'SERVER', channels: [LOCAL, SERVER], sendsTo: SERVER },
  { label: 'GLOBAL', channels: [GLOBAL, EVENT], sendsTo: GLOBAL },
  { label: 'TRADE', channels: [TRADE], sendsTo: TRADE },
  { label: 'PARTY', channels: [PARTY], sendsTo: PARTY },
  { label: 'CLAN', channels: [CLAN], sendsTo: CLAN },
].map(tab => ({ ...tab, channels: [...tab.channels, ALERT, WHISPER] }))
export const SERVER_TAB = 1

// Flair characters are drawn by the font of the mod. The preview shows one star for all of them.
const DONOR_FLAIR = /^[¬»¹´«µ·¸º]$/
const EMOJI = { wave: '👋', heart: '❤️', thumbsup: '👍', love: '😍', sob: '😭', popcorn: '🍿' }

const plainText = markup => toSpans(markup).map(span => span.text).join('')

/** Turns a message of the relay into data that is safe to draw. Returns null if a required field is invalid. */
export function normalize(wire, viewer) {
  const valid = Number.isInteger(wire.timestamp) && Object.hasOwn(CHANNELS, wire.channel)
    && typeof wire.sender === 'string' && typeof wire.message === 'string'
  if (!valid) return null
  const sentWhisper = wire.channel === WHISPER && wire.sender === viewer
  const tag = sentWhisper ? '' : plainText(wire.tag ?? '')
  return {
    timestamp: wire.timestamp,
    channel: CHANNELS[wire.channel],
    sender: sentWhisper ? `To ${wire.whisperTarget ?? ''}` : wire.sender,
    flair: DONOR_FLAIR.test(tag) ? '★' : tag,
    flairColor: hexColor(wire.tagColor),
    nameColor: hexColor(wire.color),
    lineColor: hexColor(wire.msgColor),
    spans: toSpans(wire.message),
    mention: wire.hasMention === true,
    old: wire.old === true,
  }
}

/** "Start in Global" switches the channel on in the game. */
export const channelVisibility = ({ channelVisibilitySettings, miscellaneousSettings }) => ({
  ...channelVisibilitySettings,
  showGlobal: channelVisibilitySettings.showGlobal || miscellaneousSettings.defaultToGlobalChat,
})

/** Channel that the entry box sends to. */
export const sendChannel = (tab, visibility) =>
  CHANNELS[tab === TABS[0] && !visibility.showGlobal ? LOCAL : tab.sendsTo]

export const isVisible = (message, tab, visibility) =>
  tab.channels.includes(CHANNELS.indexOf(message.channel)) && visibility[message.channel.visibilityKey] !== false

/** An emoji code counts only as a whole word between spaces. */
export const splitEmoji = text => text.split(/( )/).filter(Boolean).map(part => {
  const emoji = /^:([a-z]+):$/.exec(part)?.[1]
  return emoji && Object.hasOwn(EMOJI, emoji) ? { emoji: EMOJI[emoji] } : { text: part }
})

export const VIEWER = 'VaultTester'
export const PLAYERS_ON_SERVER = ['VaultTester', 'MothFriend', 'TinCanTam', 'QuietRadroach']

const START = Date.UTC(2077, 9, 23, 9, 47)
const wire = (minute, channel, sender, message, extra) =>
  ({ type: 'message', timestamp: START + minute * 60_000, channel, sender, message, ...extra })

/** Invented messages in the format of the relay. */
export const SAMPLES = [
  wire(0, GLOBAL, 'RustyLantern', 'Morning, wastelanders.', { old: true, color: '#50C878' }),
  wire(1, TRADE, 'CapsCollector', 'Selling plans, two caps each. Whitespring camp.', { color: '66CCFF' }),
  wire(2, LOCAL, 'QuietRadroach', 'Is that your camp on the cliff? The view from up there has to be the best one in the whole valley.'),
  wire(3, CLAN, 'BrambleFox', '<b>Meet</b> at camp &amp; bring <font color="#50C878">stims</font>'),
  wire(4, PARTY, 'BrambleFox', 'Ready for the boss'),
  wire(5, SERVER, 'TinCanTam', 'Dropping a bag at the station :wave:'),
  wire(6, EVENT, 'NukaNomad', 'Radiation Rumble in five minutes'),
  wire(7, WHISPER, 'MothFriend', 'Got a minute?', { whisperTarget: VIEWER }),
  wire(8, WHISPER, VIEWER, 'Sure, on my way.', { whisperTarget: 'MothFriend' }),
  wire(9, ALERT, 'SYSTEM', 'Welcome to text chat!'),
  wire(10, GLOBAL, 'GoldenGhoul', 'Thanks for the help :heart:', { tag: '¬', tagColor: '#ADFF2F', color: '#FFD700' }),
  wire(11, GLOBAL, 'MothFriend', '<font color="#[[MENTION_COLOR]]">@VaultTester</font> join us?', { hasMention: true }),
]
