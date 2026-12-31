import { deleteUser, kick, muteAllEvents, muteEvents, wipe } from '../actions.js'
import { badge, button, confirmDialog, el, facts, field, formDialog, heading, input, link, muted, panel, row, stack, table, time } from '../dom.js'
import { describeEvidence } from '../evidence.js'
import { appealBadge, banBadge, timeline, userLink } from '../parts.js'
import { activeBan, activeMute, find, isAdmin, isKicked, isStaff } from '../rules.js'
import { muteDialog, unmuteDialog } from './mutes.js'

export function kickDialog(context, user) {
  const reason = input({ maxlength: 500 })
  formDialog(`Kick ${user.name}`, 'Kick', () => context.act(kick, { userId: user.id, reason: reason.value }, `${user.name} is kicked for 5 minutes.`),
    [el('p', {}, 'The player leaves the chat and can come back after 5 minutes.'), field('Reason', reason)])
}

function statusBadges(state, user) {
  const ban = activeBan(state, user.id)
  const badges = [
    ban && banBadge(ban), activeMute(state, user.id) && badge('Muted', 'warning'), isKicked(user) && badge('Kicked', 'warning'),
    user.eventsMuted && badge('Announcements muted', 'warning'),
  ].filter(Boolean)
  return badges.length ? badges : badge('OK', 'active')
}

export function memberActions(context, user) {
  if (isStaff(user)) return muted('Protected')
  const { state, act, press } = context
  const ban = activeBan(state, user.id)
  const mute = activeMute(state, user.id)
  const settings = { small: true, subject: user.name }
  const lengths = mute
    ? button('Unmute', () => unmuteDialog(context, mute), settings)
    : button('Mute', () => muteDialog(context, user), settings)
  return row(
    !ban && lengths,
    !ban && button('Kick', () => kickDialog(context, user), settings),
    ban ? el('a', { class: 'button button-small', href: `#/bans/${ban.id}` }, 'View ban')
      : el('a', { class: 'button button-small button-danger', href: `#/bans/new?user=${user.id}`, 'aria-label': `Ban ${user.name}` }, 'Ban'),
    button(user.eventsMuted ? 'Unmute announcements' : 'Mute announcements', () =>
      press(muteEvents, { userId: user.id, muted: !user.eventsMuted }, 'Saved.'), settings),
    isAdmin(context.me) && button('Wipe', () => confirmDialog(`Wipe ${user.name}?`, 'This removes all names from the account. You cannot undo it.', 'Wipe account',
      () => act(wipe, { userId: user.id }, 'The names are removed.')), { ...settings, tone: 'danger' }),
    isAdmin(context.me) && button('Delete', () => confirmDialog(`Delete ${user.name}?`, 'This removes the account with its messages, reports, bans, mutes and appeals. You cannot undo it.', 'Delete account',
      () => act(deleteUser, { userId: user.id }, 'The account is deleted.')), { ...settings, tone: 'danger' }),
  )
}

export function users(context) {
  const search = input({ type: 'search', class: 'w-full max-w-sm', value: context.query.get('search') ?? '', oninput: () => context.refresh() })
  const matches = user => [user.name, user.gameName, user.discord].some(name => name?.toLowerCase().includes(search.value.trim().toLowerCase()))
  const announcements = () => {
    const off = context.state.settings.eventsMuted
    return row(el('p', {}, off ? 'Event announcements are muted for everyone.' : 'Event announcements are on.'),
      isAdmin(context.me) && button(off ? 'Unmute for everyone' : 'Mute for everyone', () => context.press(muteAllEvents, { muted: !off }, 'Saved.'), { small: true }))
  }
  const columns = [
    { label: 'User', cell: user => [userLink(context.state, user.id), user.discord && el('div', { class: 'text-sm text-muted' }, `@${user.discord}`)] },
    { label: 'In-game name', cell: user => user.gameName ?? muted('Unknown') },
    { label: 'Status', cell: user => isStaff(user) ? badge(user.role, 'active') : row(statusBadges(context.state, user)) },
    { label: 'Joined', cell: user => time(user.joinedAt, 'date') },
    { label: 'Actions', cell: user => memberActions(context, user) },
  ]
  return [
    heading('Users', 'Find a player, then mute, kick or ban the account. Staff accounts are protected.'),
    stack(context.live(announcements), field('Search by chat, game or Discord name', search),
      context.live(() => table(columns, context.state.users.filter(matches), 'No user has this name.'))),
  ]
}

function messageHistory(context, user) {
  const { state } = context
  const messages = state.messages.filter(({ userId }) => userId === user.id).reverse()
  return panel(el('h2', { class: 'mb-3 text-lg' }, 'Messages'), messages.length
    ? el('ul', { class: 'grid gap-2' }, messages.map(message => el('li', { class: 'flex flex-wrap gap-x-3' },
      muted(time(message.createdAt)), muted(find(state.channels, message.channelId)?.name), el('span', {}, message.text))))
    : muted('No messages.'))
}

function caseHistory({ state }, user) {
  const kinds = [['bans', 'Ban'], ['mutes', 'Mute']]
  const cases = kinds.flatMap(([list, label]) => state[list].filter(({ userId }) => userId === user.id).map(item => ({ ...item, list, label })))
    .sort((a, b) => b.createdAt - a.createdAt)
  const columns = [
    { label: 'Case', cell: ({ list, id, label, number }) => link(`/${list}/${id}`, `${label} #${number}`) },
    { label: 'Reason', cell: ({ reason }) => reason },
    { label: 'Status', cell: banBadge },
    { label: 'Evidence', cell: describeEvidence },
    { label: 'Date', cell: ({ createdAt }) => time(createdAt, 'date') },
  ]
  return panel(el('h2', { class: 'mb-3 text-lg' }, 'Bans and mutes'), cases.length ? table(columns, cases) : muted('None.'))
}

function ownAppeals({ state, me }) {
  return state.appeals.filter(({ userId }) => userId === me.id).map(appeal => panel(
    el('div', { class: 'mb-4 flex flex-wrap items-center justify-between gap-3' }, el('h2', { class: 'text-lg' }, `Your appeal #${appeal.number}`), appealBadge(state, appeal, me)),
    timeline(state, appeal, me)))
}

export function profile(context) {
  const { id, me } = context
  const isMine = id === me.id
  const canSee = isMine || isStaff(me)
  if (!canSee || !find(context.state.users, id)) return undefined
  const summary = () => {
    const user = find(context.state.users, id)
    const mute = activeMute(context.state, id)
    return panel(facts([
      ['Role', user.role], ['Status', isStaff(user) ? badge('OK', 'active') : row(statusBadges(context.state, user))],
      ['In-game name', user.gameName ?? 'Unknown'], ['Discord', user.discord ? `@${user.discord}` : 'Not linked'],
      ['Joined', time(user.joinedAt, 'date')],
      mute && ['Muted until', time(mute.until), `. ${mute.reason}`],
    ]), isStaff(me) && !isMine && el('div', { class: 'mt-4' }, memberActions({ ...context, me }, user)))
  }
  const user = find(context.state.users, id)
  return [
    heading(user.name, isMine ? 'This is what staff see about your account.' : null),
    stack(context.live(summary), isMine && ownAppeals(context), isStaff(me) && caseHistory(context, user), isStaff(me) && messageHistory(context, user)),
  ]
}
