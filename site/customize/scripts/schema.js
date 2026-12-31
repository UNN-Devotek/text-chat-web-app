const color = value => ({ type: 'color', default: value })
const flag = value => ({ type: 'boolean', default: value })
const integer = (value, min, max) => ({ type: 'integer', default: value, min, max })
const opacity = () => ({ type: 'decimal', default: 0.8, min: 0, max: 1 })
const font = value => ({ type: 'font', default: value })

export const FONTS = [
  '$TextChatFont', 'Arial', 'ArialNarrow', 'Calibri', 'ComicSans', 'Georgia', 'TimesNewRoman', 'Verdana',
]

const LETTERS = [...'abcdefghijklmnopqrstuvwxyz']
const DIGITS = [...'0123456789']
// The mod has no f10.
const FUNCTION_KEYS = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f11', 'f12', 'f13', 'f14', 'f15']
const NAMED_KEYS = [
  'backslash', 'insert', 'home', 'end', 'delete', 'pageup', 'pagedown', 'backspace', 'escape', 'grave',
  'forwardslash', 'numlock', 'scrolllock', 'pause',
]
/** Keys the tool offers. */
export const HOTKEYS = [...NAMED_KEYS, ...FUNCTION_KEYS, ...LETTERS, ...DIGITS]
const HOTKEY_ALIASES = ['esc', 'tilde', 'pipe', ...';:=+,<-_.>/?`~[{|]}\'"']
const KNOWN_HOTKEYS = new Set([...HOTKEYS, ...HOTKEY_ALIASES])

/** Every key of chatmod.ini, in file order. The section '' is the part before the first header. */
export const SCHEMA = {
  '': { bridgeMode: flag(false) },
  channelVisibilitySettings: {
    showEvent: flag(true), showGlobal: flag(true), showTrade: flag(true), showWhispers: flag(true),
  },
  chatBoxSettings: {
    chatBoxVisibilityTimeout: integer(600, -1, 99999),
    chatBackground: flag(true),
    chatBackgroundColor: color('303030'),
    chatBackgroundOpacity: opacity(),
    'chatBoxLocation-X-Coordinate': integer(0, -4000, 4000),
    'chatBoxLocation-Y-Coordinate': integer(0, -4000, 4000),
    chatBoxHeight: integer(120, 1, 4000),
    chatBoxWidth: integer(510, 1, 4000),
  },
  chatEntryBoxSettings: {
    chatEntryBackgroundColor: color('7C787C'),
    chatEntryFontColor: color('13FF17'),
    chatEntryHeight: integer(23, 0, 4000),
    chatEntryOpacity: opacity(),
    chatEntryWidth: integer(600, 0, 4000),
  },
  userListSettings: {
    showUserList: flag(true),
    userListHeight: integer(120, 0, 4000),
    userListOpacity: opacity(),
    userListWidth: integer(150, 0, 4000),
  },
  chatBoxTabSettings: {
    chatBoxTabColorFocused: color('646365'),
    chatBoxTabColorOpacity: opacity(),
    chatBoxTabColorUnfocused: color('4A494B'),
    chatBoxTabFont: font('TimesNewRoman'),
    chatBoxTabTextColor: color('B0A295'),
    showChatBoxTabs: flag(true),
  },
  emojiSettings: { emojiScale: integer(4, 0, 60), showEmojis: flag(true) },
  fontSettings: {
    chatBoxFont: font('$TextChatFont'),
    fontSize: integer(16, 5, 60),
    alertColor: color('B384E0'),
    clanColor: color('CEB1E2'),
    eventColor: color('FFC0CB'),
    globalColor: color('77E57C'),
    localColor: color('DB5E5E'),
    mentionsColor: color('A18594'),
    partyColor: color('85A1C4'),
    serverColor: color('F27F5C'),
    tradeColor: color('C7CEB1'),
    whisperColor: color('FFC7A5'),
  },
  miscellaneousSettings: {
    defaultToGlobalChat: flag(true),
    enableTimestamps: flag(false),
    openChatKey: { type: 'hotkey', default: 'backslash' },
    shortenChannelTags: flag(true),
    enableNameColors: flag(false),
    autoSendEvents: flag(false),
  },
  notificationSettings: {
    enableChatNoise: flag(true), enableMentionsNoise: flag(true), enableMentions: flag(true),
    playNoiseOnFocusedTabOnly: flag(true),
  },
  hudModListSettings: { hudModList: { type: 'text', default: 'hudmodloader' } },
}

/** @param {(field: object, section: string, key: string) => unknown} valueOf */
export const mapSchema = valueOf => Object.fromEntries(Object.entries(SCHEMA).map(([section, fields]) => [
  section, Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, valueOf(field, section, key)])),
]))

export const defaultSettings = () => mapSchema(field => field.default)

const NUMBER = { integer: /^[+-]?\d+$/, decimal: /^[+-]?(\d+\.?\d*|\.\d+)$/ }

const PARSERS = {
  boolean: text => (text === 'true' ? true : text === 'false' ? false : undefined),
  integer: parseNumber,
  decimal: parseNumber,
  color: text => {
    const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text)?.[1].toUpperCase()
    return hex?.length === 3 ? [...hex].map(digit => digit + digit).join('') : hex
  },
  font: text => FONTS.find(name => name === text),
  hotkey: text => {
    const key = text.toLowerCase().replaceAll(' ', '')
    return KNOWN_HOTKEYS.has(key) ? key : undefined
  },
  text: text => (/^[^\p{Cc}\\]{0,500}$/u.test(text) ? text : undefined),
}

function parseNumber(text, { type, min, max }) {
  // Four digits keep tiny values out of the exponent form, which the file does not allow.
  const value = NUMBER[type].test(text) ? Number(Number(text).toFixed(4)) : NaN
  return value >= min && value <= max ? value : undefined
}

/** Returns undefined for a value the mod could reject. One rejected value resets the whole file in the game. */
export const parseValue = (field, text) => PARSERS[field.type](String(text).trim(), field)
