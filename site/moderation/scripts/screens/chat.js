import { deleteMessage, receiveMessage, removeItem, saveApplyFields, saveItem } from '../actions.js'
import { area, badge, button, check, confirmDialog, el, field, formDialog, heading, input, link, muted, panel, row, select, stack, table, time, toggle } from '../dom.js'
import { userLink } from '../parts.js'
import { activeMute, find, isAdmin, isStaff } from '../rules.js'
import { SCRIPT } from '../seed.js'
import { muteDialog, unmuteDialog } from './mutes.js'
import { kickDialog } from './users.js'

const NEXT_MESSAGE_MS = 4000
const NEAR_END = 60
let scriptLine = 0

function channelTag(channel) {
  const tag = el('span', { class: 'channel-tag' }, channel?.name ?? 'Unknown')
  tag.style.color = channel?.color ?? ''
  return tag
}

function deleteDialog(context, message) {
  const reason = input({ maxlength: 500 })
  formDialog('Delete this message?', 'Delete message', () => context.act(deleteMessage, { messageId: message.id, reason: reason.value }, 'The message is deleted.'),
    [el('p', {}, message.text), field('Reason (optional)', reason)], { tone: 'danger' })
}

/** The rows of the feed stay as they are, so the button checks the state of the player when someone uses it. */
function openMute(context, user, message) {
  const active = activeMute(context.state, user.id)
  if (active) unmuteDialog(context, active)
  else muteDialog(context, user, message)
}

function messageRow(context, message) {
  const { state } = context
  const user = find(state.users, message.userId)
  const settings = { small: true, subject: user && `${user.name}: ${message.text}` }
  return el('li', { class: 'feed-row', 'data-id': message.id },
    muted(time(message.createdAt, 'time')), channelTag(find(state.channels, message.channelId)), userLink(state, message.userId),
    el('p', { class: 'min-w-0 grow basis-60 wrap-anywhere' }, message.text),
    row(button('Delete', () => deleteDialog(context, message), settings),
      user && !isStaff(user) && [button('Mute', () => openMute(context, user, message), settings), button('Kick', () => kickDialog(context, user), settings),
        el('a', { class: 'button button-small button-danger', href: `#/bans/new?user=${user.id}&message=${message.id}`, 'aria-label': `Ban ${user.name}` }, 'Ban')]))
}

/** Rows stay in place, so that new messages do not move the focus or lose a click. */
function updateRows(list, messages, create) {
  const isAtEnd = list.scrollHeight - list.scrollTop - list.clientHeight < NEAR_END
  const wanted = new Set(messages.map(({ id }) => id))
  for (const node of [...list.children]) if (!wanted.has(node.dataset.id)) node.remove()
  const present = new Set([...list.children].map(node => node.dataset.id))
  list.append(...messages.filter(({ id }) => !present.has(id)).map(create))
  if (isAtEnd) list.scrollTop = list.scrollHeight
}

function play(context, isPaused) {
  const timer = setInterval(() => {
    if (isPaused() || document.hidden) return
    context.background(receiveMessage, SCRIPT[scriptLine % SCRIPT.length])
    scriptLine += 1
  }, NEXT_MESSAGE_MS)
  context.signal.addEventListener('abort', () => clearInterval(timer))
}

