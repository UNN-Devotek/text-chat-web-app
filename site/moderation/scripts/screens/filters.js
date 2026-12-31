import { removeItem, saveItem, saveSettings, switchRule } from '../actions.js'
import { ACTIONS, DEFAULT_NAME_THRESHOLDS, DEFAULT_THRESHOLDS, PRESETS, TRIGGERS } from '../automod.js'
import { area, badge, button, check, checked, checks, confirmDialog, el, field, form, formDialog, heading, input, muted, options, panel, row, select, stack, table, time } from '../dom.js'
import { userLink } from '../parts.js'
import { DAY, find, isAdmin, nameOf } from '../rules.js'

const splitLines = text => text.split('\n').map(line => line.trim()).filter(Boolean)
const capitalize = text => text[0].toUpperCase() + text.slice(1)
const isOn = node => node.querySelector('input').checked

function linesArea(value) {
  const node = area({ spellcheck: 'false' })
  node.value = (value ?? []).join('\n')
  return node
}

/** Each trigger has its own fields. `read` returns their values. */
const TRIGGER_FIELDS = {
  keyword: rule => {
    const [keywords, expressions, allowed] = [rule.keywords, rule.expressions, rule.allowed].map(linesArea)
    return {
      nodes: [field('Words', keywords, 'One word or phrase per line'), field('Patterns', expressions, 'One regular expression per line'), field('Exceptions', allowed, 'A message with one of these phrases passes')],
      read: () => ({ keywords: splitLines(keywords.value), expressions: splitLines(expressions.value), allowed: splitLines(allowed.value) }),
    }
  },
  preset: rule => {
    const presets = checks('Word lists', Object.entries(PRESETS).map(([key, words]) => [key, `${capitalize(key)} (${words.length} words)`]), rule.presets ?? [])
    const allowed = linesArea(rule.allowed)
    return { nodes: [presets, field('Exceptions', allowed, 'One phrase per line')], read: () => ({ presets: checked(presets), allowed: splitLines(allowed.value) }) }
  },
  mentions: rule => {
    const limit = input({ type: 'number', min: 1, value: rule.limit ?? 5, class: 'w-28' })
    return { nodes: [field('Most mentions in a message', limit)], read: () => ({ limit: Number(limit.value) }) }
  },
  link: rule => {
    const allowed = linesArea(rule.allowed)
    return { nodes: [field('Allowed domains', allowed, 'One domain per line')], read: () => ({ allowed: splitLines(allowed.value).map(domain => domain.toLowerCase()) }) }
  },
  spam: () => ({ nodes: [el('p', { class: 'text-muted' }, 'The limits are on the Spam tab.')], read: () => ({}) }),
  ai: () => ({ nodes: [el('p', { class: 'text-muted' }, 'The mode and the limits are on the Settings tab.')], read: () => ({}) }),
}

function ruleDialog(context, rule) {
  const name = input({ value: rule.name ?? '', maxlength: 80 })
  const enabled = check('On', { checked: rule.enabled ?? false })
  const trigger = select(Object.entries(TRIGGERS), { value: rule.trigger ?? 'keyword', onchange: () => showFields() })
  const box = el('div', { class: 'grid gap-4' })
  const actions = checks('Actions', Object.entries(ACTIONS), rule.actions ?? ['block'])
  const seconds = input({ type: 'number', min: 1, max: 86400, value: rule.timeoutSeconds ?? 600, class: 'w-28' })
  const exempt = checks('Channels without this rule', context.state.channels.map(({ id, name: label }) => [id, label]), rule.exemptChannels ?? [])
  const exemptRoles = checks('Discord roles without this rule', context.state.discord.roles.map(role => [role, role]), rule.exemptRoles ?? [])
  let fields
  function showFields() {
    fields = TRIGGER_FIELDS[trigger.value](trigger.value === rule.trigger ? rule : {})
    box.replaceChildren(...fields.nodes)
  }
  showFields()
  formDialog(rule.id ? `Edit ${rule.name}` : 'New rule', 'Save rule', () => context.act(saveItem, { list: 'rules', item: {
    id: rule.id, name: name.value.trim(), enabled: isOn(enabled), trigger: trigger.value, actions: checked(actions), timeoutSeconds: Number(seconds.value), exemptChannels: checked(exempt), exemptRoles: checked(exemptRoles), ...fields.read(),
  } }, 'The rule is saved.'), [field('Name', name), enabled, field('Trigger', trigger), box, actions, field('Length of a time out (seconds)', seconds), exempt, exemptRoles])
}

