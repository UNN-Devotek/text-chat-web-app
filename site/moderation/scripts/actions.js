import { checkMessage, isValidPattern, muteLength } from './automod.js'
import {
  activeBan, activeMute, APPEAL_LENGTH, appealBlock, BAN_CATEGORIES, canSeeEvidence, chatLine, DAY, decisionBlock, find, isActive, isAdmin, isPending, isStaff,
  MINUTE, nameOf, requireThat,
} from './rules.js'

const KICK_LENGTH = 5 * MINUTE
const LONGEST_MUTE = 30 * DAY
const KEPT = { messages: 200, violations: 200, audit: 400 }

export const newId = () => crypto.randomUUID()

const needStaff = actor => requireThat(isStaff(actor), 'Only staff can do this.')
const needAdmin = actor => requireThat(isAdmin(actor), 'Only admins and owners can do this.')

function needText(text, message, longest = 4000) {
  const clean = text?.trim() ?? ''
  requireThat(clean, message)
  requireThat(clean.length <= longest, `Use at most ${longest} characters.`)
  return clean
}

function log(state, actor, action, target, reason = '', now = Date.now()) {
  state.audit.unshift({ id: newId(), createdAt: now, actorId: actor?.id ?? null, action, target, reason })
  state.audit.length = Math.min(state.audit.length, KEPT.audit)
}

const needEvidence = evidence => requireThat(evidence.length, 'Add at least one piece of evidence, as text or as a picture.')
const stamp = (evidence, now) => evidence.map(item => ({ id: newId(), createdAt: now, ...item }))

function target(state, actor, userId) {
  needStaff(actor)
  const user = find(state.users, userId)
  requireThat(user, 'Pick a player first.')
  requireThat(!isStaff(user), 'Staff accounts are protected.')
  return user
}

// Players

export function kick(state, actor, { userId, reason }, now = Date.now()) {
  const user = target(state, actor, userId)
  const clean = needText(reason, 'Enter a reason.', 500)
  user.kickedUntil = now + KICK_LENGTH
  log(state, actor, 'kick', user.name, clean, now)
}

function createMute(state, actor, { userId, length, reason, evidence }, now) {
  const entry = {
    id: newId(), number: state.counters.mute++, userId, byId: actor?.id ?? null, reason, createdAt: now, until: now + Math.min(length, LONGEST_MUTE),
    reversedAt: null, reversedById: null, reverseReason: null, evidence: stamp(evidence, now),
  }
  state.mutes.unshift(entry)
  log(state, actor, actor ? 'mute' : 'automatic mute', nameOf(state, userId), reason, now)
  return entry
}

export function mute(state, actor, { userId, minutes, reason, evidence }, now = Date.now()) {
  const user = target(state, actor, userId)
  requireThat(!activeMute(state, userId, now), `${user.name} is already muted.`)
  const clean = needText(reason, 'Enter a reason.', 500)
  needEvidence(evidence)
  return createMute(state, actor, { userId, length: minutes * MINUTE, reason: clean, evidence }, now)
}

export function unmute(state, actor, { muteId, reason }, now = Date.now()) {
  needStaff(actor)
  const entry = find(state.mutes, muteId)
  requireThat(isActive(entry, now), 'This mute has already ended.')
  const clean = needText(reason, 'Enter a reason.', 500)
  Object.assign(entry, { reversedAt: now, reversedById: actor.id, reverseReason: clean })
  log(state, actor, 'unmute', nameOf(state, entry.userId), clean, now)
}

/** `list` is "bans" or "mutes". */
export function addEvidence(state, actor, { list, id, evidence }, now = Date.now()) {
  const entry = find(state[list], id)
  requireThat(canSeeEvidence(actor, entry), 'Only admins and the person who issued this can add evidence.')
  needEvidence(evidence)
  entry.evidence.push(...stamp(evidence, now))
  log(state, actor, 'add evidence', `${list === 'bans' ? 'Ban' : 'Mute'} #${entry.number}`, '', now)
}

export function muteEvents(state, actor, { userId, muted }) {
  const user = target(state, actor, userId)
  user.eventsMuted = muted
  log(state, actor, muted ? 'mute announcements' : 'unmute announcements', user.name)
}

export function muteAllEvents(state, actor, { muted }) {
  needAdmin(actor)
  state.settings.eventsMuted = muted
  log(state, actor, muted ? 'mute announcements' : 'unmute announcements', 'Everyone')
}

