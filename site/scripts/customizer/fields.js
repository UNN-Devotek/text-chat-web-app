import { FONTS, HOTKEYS, parseValue, SCHEMA } from './schema.js'

const FONT_LABELS = {
  $TextChatFont: 'Roboto Condensed', ArialNarrow: 'Arial Narrow', ComicSans: 'Comic Sans', TimesNewRoman: 'Times New Roman',
}

const field = (section, key, label, hint) => ({ section, key, label, hint })
/** A color with a switch on its right. Without a switch the place stays empty, so that the colors line up. */
const channel = (label, colorKey, toggle = null) => ({ ...field('fontSettings', colorKey, label), toggle })
const visibility = (key, name) => field('channelVisibilitySettings', key, `Show ${name}`)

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
    channel('Global', 'globalColor', visibility('showGlobal', 'Global')),
    channel('Trade', 'tradeColor', visibility('showTrade', 'Trade')),
    channel('Event', 'eventColor', visibility('showEvent', 'Event')),
    channel('Whisper', 'whisperColor', visibility('showWhispers', 'Whisper')),
    channel('Server', 'serverColor'),
    channel('Local', 'localColor'),
    channel('Party', 'partyColor'),
    channel('Clan', 'clanColor'),
    channel('Alert', 'alertColor'),
    channel('Mentions', 'mentionsColor', field('notificationSettings', 'enableMentions', 'Highlight mentions')),
  ],
  behavior: [
    field('miscellaneousSettings', 'openChatKey', 'Key that opens chat'),
    field('chatBoxSettings', 'chatBoxVisibilityTimeout', 'Hide after (seconds)', '0 hides at once. -1 never hides'),
    field('miscellaneousSettings', 'defaultToGlobalChat', 'Start in Global', 'Also keeps Global visible'),
    field('miscellaneousSettings', 'autoSendEvents', 'Announce events automatically'),
    field('notificationSettings', 'enableChatNoise', 'Sound for messages'),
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
    const input = build('input', { type: 'range', min, max, step: 0.05, className: 'w-24' })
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
  const input = build('select', { className: 'input' }, ...choices)
  return {
    inputs: [input],
    show: value => {
      if (![...input.options].some(option => option.value === value)) input.add(new Option(value))
      input.value = value
    },
  }
}

/** Connects the control of one setting. */
function createSetting({ section, key }, { onInput, onCommit, onCancel }) {
  const rule = SCHEMA[section][key]
  const { inputs, extra = [], show, read } = CONTROLS[rule.type](rule)
  const main = inputs.at(-1)
  const valueOf = input => parseValue(rule, String(read ? read() : input.value))
  let shown
  main.id = `field-${key}`
  for (const input of inputs) {
    input.addEventListener('input', () => {
      const value = valueOf(input)
      input.setAttribute('aria-invalid', String(value === undefined))
      if (value !== undefined) onInput(section, key, value)
    })
    input.addEventListener('change', () => {
      input.removeAttribute('aria-invalid')
      if (valueOf(input) === undefined) onCancel()
      else onCommit()
      show(shown)
    })
  }
  return {
    main,
    pickers: inputs.slice(0, -1),
    nodes: [...inputs, ...extra],
    isDefault: () => shown === rule.default,
    reset() {
      onInput(section, key, rule.default)
      inputs.forEach(input => input.removeAttribute('aria-invalid'))
      show(shown)
    },
    update(settings) {
      shown = settings[section][key]
      // The player may be in the middle of a number or color code.
      if (main !== document.activeElement || !['integer', 'color'].includes(rule.type)) show(shown)
    },
  }
}

function createRow(field, events) {
  const { key, label, hint, toggle } = field
  const setting = createSetting(field, events)
  const settings = [setting]
  const { main } = setting
  setting.pickers.forEach(picker => picker.setAttribute('aria-label', `${label} picker`))
  const description = hint && build('p', { id: `${main.id}-hint`, className: 'text-sm text-muted' }, hint)
  if (description) main.setAttribute('aria-describedby', description.id)

  const controls = [...setting.nodes]
  if (toggle) {
    const second = createSetting(toggle, events)
    second.main.setAttribute('aria-label', toggle.label)
    second.main.title = toggle.label
    settings.push(second)
    controls.push(...second.nodes)
  } else if (toggle === null) controls.push(build('span', { className: 'w-11' }))

  const reset = build('button', { type: 'button', className: 'field-reset', title: 'Reset' })
  reset.setAttribute('aria-label', `Reset ${label}`)
  reset.addEventListener('click', event => {
    settings.forEach(item => item.reset())
    events.onCommit()
    // The button hides now, so a keyboard user continues in the field.
    if (event.detail === 0) main.focus()
  })
  return {
    node: build('div', { className: 'field' },
      build('div', { className: 'min-w-0' }, build('label', { htmlFor: `field-${key}` }, label), description || ''),
      build('div', { className: 'flex shrink-0 items-center gap-2' }, reset, ...controls)),
    update(values) {
      settings.forEach(item => item.update(values))
      reset.classList.toggle('invisible', settings.every(item => item.isDefault()))
    },
  }
}

/**
 * @param {HTMLElement} container
 * @param {object} events
 * @param {(section: string, key: string, value: unknown) => void} events.onInput called while the player edits
 * @param {() => void} events.onCommit called when the edit is complete
 * @param {() => void} events.onCancel called when the edit ends with an invalid value
 * @returns {(settings: object) => void} shows settings in the fields
 */
export function createFields(container, fields, events) {
  const rows = fields.map(field => createRow(field, events))
  container.append(...rows.map(row => row.node))
  return settings => rows.forEach(row => row.update(settings))
}