function rulesTab(context) {
  const canEdit = isAdmin(context.me)
  const exemptions = ({ exemptChannels, exemptRoles }) => [...exemptChannels.map(id => nameOfChannel(context.state, id)), ...exemptRoles.map(role => `@${role}`)].join(', ')
  const columns = [
    { label: 'Rule', cell: ({ name }) => el('strong', { class: 'text-ink' }, name) },
    { label: 'Trigger', cell: ({ trigger }) => TRIGGERS[trigger] },
    { label: 'Actions taken', cell: ({ actions }) => actions.map(action => ACTIONS[action]).join(', ') },
    { label: 'Not for', cell: rule => exemptions(rule) || muted('Nobody') },
    { label: 'On', cell: rule => el('input', { type: 'checkbox', class: 'switch', checked: rule.enabled, 'aria-label': `${rule.name} on`, onchange: () => context.press(switchRule, { id: rule.id, enabled: !rule.enabled }, 'Saved.') }) },
    canEdit && { label: 'Actions', cell: rule => row(button('Edit', () => ruleDialog(context, rule), { small: true, subject: rule.name }),
      button('Delete', () => confirmDialog(`Delete ${rule.name}?`, 'The rule no longer checks new messages.', 'Delete rule', () => context.act(removeItem, { list: 'rules', id: rule.id }, 'The rule is deleted.')), { small: true, tone: 'danger', subject: rule.name })) },
  ].filter(Boolean)
  return stack(el('div', { class: 'flex flex-wrap items-center justify-between gap-3' }, el('p', { class: 'max-w-reading text-muted' }, 'Every new message goes through all rules that are on. Open the live feed to see them work.'), canEdit && button('New rule', () => ruleDialog(context, {}), { tone: 'primary' })),
    context.live(() => table(columns, context.state.rules, 'No rules.')))
}

const nameOfChannel = (state, id) => find(state.channels, id)?.name ?? 'Deleted channel'

function wordDialog(context, word) {
  const phrase = input({ value: word.phrase, maxlength: 200 })
  formDialog('Edit phrase', 'Save phrase', () => context.act(saveItem, { list: 'words', item: { ...word, phrase: phrase.value.trim() } }, 'The phrase is saved.'), [field('Phrase', phrase)])
}

function importWords(context, control) {
  const [file] = control.files
  if (!file) return
  file.text().then(text => {
    const known = new Set(context.state.words.map(({ phrase }) => phrase))
    const phrases = [...new Set(text.split(/[\n,;]/).map(phrase => phrase.trim()).filter(phrase => phrase && phrase.length <= 200))]
    const added = phrases.filter(phrase => !known.has(phrase))
    added.forEach(phrase => context.press(saveItem, { list: 'words', item: { phrase, regex: false, test: false } }, `${added.length} added, ${phrases.length - added.length} already there.`))
  }).catch(error => console.warn('The word list could not be read.', error))
}

function wordsTab(context) {
  const canEdit = isAdmin(context.me)
  const phrase = input({ class: 'w-full sm:w-72' })
  const regex = check('Regular expression')
  const upload = el('input', { type: 'file', accept: '.txt,.csv', class: 'file-input', onchange: event => importWords(context, event.target) })
  const add = form('Add phrase', () => context.act(saveItem, { list: 'words', item: { phrase: phrase.value.trim(), regex: isOn(regex), test: false } }, 'The phrase is added.', () => { phrase.value = '' }),
    [row(field('Phrase', phrase), el('div', { class: 'self-end' }, regex))])
  const columns = [
    { label: 'Phrase', cell: word => el('code', { class: 'wrap-anywhere' }, word.phrase) },
    { label: 'Type', cell: word => word.regex ? 'Regular expression' : 'Phrase' },
    { label: 'Mode', cell: word => word.test ? badge('Test, log only', 'warning') : badge('Active', 'active') },
    canEdit && { label: 'Actions', cell: word => row(
      button('Edit', () => wordDialog(context, word), { small: true, subject: word.phrase }),
      button(word.test ? 'Activate' : 'Test', () => context.press(saveItem, { list: 'words', item: { ...word, test: !word.test } }, 'Saved.'), { small: true, subject: word.phrase }),
      button('Remove', () => context.press(removeItem, { list: 'words', id: word.id }, 'The phrase is removed.'), { small: true, tone: 'danger', subject: word.phrase })) },
  ].filter(Boolean)
  return stack(canEdit && panel(add), canEdit && panel(field('Import a list', upload, 'A text or CSV file with one phrase per line')), context.live(() => table(columns, context.state.words, 'No phrases.')))
}