export function feed(context) {
  let channelId = ''
  const search = input({ type: 'search', class: 'w-full max-w-sm', oninput: () => update() })
  const live = toggle('New messages', { checked: true })
  const list = el('ul', { class: 'feed', tabindex: '0', 'aria-label': 'Chat messages' })
  const empty = el('p', { class: 'panel text-muted' }, 'No messages match.')
  const isShown = ({ channelId: id, text, userId }) => {
    const words = search.value.trim().toLowerCase()
    const inChannel = !channelId || id === channelId || find(context.state.channels, id)?.parentId === channelId
    return inChannel && `${text} ${find(context.state.users, userId)?.name}`.toLowerCase().includes(words)
  }
  function update() {
    const messages = context.state.messages.filter(isShown)
    updateRows(list, messages, message => messageRow(context, message))
    list.hidden = !messages.length
    empty.hidden = messages.length > 0
  }
  const tabs = () => {
    const main = context.state.channels.filter(({ parentId, archived }) => !parentId && !archived)
    return el('div', { class: 'flex flex-wrap gap-2', role: 'group', 'aria-label': 'Channel' }, [{ id: '', name: 'All' }, ...main].map(({ id, name }) =>
      el('button', { type: 'button', class: 'tab', 'aria-pressed': String(id === channelId), onclick: () => { channelId = id; context.refresh() } }, name)))
  }
  const alerts = () => {
    const open = context.state.reports.filter(({ type, status }) => type === 'player' && status === 'open')
    return open.length > 0 && el('p', { class: 'notice' }, `${open.length} open player ${open.length === 1 ? 'report' : 'reports'}. `, link('/player-reports', 'Review'))
  }
  play(context, () => !live.querySelector('input').checked)
  const content = [
    heading('Live feed', 'Messages from all channels. The automatic filters check each new message, and the demo adds one every few seconds.', live),
    stack(context.live(alerts), context.live(tabs), field('Search messages', search), list, empty),
    context.live(() => { update() }, { hidden: true }),
  ]
  requestAnimationFrame(() => { list.scrollTop = list.scrollHeight })
  return content
}

function channelDialog(context, channel) {
  const { state } = context
  const name = input({ value: channel.name ?? '', maxlength: 40 })
  const color = el('input', { type: 'color', class: 'swatch', value: channel.color ?? '#6db4e8' })
  const order = input({ type: 'number', min: 0, value: channel.order ?? 0, class: 'w-28' })
  const hasChildren = state.channels.some(({ parentId }) => parentId && parentId === channel.id)
  const parent = select(state.channels.filter(({ parentId, id }) => !parentId && id !== channel.id).map(({ id, name: label }) => [id, label]), { value: channel.parentId ?? '' }, 'None')
  const relay = check('Connect with a Discord channel', { checked: channel.toDiscord })
  const discord = select(state.discord.channels, { value: channel.discordName ?? '' }, 'Pick a channel')
  const emojis = check('Allow emojis', { checked: channel.emojis ?? true })
  const gifs = check('Allow GIFs', { checked: channel.gifs })
  const isOn = node => node.querySelector('input').checked
  formDialog(channel.id ? `Edit ${channel.name}` : 'New channel', 'Save channel', () => context.act(saveItem, { list: 'channels', item: {
    archived: false, ...channel, name: name.value.trim(), color: color.value, order: Number(order.value), parentId: parent.value || null,
    toDiscord: isOn(relay), discordName: isOn(relay) ? discord.value : '', emojis: isOn(emojis), gifs: isOn(gifs),
  } }, 'The channel is saved.'), [
    field('Name', name), row(field('Color', color), field('Order', order)), !hasChildren && field('Inside channel', parent),
    relay, field('Discord channel', discord), row(emojis, gifs),
  ].filter(Boolean))
}

function channelTree(state) {
  const sorted = [...state.channels].sort((a, b) => a.order - b.order)
  return sorted.filter(({ parentId }) => !parentId).flatMap(channel => [channel, ...sorted.filter(({ parentId }) => parentId === channel.id)])
}

export function channels(context) {
  const canEdit = isAdmin(context.me)
  const actions = channel => {
    const settings = { small: true, subject: channel.name }
    return row(button('Edit', () => channelDialog(context, channel), settings),
      !channel.parentId && button('Add inside', () => channelDialog(context, { parentId: channel.id }), settings),
      button(channel.archived ? 'Restore' : 'Archive', () => context.press(saveItem, { list: 'channels', item: { ...channel, archived: !channel.archived } }, channel.archived ? 'The channel is open again.' : 'The channel is archived. Its messages stay.'), settings),
      button('Delete', () => confirmDialog(`Delete ${channel.name}?`, 'This removes the channel, the channels inside it and all their messages.', 'Delete channel',
        () => context.act(removeItem, { list: 'channels', id: channel.id }, 'The channel is deleted.')), { ...settings, tone: 'danger' }))
  }
  const columns = [
    { label: 'Channel', cell: channel => el('span', { class: channel.parentId ? 'pl-6' : '' }, channelTag(channel)) },
    { label: 'Discord', cell: ({ toDiscord, discordName }) => toDiscord ? `#${discordName}` : muted('Not connected') },
    { label: 'Allowed', cell: ({ emojis, gifs }) => [emojis && 'Emojis', gifs && 'GIFs'].filter(Boolean).join(', ') || muted('Text only') },
    { label: 'Status', cell: ({ archived }) => archived ? badge('Archived') : badge('Open', 'active') },
    canEdit && { label: 'Actions', cell: actions },
  ].filter(Boolean)
  return [
    heading('Channels', 'The channels of the chat and their Discord connection.', canEdit && button('New channel', () => channelDialog(context, {}), { tone: 'primary' })),
    context.live(() => table(columns, channelTree(context.state), 'No channels.')),
  ]
}

