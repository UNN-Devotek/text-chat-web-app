export const MINUTE = 60_000
export const DAY = 86_400_000

export const BAN_CATEGORIES = ['Harassment', 'Hate speech', 'Spam', 'Cheating', 'Adult content', 'Threats', 'Doxxing', 'Other']
export const MUTE_LENGTHS = [['60', '1 hour'], ['360', '6 hours'], ['1440', '24 hours'], ['10080', '7 days'], ['43200', '30 days']]
export const RETRY_CHOICES = [['30', 'After 30 days'], ['90', 'After 90 days'], ['never', 'Never, this decision is final']]
export const APPEAL_LENGTH = { min: 30, max: 2000 }

export class RuleError extends Error {}

export function requireThat(condition, message) {
  if (!condition) throw new RuleError(message)
}

export const isAdmin = user => ['owner', 'admin'].includes(user?.role)
export const isStaff = user => isAdmin(user) || user?.role === 'moderator'

export const find = (list, id) => list.find(item => item.id === id)
export const nameOf = (state, userId) => userId ? find(state.users, userId)?.name ?? 'Deleted account' : 'System'

/** Works for bans and mutes. They end by themselves, so the state depends on the time. */
export function banStatus(ban, now = Date.now()) {
  if (ban.reversedAt) return 'reversed'
  if (ban.until && ban.until <= now) return 'expired'
  return ban.until ? 'temporary' : 'permanent'
}

export const isActive = (ban, now) => ['temporary', 'permanent'].includes(banStatus(ban, now))
export const activeBan = (state, userId, now) => state.bans.find(ban => ban.userId === userId && isActive(ban, now))
export const activeMute = (state, userId, now) => state.mutes.find(mute => mute.userId === userId && isActive(mute, now))
export const isKicked = (user, now = Date.now()) => user.kickedUntil > now

/** Moderators see only the evidence of the bans and mutes that they or the filters issued. */
export const canSeeEvidence = (actor, item) => isAdmin(actor) || (isStaff(actor) && [actor.id, null].includes(item.byId))

export const chatLine = (state, { channelId, userId, text }) => `[${find(state.channels, channelId)?.name ?? 'Chat'}] ${nameOf(state, userId)}: ${text}`

/** An appeal without a decision closes when its ban ends in another way. */
export function appealStatus(state, appeal, now = Date.now()) {
  const undecided = ['open', 'waiting'].includes(appeal.status)
  return undecided && !isActive(find(state.bans, appeal.banId), now) ? 'closed' : appeal.status
}

export const isPending = (state, appeal, now) => ['open', 'waiting'].includes(appealStatus(state, appeal, now))

/** Returns the reason why the person cannot decide, or null. */
export function decisionBlock(state, actor, appeal, now) {
  if (!isPending(state, appeal, now)) return 'This appeal is closed.'
  if (!isAdmin(actor)) return 'Admins and owners decide appeals. You can add notes and ask the player questions.'
  if (find(state.bans, appeal.banId).byId === actor.id) return 'You issued this ban, so another admin must decide the appeal.'
  return null
}

/** Returns the reason why the player cannot appeal the ban, or null. */
export function appealBlock(state, ban, now = Date.now()) {
  if (!isActive(ban, now)) return 'This ban has ended.'
  const latest = state.appeals.filter(appeal => appeal.banId === ban.id).sort((a, b) => b.createdAt - a.createdAt)[0]
  if (!latest || latest.status === 'withdrawn') return null
  if (isPending(state, latest, now)) return 'You already have an open appeal.'
  if (!latest.decision.retryAt) return 'The decision on this ban is final.'
  return latest.decision.retryAt > now ? 'You cannot appeal again yet.' : null
}