function spamTab(context) {
  const { settings } = context.state
  const limit = input({ type: 'number', min: 2, value: settings.spamLimit, class: 'w-28' })
  const seconds = input({ type: 'number', min: 1, value: settings.spamSeconds, class: 'w-28' })
  return panel(form('Save', () => {
    if (!(Number(limit.value) >= 2 && Number(seconds.value) >= 1)) return 'Enter at least 2 messages and 1 second.'
    return context.act(saveSettings, { name: 'Spam', settings: { spamLimit: Number(limit.value), spamSeconds: Number(seconds.value) } }, 'The spam limits are saved.')
  }, [row(field('Messages', limit), field('Within seconds', seconds)), el('p', { class: 'text-muted' }, 'A player who sends this many messages in this time breaks the spam rule.')]))
}

function readThresholds(text) {
  if (!text.trim()) return {}
  const value = JSON.parse(text)
  const isValid = value && typeof value === 'object' && !Array.isArray(value) && Object.values(value).every(score => score > 0 && score <= 1)
  if (!isValid) throw new SyntaxError('Unexpected value')
  return value
}

const listLimits = limits => Object.entries(limits).map(([category, score]) => `${category} ${score}`).join(', ')

function limitsArea(limits) {
  const node = area({ spellcheck: 'false', rows: 4, placeholder: '{ "harassment": 0.9 }' })
  node.value = Object.keys(limits).length ? JSON.stringify(limits, null, 2) : ''
  return node
}

function settingsTab(context) {
  const { settings, discord } = context.state
  const channel = select(discord.channels, { value: settings.logChannel }, 'None')
  const enabled = check('Use the AI classifier', { checked: settings.ai.enabled })
  const mode = select([['shadow', 'Test: log only'], ['enforce', 'Enforce: act on a match']], { value: settings.ai.mode })
  const [thresholds, nameThresholds] = [settings.ai.thresholds, settings.ai.nameThresholds].map(limitsArea)
  const saveClassifier = () => {
    let values
    let nameValues
    try {
      values = readThresholds(thresholds.value)
      nameValues = readThresholds(nameThresholds.value)
    } catch {
      return 'Enter the limits as JSON, with scores above 0 and up to 1.'
    }
    return context.act(saveSettings, { name: 'AI classifier', settings: { ai: { enabled: isOn(enabled), mode: mode.value, thresholds: values, nameThresholds: nameValues } } }, 'The classifier settings are saved.')
  }
  return stack(
    panel(el('h2', { class: 'mb-3 text-lg' }, 'Log channel'), form('Save', () => context.act(saveSettings, { name: 'Log channel', settings: { logChannel: channel.value } }, 'The log channel is saved.'),
      [field('Discord channel', channel, 'Bans, mutes, reports and rule matches appear there.')])),
    panel(el('h2', { class: 'mb-3 text-lg' }, 'AI classifier'), form('Save', saveClassifier, [
      el('p', { class: 'max-w-reading' }, 'Rates each message by category. While it enforces, it replaces the word lists and the word filter. In this demo the ratings are prepared, and no message goes to a service.'),
      enabled, field('Mode', mode), field('Limits for messages (optional)', thresholds, `A message matches at this score or above. Defaults: ${listLimits(DEFAULT_THRESHOLDS)}`),
      field('Limits for names (optional)', nameThresholds, `Defaults: ${listLimits(DEFAULT_NAME_THRESHOLDS)}`)])))
}

const TABS = [['Rules', rulesTab], ['Word filter', wordsTab]]
const ADMIN_TABS = [['Spam', spamTab], ['Settings', settingsTab]]

export function autoModeration(context) {
  const canEdit = isAdmin(context.me)
  const box = el('div')
  const bar = el('div', { class: 'mb-5 flex flex-wrap gap-2', role: 'group', 'aria-label': 'Section' }, [...TABS, ...(canEdit ? ADMIN_TABS : [])].map(([label, draw], index) =>
    el('button', { type: 'button', class: 'tab', 'aria-pressed': String(index === 0), onclick: event => {
      for (const tab of bar.children) tab.setAttribute('aria-pressed', String(tab === event.currentTarget))
      box.replaceChildren(draw(context))
    } }, label)))
  box.append(rulesTab(context))
  return [heading('Auto-moderation', canEdit ? 'Rules that check every message before it appears.' : 'Rules that check every message before it appears. You can turn rules on and off. Only admins can change them.'), bar, box]
}