const COMMAND_TYPES = {
  message: 'Message to everyone', private: 'Only for the sender', relay: 'Send to another channel', announce: 'Announce in Event', server: 'Players on the same server',
}
const EXAMPLES = { '{user}': 'DustyHarlan', '{args}': 'Radiation Rumble', '{channel}': 'Global', '[Channel Name]': 'Global', '[Player Count]': '42', '[Staff Online]': '2' }
const exampleAnswer = text => Object.entries(EXAMPLES).reduce((answer, [variable, value]) => answer.replaceAll(variable, value), text)

function commandDialog(context, command) {
  const places = context.state.channels.map(({ id, name }) => [id, name])
  const trigger = input({ value: command.trigger ?? '', placeholder: '/hello' })
  const alias = input({ value: command.alias ?? '', placeholder: '/h' })
  const type = select(Object.entries(COMMAND_TYPES), { value: command.type ?? 'message', onchange: () => adapt() })
  const description = input({ value: command.description ?? '', maxlength: 200 })
  const response = area({ maxlength: 1000 })
  response.value = command.response ?? ''
  const target = select(places, { value: command.targetId ?? '' }, 'Same channel')
  const allowed = select(places, { value: command.allowedId ?? '' }, 'Any channel')
  const cooldown = input({ type: 'number', min: 0, max: 86400, value: command.cooldown ?? 0, class: 'w-28' })
  const flags = { enabled: check('On', { checked: command.enabled ?? true }), needsText: check('Needs text after the command', { checked: command.needsText }), toDiscord: check('Also send to Discord', { checked: command.toDiscord }) }
  const responseField = field('Answer', response, `You can use ${Object.keys(EXAMPLES).join(' ')}`)
  const targetField = field('Send to', target)
  const ownColor = check('Own text color', { checked: Boolean(command.color), onchange: () => adapt() })
  const color = el('input', { type: 'color', class: 'swatch', value: command.color || '#e6c84f' })
  const colorField = field('Text color', color)
  const preview = el('p', { class: 'log' })
  function adapt() {
    targetField.hidden = type.value !== 'relay'
    responseField.hidden = type.value === 'relay'
    ownColor.hidden = type.value === 'relay'
    colorField.hidden = type.value === 'relay' || !ownColor.querySelector('input').checked
    preview.hidden = type.value === 'relay'
    preview.textContent = exampleAnswer(response.value) || 'The answer appears here.'
    preview.style.color = colorField.hidden ? '' : color.value
  }
  response.addEventListener('input', adapt)
  color.addEventListener('input', adapt)
  adapt()
  formDialog(command.id ? `Edit ${command.trigger}` : 'New command', 'Save command', () => context.act(saveItem, { list: 'commands', item: {
    ...command, trigger: trigger.value.trim(), alias: alias.value.trim() || null, type: type.value, description: description.value.trim(), response: response.value, color: colorField.hidden ? '' : color.value,
    targetId: target.value || null, allowedId: allowed.value || null, cooldown: Number(cooldown.value),
    ...Object.fromEntries(Object.entries(flags).map(([key, node]) => [key, node.querySelector('input').checked])),
  } }, 'The command is saved.'), [
    field('Command', trigger), field('Short form (optional)', alias), field('Type', type), field('Description', description), responseField, ownColor, colorField, preview, targetField,
    field('Allowed in', allowed), field('Wait between uses (seconds)', cooldown), row(...Object.values(flags)),
  ])
}

