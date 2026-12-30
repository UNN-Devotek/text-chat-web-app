import { FONTS, HOTKEYS, parseValue, SCHEMA } from './schema.js'

const FONT_LABELS = {
  $TextChatFont: 'Roboto Condensed (standard)', ArialNarrow: 'Arial Narrow', ComicSans: 'Comic Sans', TimesNewRoman: 'Times New Roman',
}

const field = (section, key, label, hint) => ({ section, key, label, hint })
const channel = (name, colorKey, visibilityKey) => [
  field('fontSettings', colorKey, name),
  ...(visibilityKey ? [field('channelVisibilitySettings', visibilityKey, `Show ${name}`)] : []),
]

/** Settings that the mod stores but does not use are not listed. The file still contains them. */
export const GROUPS = {
  position: [
    field('chatBoxSettings', 'chatBoxLocation-X-Coordinate', 'Left (X)'),
    field('chatBoxSettings', 'chatBoxLocation-Y-Coordinate', 'Top (Y)'),
    field('chatBoxSettings', 'chatBoxWidth', 'Width'),
    field('chatBoxSettings', 'chatBoxHeight', 'Message height'),
  ],
  text: [
    field('fontSettings', 'chatBoxFont', 'Font'),
    field('fontSettings', 'fontSize', 'Font size'),
    field('miscellaneousSettings', 'enableTimestamps', 'Show the time'),
    field('miscellaneousSettings', 'shortenChannelTags', 'Short channel tags', '[G] instead of [Global]'),
    field('miscellaneousSettings', 'enableNameColors', 'Player name colors', 'Shows the color that each player chose for their name'),
    field('emojiSettings', 'showEmojis', 'Show emojis'),
    field('emojiSettings', 'emojiScale', 'Extra emoji size'),
  ],
  window: [
    field('chatBoxSettings', 'chatBackground', 'Message background'),
    field('chatBoxSettings', 'chatBackgroundColor', 'Background', 'Also colors the user list'),
    field('chatBoxSettings', 'chatBackgroundOpacity', 'Background opacity'),
    field('chatEntryBoxSettings', 'chatEntryBackgroundColor', 'Entry box'),
    field('chatEntryBoxSettings', 'chatEntryFontColor', 'Entry text'),
    field('chatEntryBoxSettings', 'chatEntryOpacity', 'Entry box opacity'),
  ],
  tabs: [
    field('chatBoxTabSettings', 'showChatBoxTabs', 'Show tabs'),
    field('chatBoxTabSettings', 'chatBoxTabColorFocused', 'Selected tab'),
    field('chatBoxTabSettings', 'chatBoxTabColorUnfocused', 'Other tabs'),
    field('chatBoxTabSettings', 'chatBoxTabTextColor', 'Tab text', 'Also colors the user list text'),
    field('chatBoxTabSettings', 'chatBoxTabColorOpacity', 'Tab opacity'),
    field('chatBoxTabSettings', 'chatBoxTabFont', 'Tab font'),
  ],
  users: [
    field('userListSettings', 'showUserList', 'Show user list', 'Appears on the Server tab, or always if tabs are off'),
    field('userListSettings', 'userListWidth', 'Width', 'The game draws it at 83% of this value'),
    field('userListSettings', 'userListHeight', 'Height'),
    field('userListSettings', 'userListOpacity', 'Opacity'),
  ],
  channels: [
    ...channel('Global', 'globalColor', 'showGlobal'),
    ...channel('Trade', 'tradeColor', 'showTrade'),
    ...channel('Event', 'eventColor', 'showEvent'),
    ...channel('Whisper', 'whisperColor', 'showWhispers'),
    ...channel('Server', 'serverColor'),
    ...channel('Local', 'localColor'),
    ...channel('Party', 'partyColor'),
    ...channel('Clan', 'clanColor'),
    ...channel('Alert', 'alertColor'),
    field('fontSettings', 'mentionsColor', 'Mention of your name'),
    field('notificationSettings', 'enableMentions', 'Highlight mentions'),
  ],
  behavior: [
    field('miscellaneousSettings', 'openChatKey', 'Key that opens chat'),
    field('chatBoxSettings', 'chatBoxVisibilityTimeout', 'Hide after (seconds)', '0 hides at once. -1 never hides'),
    field('miscellaneousSettings', 'defaultToGlobalChat', 'Start in Global', 'Also keeps Global visible'),
    field('miscellaneousSettings', 'autoSendEvents', 'Announce events automatically'),
    field('notificationSettings', 'enableChatNoise', 'Sound for messages'),
    field('notificationSettings', 'enableMentionsNoise', 'Sound for mentions'),
    field('notificationSettings', 'playNoiseOnFocusedTabOnly', 'Sound only for the open tab'),
    field('', 'bridgeMode', 'Bridge mode', 'Hides the chat in the game. For the Text Chat Overlay app'),
  ],
}

