import { deleteUser, kick, mute, muteAllEvents, muteEvents, unmute, wipe } from '../actions.js'
import { badge, button, confirmDialog, el, facts, field, formDialog, heading, input, link, muted, panel, row, select, stack, table, time } from '../dom.js'
import { appealBadge, banBadge, timeline, userLink } from '../parts.js'
import { activeBan, find, isAdmin, isKicked, isMuted, isStaff, MUTE_LENGTHS } from '../rules.js'

export function kickDialog(context, user) {
  const reason = input({ maxlength: 500 })
  formDialog(`Kick ${user.name}`, 'Kick', () => context.act(kick, { userId: user.id, reason: reason.value }, `${user.name} is kicked for 5 minutes.`),
    [el('p', {}, 'The player leaves the chat and can come back after 5 minutes.'), field('Reason', reason)])
}

export function muteDialog(context, user) {
  const length = select(MUTE_LENGTHS)
  const reason = input({ maxlength: 500 })
  formDialog(`Mute ${user.name}`, 'Mute', () =>
    context.act(mute, { userId: user.id, minutes: Number(length.value), reason: reason.value }, `${user.name} is muted.`),
  [field('Length', length), field('Reason', reason, 'The player sees this text.')])
}

function statusBadges(state, user) {
  const ban = activeBan(state, user.id)
  const badges = [
    ban && banBadge(ban), isMuted(user) && badge('Muted', 'warning'), isKicked(user) && badge('Kicked', 'warning'),
    user.eventsMuted && badge('Announcements muted', 'warning'),
  ].filter(Boolean)
  return badges.length ? badges : badge('OK', 'active')
}

export function memberActions(context, user) {
  if (isStaff(user)) return muted('Protected')
  const { state, act, press } = context
  const ban = activeBan(state, user.id)
  const settings = { small: true, subject: user.name }
  const lengths = isMuted(user)
    ? button('Unmute', () => press(unmute, { userId: user.id }, `${user.name} can write again.`), settings)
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
    isAdmin(context.me) && button('Delete', () => confirmDialog(`Delete ${user.name}?`, 'This removes the account with its messages, reports, bans and appeals. You cannot undo it.', 'Delete account',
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

function caseHistory(context, user) {
  const { state } = context
  const bans = state.bans.filter(({ userId }) => userId === user.id)
  const columns = [
    { label: 'Ban', cell: ban => link(`/bans/${ban.id}`, `#${ban.number}`) },
    { label: 'Category', cell: ban => ban.category },
    { label: 'Status', cell: ban => banBadge(ban) },
    { label: 'Date', cell: ban => time(ban.createdAt, 'date') },
  ]
  return panel(el('h2', { class: 'mb-3 text-lg' }, 'Bans'), bans.length ? table(columns, bans) : muted('No bans.'))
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
    return panel(facts([
      ['Role', user.role], ['Status', isStaff(user) ? badge('OK', 'active') : row(statusBadges(context.state, user))],
      ['In-game name', user.gameName ?? 'Unknown'], ['Discord', user.discord ? `@${user.discord}` : 'Not linked'],
      ['Joined', time(user.joinedAt, 'date')],
      isMuted(user) && ['Muted until', time(user.mutedUntil), `. ${user.muteReason}`],
    ]), isStaff(me) && !isMine && el('div', { class: 'mt-4' }, memberActions({ ...context, me }, user)))
  }
  const user = find(context.state.users, id)
  return [
    heading(user.name, isMine ? 'This is what staff see about your account.' : null),
    stack(context.live(summary), isMine && ownAppeals(context), isStaff(me) && caseHistory(context, user), isStaff(me) && messageHistory(context, user)),
  ]
}
