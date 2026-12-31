import { badge, el, formatTime, link, muted, panel, time } from './dom.js'
import { fileCards } from './pictures.js'
import { appealStatus, banStatus, DAY, find, isStaff, nameOf } from './rules.js'

export const userLink = (state, userId) => {
  const user = find(state.users, userId)
  return user ? link(`/users/${user.id}`, user.name) : muted(userId ? 'Deleted account' : 'System')
}

const BAN_STATUS = {
  permanent: () => ['Permanent', 'danger'],
  temporary: ban => [`Until ${formatTime(ban.until, ban.until - Date.now() < 2 * DAY ? 'full' : 'date')}`, 'warning'],
  expired: () => ['Ended', 'muted'],
  reversed: () => ['Removed', 'muted'],
}
export const banBadge = ban => badge(...BAN_STATUS[banStatus(ban)](ban))

const APPEAL_STATUS = {
  open: ['Needs review', 'warning'], waiting: ['Waiting for player', 'active'], accepted: ['Accepted', 'active'], reduced: ['Ban shortened', 'active'],
  denied: ['Denied', 'danger'], withdrawn: ['Withdrawn', 'muted'], closed: ['Ban ended', 'muted'],
}
const PLAYER_LABELS = { open: 'In review', waiting: 'Your answer is needed' }

export function appealBadge(state, appeal, viewer) {
  const status = appealStatus(state, appeal)
  const [label, tone] = APPEAL_STATUS[status]
  return badge(isStaff(viewer) ? label : PLAYER_LABELS[status] ?? label, tone)
}

/** Players do not learn which staff member wrote to them, and never see notes. */
export function timeline(state, appeal, viewer) {
  const isTeam = isStaff(viewer)
  const author = userId => isTeam || userId === viewer.id ? nameOf(state, userId) : 'Moderation team'
  const items = [
    { byId: appeal.userId, createdAt: appeal.createdAt, text: appeal.statement, pictures: appeal.pictures },
    ...appeal.entries.filter(({ kind }) => isTeam || kind === 'message'),
    appeal.decision && { ...appeal.decision, text: appeal.decision.reason, kind: 'decision' },
  ].filter(Boolean)
  const labels = { note: 'Staff note', decision: 'Decision' }
  return el('ol', { class: 'timeline' }, items.map(item => el('li', { 'data-kind': item.kind ?? 'message' },
    el('p', { class: 'mb-1 flex flex-wrap gap-x-3 text-sm text-muted' }, el('strong', { class: 'text-ink' }, author(item.byId)), labels[item.kind] && el('span', {}, labels[item.kind]), time(item.createdAt)),
    el('p', { class: 'whitespace-pre-wrap' }, item.text),
    item.pictures?.length > 0 && el('div', { class: 'mt-3' }, fileCards(state, item.pictures)))))
}

export function ownAppeals({ state, me }) {
  return state.appeals.filter(({ userId }) => userId === me.id).map(appeal => panel(
    el('div', { class: 'mb-4 flex flex-wrap items-center justify-between gap-3' }, el('h2', { class: 'text-lg' }, `Your appeal #${appeal.number}`), appealBadge(state, appeal, me)),
    timeline(state, appeal, me)))
}