export function wipe(state, actor, { userId }) {
  const user = target(state, actor, userId)
  needAdmin(actor)
  log(state, actor, 'wipe', user.name)
  Object.assign(user, { name: `Wiped player ${user.id.slice(-2)}`, gameName: null, discord: null })
}

export function deleteUser(state, actor, { userId }) {
  const user = target(state, actor, userId)
  needAdmin(actor)
  const mine = item => item.userId === userId
  for (const list of ['messages', 'reports', 'applications', 'appeals', 'violations', 'bans', 'mutes']) state[list] = state[list].filter(item => !mine(item))
  state.users = state.users.filter(({ id }) => id !== userId)
  log(state, actor, 'delete account', user.name)
}

// Bans

export function ban(state, actor, { userId, category, reason, days, evidence }, now = Date.now()) {
  const user = target(state, actor, userId)
  requireThat(!activeBan(state, userId, now), `${user.name} is already banned.`)
  requireThat(BAN_CATEGORIES.includes(category), 'Pick a category.')
  const clean = needText(reason, 'Enter a reason.')
  requireThat(days === null || (Number.isInteger(days) && days >= 1 && days <= 3650), 'Enter 1 to 3650 days, or pick a permanent ban.')
  needEvidence(evidence)
  const entry = {
    id: newId(), number: state.counters.ban++, userId, category, reason: clean, createdAt: now, byId: actor.id,
    until: days === null ? null : now + days * DAY, reversedAt: null, reversedById: null, reverseReason: null,
    evidence: stamp(evidence, now),
  }
  state.bans.unshift(entry)
  log(state, actor, 'ban', user.name, clean, now)
  return entry
}

function lift(state, actor, entry, reason, now) {
  Object.assign(entry, { reversedAt: now, reversedById: actor.id, reverseReason: reason })
  log(state, actor, 'unban', nameOf(state, entry.userId), reason, now)
}

export function reverseBan(state, actor, { banId, reason }, now = Date.now()) {
  needStaff(actor)
  const entry = find(state.bans, banId)
  requireThat(isActive(entry, now), 'This ban has already ended.')
  lift(state, actor, entry, needText(reason, 'Enter a reason.', 500), now)
}

// Appeals

function ownAppeal(state, actor, appealId, now) {
  const appeal = find(state.appeals, appealId)
  requireThat(appeal.userId === actor.id && isPending(state, appeal, now), 'This appeal is closed.')
  return appeal
}

function staffAppeal(state, actor, appealId, now) {
  needStaff(actor)
  const appeal = find(state.appeals, appealId)
  requireThat(isPending(state, appeal, now), 'This appeal is closed.')
  return appeal
}

const addEntry = (appeal, actor, kind, text, now) => appeal.entries.push({ id: newId(), kind, byId: actor.id, text, createdAt: now })

export function submitAppeal(state, actor, { banId, statement, pictures = [] }, now = Date.now()) {
  const entry = find(state.bans, banId)
  requireThat(entry?.userId === actor.id, 'You can only appeal your own ban.')
  const block = appealBlock(state, entry, now)
  requireThat(!block, block)
  const text = needText(statement, 'Explain why the ban should change.', APPEAL_LENGTH.max)
  requireThat(text.length >= APPEAL_LENGTH.min, `Write at least ${APPEAL_LENGTH.min} characters.`)
  const appeal = {
    id: newId(), number: state.counters.appeal++, banId, userId: actor.id, createdAt: now, statement: text, pictures,
    assigneeId: null, status: 'open', entries: [], decision: null,
  }
  state.appeals.unshift(appeal)
  log(state, actor, 'appeal', `Appeal #${appeal.number}`, '', now)
  return appeal
}

export function replyToAppeal(state, actor, { appealId, text }, now = Date.now()) {
  const appeal = ownAppeal(state, actor, appealId, now)
  addEntry(appeal, actor, 'message', needText(text, 'Enter a message.', APPEAL_LENGTH.max), now)
  appeal.status = 'open'
}

export function withdrawAppeal(state, actor, { appealId }, now = Date.now()) {
  const appeal = ownAppeal(state, actor, appealId, now)
  appeal.status = 'withdrawn'
  log(state, actor, 'withdraw appeal', `Appeal #${appeal.number}`, '', now)
}