const percent = score => `${Math.round(score * 100)}%`

function severity({ scores }) {
  if (!scores) return muted('None')
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1])
  return el('details', {}, el('summary', { class: 'cursor-pointer' }, percent(sorted[0][1])), el('ul', { class: 'text-sm text-muted' }, sorted.map(([category, score]) => el('li', {}, `${category} ${percent(score)}`))))
}

export function violations(context) {
  const rule = select([], { onchange: () => context.refresh() })
  rule.append(...options([...new Set(['Word filter', ...context.state.rules.map(({ name }) => name), ...context.state.violations.map(item => item.rule)])], 'All rules'))
  rule.value = ''
  const user = input({ type: 'search', oninput: () => context.refresh() })
  const [from, to] = [0, 1].map(() => input({ type: 'date', onchange: () => context.refresh() }))
  const isShown = item => (!rule.value || item.rule === rule.value)
    && nameOf(context.state, item.userId).toLowerCase().includes(user.value.trim().toLowerCase())
    && (!from.value || item.createdAt >= new Date(`${from.value}T00:00`).getTime())
    && (!to.value || item.createdAt < new Date(`${to.value}T00:00`).getTime() + DAY)
  const columns = [
    { label: 'Time', cell: ({ createdAt }) => time(createdAt) },
    { label: 'User', cell: ({ userId }) => userLink(context.state, userId) },
    { label: 'Rule', cell: item => [item.rule, el('div', { class: 'text-sm text-muted' }, TRIGGERS[item.trigger])] },
    { label: 'Matched', cell: ({ matched }) => el('code', { class: 'wrap-anywhere' }, matched) },
    { label: 'Score', cell: severity },
    { label: 'Message', cell: ({ text }) => el('p', { class: 'wrap-anywhere' }, text) },
    { label: 'Result', cell: ({ actions }) => row(actions.map(action => badge(ACTIONS[action] ?? capitalize(action), action === 'log only' ? 'muted' : 'warning'))) },
  ]
  return [
    heading('Violations', 'Messages that broke a rule, newest first.'),
    stack(row(field('Rule', rule), field('User', user), field('From', from), field('To', to)),
      context.live(() => table(columns, context.state.violations.filter(isShown), 'No violations match.'))),
  ]
}

const MATCHES = { exact: 'Same name', contains: 'Contains', regex: 'Regular expression' }

export function names(context) {
  const canEdit = isAdmin(context.me)
  const search = input({ type: 'search', oninput: () => context.refresh() })
  const pattern = input({ maxlength: 100 })
  const match = select(Object.entries(MATCHES))
  const note = input({ maxlength: 200 })
  const add = form('Add name', () => context.act(saveItem, { list: 'names', item: { pattern: pattern.value.trim(), match: match.value, note: note.value.trim(), enabled: true } }, 'The name is added.', () => {
    pattern.value = ''
    note.value = ''
  }), [row(field('Name', pattern), field('Match', match), field('Note (optional)', note))])
  const isShown = entry => `${entry.pattern} ${entry.note}`.toLowerCase().includes(search.value.trim().toLowerCase())
  const columns = [
    { label: 'Name', cell: entry => el('code', { class: 'wrap-anywhere' }, entry.pattern) },
    { label: 'Match', cell: entry => MATCHES[entry.match] },
    { label: 'Note', cell: entry => entry.note || muted('None') },
    { label: 'Added', cell: entry => time(entry.createdAt, 'date') },
    { label: 'On', cell: entry => el('input', { type: 'checkbox', class: 'switch', checked: entry.enabled, disabled: !canEdit, 'aria-label': `${entry.pattern} on`, onchange: () => context.press(saveItem, { list: 'names', item: { ...entry, enabled: !entry.enabled } }, 'Saved.') }) },
    canEdit && { label: 'Actions', cell: entry => button('Delete', () => confirmDialog(`Delete ${entry.pattern}?`, 'Players can use this name again.', 'Delete name', () => context.act(removeItem, { list: 'names', id: entry.id }, 'The name is deleted.')), { small: true, tone: 'danger', subject: entry.pattern }) },
  ].filter(Boolean)
  return [
    heading('Blocked names', canEdit ? 'Names that no player can use.' : 'Names that no player can use. Only admins can change the list.'),
    stack(canEdit && panel(add), field('Search', search), context.live(() => table(columns, context.state.names.filter(isShown), 'No names match.'))),
  ]
}
