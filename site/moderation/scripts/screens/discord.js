import { removeItem, saveItem, saveSettings } from '../actions.js'
import { area, button, check, confirmDialog, el, field, form, formatTime, heading, input, muted, panel, row, select, stack } from '../dom.js'
import { inline, markdown } from '../markdown.js'

const isOn = node => node.querySelector('input').checked

export function voice(context) {
  const { voice: settings } = context.state.settings
  const lobby = input({ value: settings.lobby, maxlength: 100 })
  const category = input({ value: settings.category, maxlength: 100 })
  const template = input({ value: settings.template, maxlength: 100 })
  const enabled = check('Turn on voice channels', { checked: settings.enabled })
  return [
    heading('Voice channels', 'A member who joins the lobby gets their own voice channel. The bot removes it when the last person leaves.'),
    el('div', { class: 'panel max-w-reading' }, form('Save', () => {
      if (isOn(enabled) && !lobby.value.trim()) return 'Enter the lobby channel.'
      return context.act(saveSettings, { name: 'Voice channels', settings: { voice: { enabled: isOn(enabled), lobby: lobby.value.trim(), category: category.value.trim(), template: template.value.trim() } } }, 'The voice settings are saved.')
    }, [enabled, field('Lobby channel', lobby), field('Category (optional)', category), field('Name of new channels', template, '{user} becomes the name of the member.')])),
  ]
}

const TEXT_FIELDS = [
  ['name', 'Template name', 100], ['content', 'Message above the embed (optional)', 2000], ['title', 'Title', 256], ['url', 'Title link (optional)', 500],
  ['author', 'Author', 256], ['authorIcon', 'Author picture address (optional)', 500], ['thumbnail', 'Small picture address (optional)', 500],
  ['image', 'Large picture address (optional)', 500], ['footer', 'Footer', 2048], ['footerIcon', 'Footer picture address (optional)', 500],
]
const blankEmbed = () => ({ ...Object.fromEntries(TEXT_FIELDS.map(([key]) => [key, ''])), description: '', color: '#9236a4', timestamp: false, fields: [] })

/** The page policy blocks pictures of other sites, so the preview only marks their place. */
const pictureMark = url => url && el('div', { class: 'rounded border border-dashed border-control p-2 text-sm text-muted' }, `Picture: ${url}`)

function preview(embed) {
  const card = el('div', { class: 'embed' },
    embed.author && el('p', { class: 'font-semibold text-ink' }, embed.author), pictureMark(embed.authorIcon),
    embed.title && el('p', { class: embed.url ? 'text-lg font-bold text-link' : 'text-lg font-bold text-ink' }, embed.title),
    embed.description && el('div', {}, markdown(embed.description)),
    embed.fields.length > 0 && el('div', { class: 'flex flex-wrap gap-x-6 gap-y-2' }, embed.fields.map(({ name, value, inline: side }) =>
      el('div', { class: side ? '' : 'basis-full' }, el('p', { class: 'font-semibold text-ink' }, inline(name)), markdown(value)))),
    pictureMark(embed.thumbnail), pictureMark(embed.image),
    (embed.footer || embed.timestamp) && el('p', { class: 'text-sm text-muted' }, [embed.footer, embed.timestamp && formatTime(Date.now())].filter(Boolean).join(', ')),
    pictureMark(embed.footerIcon))
  card.style.borderColor = embed.color
  return [embed.content && el('div', { class: 'mb-2' }, markdown(embed.content)), card]
}

/** A list of rows that a person can add and remove. */
function rowList(most, create, onchange) {
  const list = el('ul', { class: 'grid gap-3' })
  const rows = new Map()
  const add = value => {
    if (rows.size >= most) return
    const { nodes, read } = create(value)
    const node = el('li', { class: 'panel grid gap-3' }, ...nodes, row(button('Remove', () => {
      rows.delete(node)
      node.remove()
      onchange()
    }, { small: true, tone: 'danger' })))
    rows.set(node, read)
    list.append(node)
  }
  return { list, add, read: () => [...rows.values()].map(read => read()) }
}

const fieldRow = ({ name = '', value = '', inline: side = true } = {}) => {
  const nameInput = input({ value: name, maxlength: 256 })
  const valueInput = input({ value, maxlength: 1024 })
  const sideInput = check('Next to the other fields', { checked: side })
  return { nodes: [field('Name', nameInput), field('Text', valueInput), sideInput], read: () => ({ name: nameInput.value, value: valueInput.value, inline: isOn(sideInput) }) }
}

const roleRow = roles => ({ emoji = '', role = roles[0] } = {}) => {
  const emojiInput = input({ value: emoji, maxlength: 40, class: 'w-24' })
  const roleInput = select(roles, { value: role })
  return { nodes: [row(field('Reaction', emojiInput), field('Role', roleInput))], read: () => ({ emoji: emojiInput.value.trim(), role: roleInput.value }) }
}