export function assignAppeal(state, actor, { appealId, assigneeId }, now = Date.now()) {
  const appeal = staffAppeal(state, actor, appealId, now)
  requireThat(!assigneeId || isStaff(find(state.users, assigneeId)), 'Only staff can review an appeal.')
  appeal.assigneeId = assigneeId || null
  log(state, actor, 'assign appeal', `Appeal #${appeal.number}`, assigneeId ? `To ${nameOf(state, assigneeId)}` : 'To nobody', now)
}

export function askPlayer(state, actor, { appealId, text }, now = Date.now()) {
  const appeal = staffAppeal(state, actor, appealId, now)
  addEntry(appeal, actor, 'message', needText(text, 'Enter a message.', APPEAL_LENGTH.max), now)
  appeal.status = 'waiting'
  log(state, actor, 'ask player', `Appeal #${appeal.number}`, '', now)
}

export function addNote(state, actor, { appealId, text }, now = Date.now()) {
  addEntry(staffAppeal(state, actor, appealId, now), actor, 'note', needText(text, 'Enter a note.', APPEAL_LENGTH.max), now)
}

const OUTCOMES = {
  accepted: (state, actor, appeal, entry, input, now) => lift(state, actor, entry, `Appeal #${appeal.number} accepted`, now),
  reduced: (state, actor, appeal, entry, { days }, now) => {
    requireThat(Number.isInteger(days) && days >= 1 && days <= 3650, 'Enter 1 to 3650 days.')
    const until = now + days * DAY
    requireThat(!entry.until || until < entry.until, 'The new end must be earlier than the current end.')
    entry.until = until
  },
  denied: () => {},
}

export function decideAppeal(state, actor, { appealId, outcome, reason, days, retry }, now = Date.now()) {
  const appeal = find(state.appeals, appealId)
  const block = decisionBlock(state, actor, appeal, now)
  requireThat(!block, block)
  requireThat(Object.hasOwn(OUTCOMES, outcome), 'Pick a decision.')
  const clean = needText(reason, 'Explain the decision to the player.', APPEAL_LENGTH.max)
  const entry = find(state.bans, appeal.banId)
  OUTCOMES[outcome](state, actor, appeal, entry, { days }, now)
  appeal.status = outcome
  appeal.decision = {
    byId: actor.id, createdAt: now, reason: clean, until: outcome === 'reduced' ? entry.until : null,
    retryAt: outcome === 'accepted' || retry === 'never' ? null : now + Number(retry) * DAY,
  }
  log(state, actor, `appeal ${outcome}`, `Appeal #${appeal.number}`, clean, now)
}

// Reports and applications

export function submitReport(state, actor, { type, text, involved, pictures = [] }, now = Date.now()) {
  const report = {
    id: newId(), number: state.counters.report++, type, userId: actor.id, text: needText(text, 'Describe what happened.', 2000),
    involved: (involved ?? '').slice(0, 500).trim(), pictures, status: 'open', createdAt: now,
  }
  state.reports.unshift(report)
  return report
}

export function setReportStatus(state, actor, { reportId, status }) {
  needStaff(actor)
  const report = find(state.reports, reportId)
  report.status = status
  log(state, actor, `report ${status}`, `Report #${report.number}`)
}

export function apply(state, actor, { answers }, now = Date.now()) {
  requireThat(!state.applications.some(item => item.userId === actor.id && item.status === 'pending'), 'You already have a pending application.')
  const missing = state.applyFields.find(({ key, required }) => required && !answers[key]?.trim())
  requireThat(!missing, `Fill in "${missing?.label}".`)
  state.applications.unshift({
    id: newId(), userId: actor.id, status: 'pending', notes: '', createdAt: now,
    answers: state.applyFields.map(({ key, label }) => ({ label, text: answers[key]?.trim() ?? '' })),
  })
}

export function reviewApplication(state, actor, { applicationId, status, notes }) {
  needStaff(actor)
  const application = find(state.applications, applicationId)
  if (status !== application.status) log(state, actor, `application ${status}`, nameOf(state, application.userId))
  Object.assign(application, { status, notes: notes.slice(0, 2000) })
}

// Chat

export function deleteMessage(state, actor, { messageId, reason }) {
  needStaff(actor)
  const message = find(state.messages, messageId)
  requireThat(message, 'This message is already gone.')
  state.messages = state.messages.filter(({ id }) => id !== messageId)
  log(state, actor, 'delete message', nameOf(state, message.userId), reason?.trim() || message.text)
}

