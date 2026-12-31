import { mute, unmute } from '../actions.js'
import { area, button, el, facts, field, formDialog, heading, input, link, muted, panel, row, select, stack, table, time } from '../dom.js'
import { describeEvidence, evidenceDialog, evidenceFields, evidenceList } from '../evidence.js'
import { banBadge, userLink } from '../parts.js'
import { activeBan, activeMute, canSeeEvidence, find, isActive, isStaff, MUTE_LENGTHS, nameOf } from '../rules.js'

/** Without a user, the dialog asks for the player. A message from the live feed becomes evidence. */
export function muteDialog(context, user, message) {
  const { state } = context
  const candidates = state.users.filter(item => !isStaff(item) && !activeMute(state, item.id) && !activeBan(state, item.id))
  const player = user ? null : select(candidates.map(({ id, name }) => [id, name]), {}, 'Pick a player')
  const length = select(MUTE_LENGTHS)
  const reason = input({ maxlength: 500 })
  const evidence = evidenceFields(state, message)
  formDialog(user ? `Mute ${user.name}` : 'New mute', 'Mute', () => context.act(mute,
    { userId: user?.id ?? player.value, minutes: Number(length.value), reason: reason.value, evidence: evidence.read() }, 'The player is muted.'),
  [player && field('Player', player), field('Length', length), field('Reason', reason, 'The player sees this text.'), evidence.node].filter(Boolean))
}

export function unmuteDialog(context, item) {
  const reason = area({ maxlength: 500 })
  const name = nameOf(context.state, item.userId)
  formDialog(`Unmute ${name}?`, 'Unmute', () => context.act(unmute, { muteId: item.id, reason: reason.value }, `${name} can write again.`),
    [field('Reason', reason, 'The audit log keeps this text.')])
}

export function mutes(context) {
  const columns = [
    { label: 'Mute', cell: item => link(`/mutes/${item.id}`, `#${item.number}`) },
    { label: 'User', cell: item => userLink(context.state, item.userId) },
    { label: 'Reason', cell: item => el('p', { class: 'wrap-anywhere' }, item.reason) },
    { label: 'Status', cell: item => banBadge(item) },
    { label: 'By', cell: item => nameOf(context.state, item.byId) },
    { label: 'Date', cell: item => time(item.createdAt, 'date') },
    { label: 'Evidence', cell: describeEvidence },
    { label: 'Actions', cell: item => isActive(item) ? button('Unmute', () => unmuteDialog(context, item), { small: true, subject: nameOf(context.state, item.userId) }) : muted('None') },
  ]
  return [
    heading('Mutes', 'Every mute with its reason and evidence. The filters add their own mutes with the blocked message.', button('New mute', () => muteDialog(context), { tone: 'primary' })),
    context.live(() => table(columns, context.state.mutes, 'No mutes yet.')),
  ]
}

export function muteDetail(context) {
  const { state } = context
  const item = find(state.mutes, context.id)
  if (!item) return undefined
  return [
    heading(`Mute #${item.number}`, null, el('a', { class: 'button', href: '#/mutes' }, 'All mutes')),
    stack(
      context.live(() => panel(facts([
        ['Player', userLink(state, item.userId)], ['Status', banBadge(item)], ['Ends', time(item.until)],
        ['Issued', time(item.createdAt), ` by ${nameOf(state, item.byId)}`], ['Reason', item.reason],
        item.reversedAt && ['Removed', time(item.reversedAt), ` by ${nameOf(state, item.reversedById)}. ${item.reverseReason}`],
      ]), el('div', { class: 'mt-4' }, row(isActive(item) && button('Unmute', () => unmuteDialog(context, item)),
        el('a', { class: 'button button-danger', href: `#/bans/new?user=${item.userId}&mute=${item.id}` }, 'Ban instead'))))),
      panel(el('div', { class: 'mb-3 flex flex-wrap items-center justify-between gap-3' }, el('h2', { class: 'text-lg' }, 'Evidence'),
        canSeeEvidence(context.me, item) && button('Add evidence', () => evidenceDialog(context, 'mutes', item), { small: true })),
      context.live(() => evidenceList(context, item)))),
  ]
}
