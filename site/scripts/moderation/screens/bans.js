import { ban as banUser, reverseBan } from '../actions.js'
import { area, button, check, el, facts, field, form, formDialog, heading, input, link, muted, panel, row, select, stack, table, time } from '../dom.js'
import { banBadge, userLink } from '../parts.js'
import { picture, picturePicker } from '../pictures.js'
import { activeBan, BAN_CATEGORIES, canSeeEvidence, find, isActive, isStaff, nameOf } from '../rules.js'


const describeEvidence = ({ evidence }) => ['picture', 'text'].map(type => [evidence.filter(item => item.type === type).length, type])
  .filter(([count]) => count).map(([count, type]) => `${count} ${type}${count > 1 ? 's' : ''}`).join(', ')

function unbanDialog(context, ban) {
  const reason = area({ maxlength: 500 })
  const name = nameOf(context.state, ban.userId)
  formDialog(`Remove the ban of ${name}?`, 'Remove ban', () => context.act(reverseBan, { banId: ban.id, reason: reason.value }, `${name} is no longer banned.`),
    [field('Reason', reason, 'The audit log keeps this text.')])
}

export function bans(context) {
  const columns = [
    { label: 'Ban', cell: ban => link(`/bans/${ban.id}`, `#${ban.number}`) },
    { label: 'User', cell: ban => userLink(context.state, ban.userId) },
    { label: 'Reason', cell: ban => [el('strong', { class: 'text-ink' }, ban.category), el('div', { class: 'text-sm wrap-anywhere' }, ban.reason)] },
    { label: 'Status', cell: ban => banBadge(ban) },
    { label: 'By', cell: ban => nameOf(context.state, ban.byId) },
    { label: 'Date', cell: ban => time(ban.createdAt, 'date') },
    { label: 'Evidence', cell: ban => describeEvidence(ban) },
    { label: 'Actions', cell: ban => isActive(ban) ? button('Unban', () => unbanDialog(context, ban), { small: true, subject: nameOf(context.state, ban.userId) }) : muted('None') },
  ]
  return [
    heading('Bans', 'Every ban with its reason and evidence.', el('a', { class: 'button button-primary', href: '#/bans/new' }, 'New ban')),
    context.live(() => table(columns, context.state.bans, 'No bans yet.')),
  ]
}

export function banForm(context) {
  const { state, query } = context
  const candidates = state.users.filter(user => !isStaff(user) && !activeBan(state, user.id))
  const player = select(candidates.map(({ id, name }) => [id, name]), { value: query.get('user') ?? '', class: 'w-full' }, 'Pick a player')
  const category = select(BAN_CATEGORIES, { value: 'Spam', class: 'w-full' })
  const days = input({ type: 'number', min: 1, max: 3650, value: 7, class: 'w-28' })
  const permanent = check('Permanent', { onchange: event => { days.disabled = event.target.checked } })
  const reason = area({ maxlength: 4000 })
  const log = area({ maxlength: 8000, placeholder: 'Paste the messages here' })
  const files = picturePicker('Pictures', { most: 5, megabytes: 10 })
  const submit = () => context.act(banUser, {
    userId: player.value, category: category.value, reason: reason.value,
    days: permanent.querySelector('input').checked ? null : Number(days.value),
    evidence: [...(log.value.trim() ? [{ type: 'text', text: log.value.trim() }] : []), ...files.read()],
  }, 'The player is banned.', ban => context.go(`/bans/${ban.id}`))
  return [
    heading('New ban', 'The player leaves the chat at once and sees the category and the reason.'),
    el('div', { class: 'max-w-reading' }, form('Ban player', submit, [
      field('Player', player), field('Category', category),
      row(field('Days', days), el('div', { class: 'self-end' }, permanent)),
      field('Reason', reason, 'The player sees this text.'),
      el('fieldset', { class: 'panel grid gap-4' }, el('legend', { class: 'sr-only' }, 'Evidence'), el('p', {}, 'Add at least one text or picture as evidence.'), field('Chat log', log), files.node),
    ], { tone: 'danger', extra: [el('a', { class: 'button', href: '#/bans' }, 'Cancel')] })),
  ]
}

function showEvidence(state, item) {
  return item.type === 'picture' ? picture(state, item) : el('pre', { class: 'log' }, item.text)
}

export function evidenceList(context, ban) {
  if (!canSeeEvidence(context.me, ban)) return el('p', { class: 'text-muted' }, 'Only admins and the person who issued the ban can see the evidence.')
  return el('div', { class: 'grid gap-3 md:grid-cols-2' }, ban.evidence.map(item => showEvidence(context.state, item)))
}

export const banFacts = (state, ban) => facts([
  ['Player', userLink(state, ban.userId)], ['Status', banBadge(ban)], ['Category', ban.category],
  ['Issued', time(ban.createdAt), ` by ${nameOf(state, ban.byId)}`], ['Reason', ban.reason],
  ban.reversedAt && ['Removed', time(ban.reversedAt), ` by ${nameOf(state, ban.reversedById)}. ${ban.reverseReason}`],
])

export function banDetail(context) {
  const ban = find(context.state.bans, context.id)
  if (!ban) return undefined
  const appeals = () => context.state.appeals.filter(({ banId }) => banId === ban.id)
  return [
    heading(`Ban #${ban.number}`, null, el('a', { class: 'button', href: '#/bans' }, 'All bans')),
    stack(
      context.live(() => panel(banFacts(context.state, ban), isActive(ban) && el('div', { class: 'mt-4' }, button('Remove ban', () => unbanDialog(context, ban))))),
      panel(el('h2', { class: 'mb-3 text-lg' }, 'Evidence'), evidenceList(context, ban)),
      panel(el('h2', { class: 'mb-3 text-lg' }, 'Appeals'), appeals().length
        ? el('ul', {}, appeals().map(appeal => el('li', {}, link(`/appeals/${appeal.id}`, `Appeal #${appeal.number}`), ' from ', time(appeal.createdAt, 'date'))))
        : muted('The player has not appealed.')),
    ),
  ]
}

export function evidence(context) {
  const { state, me } = context
  const visible = state.bans.filter(ban => canSeeEvidence(me, ban))
  return [
    heading('Evidence', visible.length < state.bans.length ? 'You see the evidence of the bans that you issued. Admins see everything.' : 'The evidence of every ban.'),
    el('div', { class: 'grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3' }, visible.flatMap(ban => ban.evidence.map(item =>
      el('article', { class: 'panel grid gap-2' }, showEvidence(state, item),
        el('p', { class: 'text-sm' }, link(`/bans/${ban.id}`, `Ban #${ban.number}`), ` ${nameOf(state, ban.userId)}, ${ban.category}`))))),
    !visible.length && el('p', { class: 'panel text-muted' }, 'You have not issued a ban yet.'),
  ]
}