function build(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties)
  node.append(...children)
  return node
}

const options = (values, labels = {}) => values.map(value => new Option(labels[value] ?? value, value))

/** Each control returns its inputs and a way to show a value in them. */
const CONTROLS = {
  boolean() {
    const input = build('input', { type: 'checkbox', className: 'switch' })
    return { inputs: [input], show: value => { input.checked = value }, read: () => input.checked }
  },
  integer({ min, max }) {
    const input = build('input', { type: 'number', min, max, step: 1, className: 'input w-28 text-right' })
    return { inputs: [input], show: value => { input.value = value } }
  },
  decimal({ min, max }) {
    const input = build('input', { type: 'range', min, max, step: 0.05, className: 'w-32' })
    const output = build('output', { className: 'w-10 text-right tabular-nums' })
    return {
      inputs: [input], extra: [output],
      show: value => {
        input.value = value
        output.value = `${Math.round(value * 100)}%`
      },
    }
  },
  color() {
    const picker = build('input', { type: 'color', className: 'swatch' })
    const input = build('input', { type: 'text', maxLength: 7, spellcheck: false, autocomplete: 'off', className: 'input w-24 font-mono' })
    return {
      inputs: [picker, input],
      show: value => {
        picker.value = `#${value.toLowerCase()}`
        input.value = value
      },
    }
  },
  font: () => select(options(FONTS, FONT_LABELS)),
  hotkey: () => select(options(HOTKEYS)),
}

function select(choices) {
  const input = build('select', { className: 'input w-44' }, ...choices)
  return {
    inputs: [input],
    show: value => {
      if (![...input.options].some(option => option.value === value)) input.add(new Option(value))
      input.value = value
    },
  }
}

/**
 * @param {HTMLElement} container
 * @param {(section: string, key: string, value: unknown) => void} onInput called while the player edits
 * @param {() => void} onCommit called when the edit is complete
 * @returns {(settings: object) => void} shows settings in the fields
 */
export function createFields(container, fields, onInput, onCommit) {
  const updates = fields.map(({ section, key, label, hint }) => {
    const rule = SCHEMA[section][key]
    const { inputs, extra = [], show, read } = CONTROLS[rule.type](rule)
    const id = `field-${key}`
    let shown
    const main = inputs.at(-1)
    main.id = id
    inputs.slice(0, -1).forEach(input => input.setAttribute('aria-label', `${label} picker`))
    const description = hint && build('p', { id: `${id}-hint`, className: 'text-sm text-muted' }, hint)
    if (description) main.setAttribute('aria-describedby', description.id)
    for (const input of inputs) {
      input.addEventListener('input', () => {
        const value = parseValue(rule, String(read ? read() : input.value))
        input.setAttribute('aria-invalid', String(value === undefined))
        if (value !== undefined) onInput(section, key, value)
      })
      input.addEventListener('change', () => {
        input.removeAttribute('aria-invalid')
        onCommit()
        show(shown)
      })
    }
    container.append(build('div', { className: 'field' },
      build('div', { className: 'min-w-0' }, build('label', { htmlFor: id }, label), description || ''),
      build('div', { className: 'flex shrink-0 items-center gap-2' }, ...inputs, ...extra)))
    return settings => {
      shown = settings[section][key]
      // The player may be in the middle of a number or color code.
      if (main !== document.activeElement || rule.type === 'decimal') show(shown)
    }
  })
  return settings => updates.forEach(update => update(settings))
}