function embedEditor(context, embed) {
  const { discord } = context.state
  const inputs = Object.fromEntries(TEXT_FIELDS.map(([key, , maxlength]) => [key, input({ value: embed[key], maxlength })]))
  const description = area({ rows: 6, maxlength: 4096 })
  description.value = embed.description
  const color = el('input', { type: 'color', class: 'swatch', value: embed.color })
  const timestamp = check('Show the time', { checked: embed.timestamp })
  const channel = select(discord.channels, { value: 'announcements' })
  const shown = el('div', { 'aria-live': 'off' })
  const draw = () => shown.replaceChildren(...preview(read()).filter(Boolean))
  const fields = rowList(25, fieldRow, draw)
  const roles = rowList(20, roleRow(discord.roles), draw)
  embed.fields.forEach(fields.add)
  function read() {
    return { id: embed.id, ...Object.fromEntries(Object.entries(inputs).map(([key, node]) => [key, node.value])), description: description.value, color: color.value, timestamp: isOn(timestamp), fields: fields.read() }
  }
  const send = () => {
    const chosen = roles.read()
    if (chosen.some(({ emoji }) => !emoji)) return 'Every role needs a reaction.'
    const message = `Sent to #${channel.value}. This is a demo, so nothing reaches Discord.`
    return context.act(saveItem, { list: 'panels', item: { channel: channel.value, name: inputs.title.value, roles: chosen } }, message)
  }
  const failed = el('p', { class: 'text-danger empty:hidden', role: 'alert' })
  const labelled = key => field(TEXT_FIELDS.find(([name]) => name === key)[1], inputs[key])
  const editor = form('Save template', () => context.act(saveItem, { list: 'embeds', item: read() }, 'The template is saved.', () => { if (!embed.id) context.reload() }), [
    labelled('name'), labelled('content'), labelled('title'), labelled('url'), field('Color', color), field('Text', description, 'Bold, italic, lists, quotes and links work as in Discord.'),
    el('fieldset', { class: 'grid gap-3' }, el('legend', { class: 'mb-1 font-semibold text-ink' }, 'Fields'), fields.list, row(button('Add field', () => { fields.add(); draw() }))),
    labelled('footer'), timestamp,
    el('details', { class: 'group' }, el('summary', {}, 'Author and pictures'), el('div', { class: 'grid gap-4 pb-4' }, ['author', 'authorIcon', 'thumbnail', 'image', 'footerIcon'].map(labelled))),
    el('fieldset', { class: 'grid gap-3' }, el('legend', { class: 'mb-1 font-semibold text-ink' }, 'Reaction roles'), el('p', { class: 'text-sm text-muted' }, 'A member who reacts to the message gets the role.'), roles.list, row(button('Add role', () => roles.add()))),
    field('Send to', channel), failed,
  ], { extra: [button('Send to Discord', () => { failed.textContent = send() ?? '' })] })
  editor.addEventListener('input', draw)
  draw()
  return [panel(editor), el('div', { class: 'xl:sticky xl:top-0' }, panel(el('h2', { class: 'mb-3 text-lg' }, 'Preview'), shown))]
}

export function embeds(context) {
  const box = el('div', { class: 'grid items-start gap-6 xl:grid-cols-2' })
  const open = embed => box.replaceChildren(...embedEditor(context, embed))
  const remove = (list, item, name) => confirmDialog(`Delete ${name}?`, 'You cannot undo this.', 'Delete', () => context.act(removeItem, { list, id: item.id }, 'Deleted.'))
  const saved = () => {
    const { embeds: templates, panels } = context.state
    return el('div', { class: 'grid items-start gap-4 md:grid-cols-2' },
      panel(el('h2', { class: 'mb-3 text-lg' }, 'Templates'), templates.length ? el('ul', { class: 'grid gap-2' }, templates.map(embed => el('li', { class: 'flex flex-wrap items-center justify-between gap-2' }, embed.name,
        row(button('Open', () => open(embed), { small: true, subject: embed.name }), button('Delete', () => remove('embeds', embed, embed.name), { small: true, tone: 'danger', subject: embed.name }))))) : muted('No templates.')),
      panel(el('h2', { class: 'mb-3 text-lg' }, 'Sent messages'), panels.length ? el('ul', { class: 'grid gap-2' }, panels.map(item => el('li', { class: 'flex flex-wrap items-center justify-between gap-2' },
        el('span', {}, `#${item.channel} `, muted(item.roles.map(({ emoji, role }) => `${emoji} gives ${role}`).join(', ') || item.name || 'No title')),
        button('Delete', () => remove('panels', item, 'this message'), { small: true, tone: 'danger', subject: `message in ${item.channel}` })))) : muted('Nothing sent.')))
  }
  open(context.state.embeds[0] ?? blankEmbed())
  return [
    heading('Discord embeds', 'Design a message for Discord, save it as a template and send it.', button('New embed', () => open(blankEmbed()), { tone: 'primary' })),
    stack(context.live(saved), box),
  ]
}