/** Runs a new chat message through the automatic moderation. */
export function receiveMessage(state, { userId, channelId, text, scores }, now = Date.now()) {
  const user = find(state.users, userId)
  if (!user || !find(state.channels, channelId) || activeBan(state, userId, now) || activeMute(state, userId, now)) return
  const message = { id: newId(), userId, channelId, text, scores, createdAt: now }
  const violations = checkMessage(state, message)
  state.violations.unshift(...violations.map(violation => ({ id: newId(), createdAt: now, userId, channelId, text, scores, ...violation })))
  const [strictest] = violations.toSorted((a, b) => muteLength(b) - muteLength(a))
  if (strictest && muteLength(strictest) && !isStaff(user)) {
    createMute(state, null, { userId, length: muteLength(strictest), reason: `Broke the rule "${strictest.rule}"`, evidence: [{ type: 'text', text: chatLine(state, message) }] }, now)
  }
  if (!violations.some(({ actions }) => actions.includes('block'))) state.messages.push(message)
  state.messages = state.messages.slice(-KEPT.messages)
  state.violations.length = Math.min(state.violations.length, KEPT.violations)
}

// Lists that staff edit

const EDITORS = { channels: needAdmin, commands: needAdmin, rules: needAdmin, words: needAdmin, names: needAdmin, embeds: needStaff, panels: needStaff }
const LABELS = { channels: 'channel', commands: 'command', rules: 'rule', words: 'word filter', names: 'blocked name', embeds: 'embed', panels: 'role panel' }
const titleOf = item => item.name ?? item.trigger ?? item.phrase ?? item.pattern ?? ''

const CHECKS = {
  channels: ({ name }) => needText(name, 'Enter a name.', 40),
  commands: ({ trigger, description }) => {
    requireThat(/^\/[\w-]+$/.test(trigger), 'A command starts with / and has letters, numbers or hyphens.')
    needText(description, 'Enter a description.', 200)
  },
  rules: ({ name, actions, expressions = [] }) => {
    needText(name, 'Enter a name.', 80)
    requireThat(actions.length, 'Pick at least one action.')
    requireThat(expressions.every(isValidPattern), 'One of the patterns is not a valid regular expression.')
  },
  words: ({ phrase, regex }) => {
    needText(phrase, 'Enter a phrase.', 200)
    requireThat(!regex || isValidPattern(phrase), 'This is not a valid regular expression.')
  },
  names: ({ pattern, match }) => {
    needText(pattern, 'Enter a name.', 100)
    requireThat(match !== 'regex' || isValidPattern(pattern), 'This is not a valid regular expression.')
  },
  embeds: ({ name }) => needText(name, 'Enter a template name.', 100),
  panels: () => {},
}

/** Adds the item, or changes it when it has the ID of an existing one. */
export function saveItem(state, actor, { list, item }, now = Date.now()) {
  EDITORS[list](actor)
  CHECKS[list](item)
  const existing = find(state[list], item.id)
  if (existing) Object.assign(existing, item)
  else state[list].push({ ...item, id: newId(), createdAt: now })
  log(state, actor, `${existing ? 'edit' : 'add'} ${LABELS[list]}`, titleOf(item), '', now)
}

export function removeItem(state, actor, { list, id }) {
  EDITORS[list](actor)
  const item = find(state[list], id)
  state[list] = state[list].filter(entry => entry.id !== id && entry.parentId !== id)
  if (list === 'channels') state.messages = state.messages.filter(({ channelId }) => find(state.channels, channelId))
  log(state, actor, `delete ${LABELS[list]}`, titleOf(item))
}

/** Moderators can turn a rule on or off, but not change it. */
export function switchRule(state, actor, { id, enabled }) {
  needStaff(actor)
  const rule = find(state.rules, id)
  rule.enabled = enabled
  log(state, actor, enabled ? 'turn on rule' : 'turn off rule', rule.name)
}

export function saveSettings(state, actor, { settings, name }) {
  needAdmin(actor)
  Object.assign(state.settings, settings)
  log(state, actor, 'change settings', name)
}

export function saveApplyFields(state, actor, { fields }) {
  needAdmin(actor)
  requireThat(fields.length && fields.every(({ label }) => label.trim()), 'Every question needs a label.')
  state.applyFields = fields
  log(state, actor, 'edit command', '/apply')
}