function questionEditor(question) {
  const label = input({ value: question.label, maxlength: 80 })
  const placeholder = input({ value: question.placeholder, maxlength: 120 })
  const long = check('Long answer', { checked: question.long })
  const required = check('Required', { checked: question.required })
  const node = el('li', { class: 'panel grid gap-3' }, field('Question', label), field('Example (optional)', placeholder),
    row(long, required, button('Move up', () => node.previousElementSibling?.before(node), { small: true }), button('Remove', () => node.remove(), { small: true, tone: 'danger' })))
  const read = () => ({ key: question.key, label: label.value.trim(), placeholder: placeholder.value, long: long.querySelector('input').checked, required: required.querySelector('input').checked })
  return { node, read }
}

function questionsDialog(context) {
  const list = el('ul', { class: 'grid gap-3' })
  const editors = new Map()
  const add = question => {
    const editor = questionEditor(question)
    editors.set(editor.node, editor)
    list.append(editor.node)
  }
  context.state.applyFields.forEach(add)
  formDialog('Questions of /apply', 'Save questions', () =>
    context.act(saveApplyFields, { fields: [...list.children].map(node => editors.get(node).read()) }, 'The questions are saved.'),
  [list], { extra: [button('Add question', () => add({ key: crypto.randomUUID(), label: '', placeholder: '', long: false, required: false }))] })
}

export function commands(context) {
  const canEdit = isAdmin(context.me)
  const type = select(Object.entries(COMMAND_TYPES), { onchange: () => context.refresh() }, 'All types')
  const search = input({ type: 'search', oninput: () => context.refresh() })
  const isShown = command => (!type.value || command.type === type.value)
    && [command.trigger, command.alias, command.description].some(text => text?.toLowerCase().includes(search.value.trim().toLowerCase()))
  const place = id => find(context.state.channels, id)?.name
  const columns = [
    { label: 'Command', cell: ({ trigger, alias }) => [el('code', {}, trigger), alias && muted(` or ${alias}`)] },
    { label: 'Type', cell: ({ type: value, targetId }) => value === 'relay' ? `Send to ${place(targetId) ?? 'the same channel'}` : COMMAND_TYPES[value] },
    { label: 'Description', cell: ({ description, response }) => [description, response && el('div', { class: 'text-sm text-muted' }, response)] },
    { label: 'Limits', cell: ({ cooldown, allowedId }) => [cooldown ? `Every ${cooldown} s` : 'No wait', allowedId && `, only in ${place(allowedId)}`] },
    { label: 'On', cell: command => el('input', { type: 'checkbox', class: 'switch', checked: command.enabled, disabled: !canEdit, 'aria-label': `${command.trigger} on`, onchange: () => context.press(saveItem, { list: 'commands', item: { ...command, enabled: !command.enabled } }, 'Saved.') }) },
    canEdit && { label: 'Actions', cell: command => row(button('Edit', () => commandDialog(context, command), { small: true, subject: command.trigger }),
      button('Delete', () => confirmDialog(`Delete ${command.trigger}?`, 'Players can no longer use this command.', 'Delete command', () => context.act(removeItem, { list: 'commands', id: command.id }, 'The command is deleted.')), { small: true, tone: 'danger', subject: command.trigger })) },
  ].filter(Boolean)
  return [
    heading('Commands', 'Commands that players type in the chat.', canEdit && button('New command', () => commandDialog(context, {}), { tone: 'primary' })),
    stack(
      panel(el('h2', { class: 'mb-2 text-lg' }, 'Built-in commands'), el('p', {}, el('code', {}, '/help'), ' lists the commands. ', el('code', {}, '/report'), ' opens the report form. ', el('code', {}, '/apply'), ' opens the application form.'),
        canEdit && el('div', { class: 'mt-3' }, button('Edit questions of /apply', () => questionsDialog(context)))),
      row(field('Type', type), field('Search', search)),
      context.live(() => table(columns, context.state.commands.filter(isShown), 'No commands match.'))),
  ]
}
