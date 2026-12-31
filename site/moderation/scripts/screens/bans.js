import { ban as banUser, reverseBan } from '../actions.js'
import { area, button, check, el, facts, field, form, formDialog, heading, input, link, muted, panel, row, select, stack, table, time } from '../dom.js'
import { describeEvidence, evidenceDialog, evidenceFields, evidenceList } from '../evidence.js'
import { banBadge, userLink } from '../parts.js'
import { fileCard } from '../pictures.js'
import { activeBan, BAN_CATEGORIES, canSeeEvidence, find, isActive, isStaff, nameOf } from '../rules.js'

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
    { label: 'Evidence', cell: describeEvidence },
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
  const earlier = find(state.mutes, query.get('mute'))
  const kept = earlier && canSeeEvidence(context.me, earlier) ? earlier.evidence.map(({ id, ...item }) => ({ ...item, copiedFrom: id })) : []
  const evidence = evidenceFields(state, find(state.messages, query.get('message')))
  const submit = () => context.act(banUser, {
    userId: player.value, category: category.value, reason: reason.value,
    days: permanent.querySelector('input').checked ? null : Number(days.value),
    evidence: [...kept, ...evidence.read()],
  }, 'The player is banned.', ban => context.go(`/bans/${ban.id}`))
  return [
    heading('New ban', 'The player leaves the chat at once and sees the category and the reason.'),
    el('div', { class: 'max-w-reading' }, form('Ban player', submit, [
      field('Player', player), field('Category', category),
      row(field('Days', days), el('div', { class: 'self-end' }, permanent)),
      field('Reason', reason, 'The player sees this text.'),
      kept.length > 0 && el('p', { class: 'notice' }, `The evidence of mute #${earlier.number} goes with this ban.`), evidence.node,
    ].filter(Boolean), { tone: 'danger', extra: [el('a', { class: 'button', href: '#/bans' }, 'Cancel')] })),
  ]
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
      panel(el('div', { class: 'mb-3 flex flex-wrap items-center justify-between gap-3' }, el('h2', { class: 'text-lg' }, 'Evidence'),
        canSeeEvidence(context.me, ban) && button('Add evidence', () => evidenceDialog(context, 'bans', ban), { small: true })),
      context.live(() => evidenceList(context, ban))),
      panel(el('h2', { class: 'mb-3 text-lg' }, 'Appeals'), appeals().length
        ? el('ul', {}, appeals().map(appeal => el('li', {}, link(`/appeals/${appeal.id}`, `Appeal #${appeal.number}`), ' from ', time(appeal.createdAt, 'date'))))
        : muted('The player has not appealed.')),
    ),
  ]
}

export function evidence(context) {
  const { state, me } = context
  const kinds = [['bans', 'Ban'], ['mutes', 'Mute']]
  const cases = kinds.flatMap(([list, label]) => state[list].map(item => ({ ...item, list, label })))
  const visible = cases.filter(item => canSeeEvidence(me, item)).sort((a, b) => b.createdAt - a.createdAt)
  const kind = select([['bans', 'Bans'], ['mutes', 'Mutes']], { onchange: () => context.refresh() }, 'Bans and mutes')
  const card = ({ id, list, label, number, userId, category }) => item => el('article', { class: 'grid gap-2' }, fileCard(state, item), el('div', { class: 'text-sm' },
    el('p', { class: 'truncate' }, link(`/${list}/${id}`, `${label} #${number}`), ` ${nameOf(state, userId)}`),
    el('p', { class: 'truncate text-muted' }, category && `${category}, `, time(item.createdAt, 'date'))))
  return [
    heading('Evidence', visible.length < cases.length ? 'You see the evidence of the bans and mutes that you or the filters issued. Admins see everything.' : 'The evidence of every ban and mute.'),
    stack(row(field('Show', kind)), context.live(() => el('div', { class: 'file-grid' },
      visible.filter(({ list }) => !kind.value || list === kind.value).flatMap(item => item.evidence.map(card(item)))))),
  ]
}
