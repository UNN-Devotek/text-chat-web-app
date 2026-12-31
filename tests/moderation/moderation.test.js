import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as actions from '../../site/moderation/scripts/actions.js'
import { checkMessage } from '../../site/moderation/scripts/automod.js'
import { activeBan, activeMute, appealBlock, appealStatus, canSeeEvidence, DAY, decisionBlock, find } from '../../site/moderation/scripts/rules.js'
import { SCRIPT, seed } from '../../site/moderation/scripts/seed.js'

const NOW = 1_800_000_000_000
const STATEMENT = 'I was not at the computer when this happened, please check the log.'
const setup = () => {
  const state = seed(NOW)
  const user = name => state.users.find(item => item.name === name)
  return { state, user, owner: user('OvercastIda'), admin: user('RustyAlmanac'), moderator: user('PaperLantern'), player: user('DustyHarlan') }
}
const banInput = userId => ({ userId, category: 'Spam', reason: 'Flood', days: 7, evidence: [{ type: 'text', text: 'log' }] })

test('the invented data refers only to entries that exist', () => {
  const { state } = setup()
  for (const list of ['messages', 'reports', 'applications', 'bans', 'mutes', 'appeals', 'violations']) {
    for (const { id, userId } of state[list]) assert.ok(find(state.users, userId), `${list} ${id}`)
  }
  state.appeals.forEach(({ banId, userId }) => assert.equal(find(state.bans, banId).userId, userId))
  SCRIPT.forEach(({ userId, channelId }) => assert.ok(find(state.users, userId) && find(state.channels, channelId)))
})

test('staff cannot be moderated and players cannot moderate', () => {
  const { state, admin, moderator, player } = setup()
  assert.throws(() => actions.ban(state, admin, banInput(moderator.id), NOW), /protected/)
  assert.throws(() => actions.kick(state, player, { userId: moderator.id, reason: 'x' }, NOW), /Only staff/)
  assert.throws(() => actions.deleteUser(state, moderator, { userId: player.id }), /Only admins/)
})

test('a ban needs evidence and only one can be active', () => {
  const { state, moderator, player } = setup()
  assert.throws(() => actions.ban(state, moderator, { ...banInput(player.id), evidence: [] }, NOW), /evidence/)
  actions.ban(state, moderator, banInput(player.id), NOW)
  assert.throws(() => actions.ban(state, moderator, banInput(player.id), NOW), /already banned/)
  assert.equal(activeBan(state, player.id, NOW + 8 * DAY), undefined)
})

test('a mute needs evidence, ends by itself and keeps its record', () => {
  const { state, moderator, player } = setup()
  const input = { userId: player.id, minutes: 60, reason: 'Flood', evidence: [{ type: 'text', text: 'log' }] }
  assert.throws(() => actions.mute(state, moderator, { ...input, evidence: [] }, NOW), /evidence/)
  const mute = actions.mute(state, moderator, input, NOW)
  assert.throws(() => actions.mute(state, moderator, input, NOW), /already muted/)
  assert.equal(activeMute(state, player.id, NOW + DAY), undefined)
  actions.unmute(state, moderator, { muteId: mute.id, reason: 'Sorry' }, NOW)
  assert.equal(activeMute(state, player.id, NOW), undefined)
  assert.equal(state.mutes[0].evidence.length, 1)
})

test('only people who can see the evidence can add to it', () => {
  const { state, admin, moderator } = setup()
  const add = actor => actions.addEvidence(state, actor, { list: 'mutes', id: 't1', evidence: [{ type: 'text', text: 'more' }] }, NOW)
  assert.throws(() => add(moderator), /Only admins/)
  add(admin)
  assert.equal(find(state.mutes, 't1').evidence.length, 3)
})

test('moderators see only the evidence of their own bans', () => {
  const { state, admin, moderator, player } = setup()
  const [own, other] = [find(state.bans, 'b1'), find(state.bans, 'b2')]
  assert.deepEqual([moderator, admin, player].map(user => canSeeEvidence(user, own)), [true, true, false])
  assert.equal(canSeeEvidence(moderator, other), false)
})

test('an accepted appeal removes the ban, also after a question', () => {
  const { state, owner, moderator, player } = setup()
  const ban = actions.ban(state, moderator, banInput(player.id), NOW)
  const appeal = actions.submitAppeal(state, player, { banId: ban.id, statement: STATEMENT }, NOW)
  assert.match(appealBlock(state, ban, NOW), /open appeal/)
  actions.askPlayer(state, moderator, { appealId: appeal.id, text: 'When was that?' }, NOW)
  assert.equal(appeal.status, 'waiting')
  actions.replyToAppeal(state, player, { appealId: appeal.id, text: 'On Friday' }, NOW)
  assert.equal(appeal.status, 'open')
  actions.decideAppeal(state, owner, { appealId: appeal.id, outcome: 'accepted', reason: 'Confirmed' }, NOW)
  assert.equal(activeBan(state, player.id, NOW), undefined)
  assert.throws(() => actions.decideAppeal(state, owner, { appealId: appeal.id, outcome: 'denied', reason: 'x', retry: '30' }, NOW), /closed/)
})

test('moderators and the person who issued the ban cannot decide the appeal', () => {
  const { state, owner, admin, moderator } = setup()
  const appeal = find(state.appeals, 'a2')
  assert.match(decisionBlock(state, moderator, appeal, NOW), /Admins and owners/)
  assert.match(decisionBlock(state, admin, appeal, NOW), /You issued/)
  assert.equal(decisionBlock(state, owner, appeal, NOW), null)
})

test('a shortened ban must end earlier than before', () => {
  const { state, owner } = setup()
  const decide = days => actions.decideAppeal(state, owner, { appealId: 'a2', outcome: 'reduced', days, reason: 'First case', retry: '30' }, NOW)
  assert.throws(() => decide(60), /earlier/)
  assert.equal(find(state.appeals, 'a2').status, 'waiting')
  decide(3)
  assert.equal(find(state.bans, 'b2').until, NOW + 3 * DAY)
})

test('a denied appeal opens again after the wait, or never', () => {
  const { state, owner } = setup()
  const ban = find(state.bans, 'b1')
  const appeal = find(state.appeals, 'a1')
  actions.decideAppeal(state, owner, { appealId: appeal.id, outcome: 'denied', reason: 'No proof', retry: '30' }, NOW)
  assert.match(appealBlock(state, ban, NOW + 29 * DAY), /yet/)
  assert.equal(appealBlock(state, ban, NOW + 31 * DAY), null)
  appeal.decision.retryAt = null
  assert.match(appealBlock(state, ban, NOW + 900 * DAY), /final/)
})

test('an open appeal closes when its ban ends', () => {
  const { state, owner } = setup()
  const appeal = find(state.appeals, 'a1')
  actions.reverseBan(state, owner, { banId: 'b1', reason: 'Mistake' }, NOW)
  assert.equal(appealStatus(state, appeal, NOW), 'closed')
  assert.equal(appealStatus(state, find(state.appeals, 'a2'), NOW + 60 * DAY), 'closed')
})

test('players can only appeal their own ban', () => {
  const { state, player } = setup()
  assert.throws(() => actions.submitAppeal(state, player, { banId: 'b3', statement: STATEMENT }, NOW), /own ban/)
})

const matched = (state, text, more) => checkMessage(state, { userId: 'u05', channelId: 'c1', text, createdAt: NOW, ...more }).map(({ rule }) => rule)

test('the filters match words, links and mentions, but not allowed or partial ones', () => {
  const { state } = setup()
  assert.deepEqual(matched(state, 'Free caps at my camp'), ['Caps sellers'])
  assert.deepEqual(matched(state, 'see evil-fo76.chat now'), ['Unknown links'])
  assert.deepEqual(matched(state, 'see www.fo76.chat. I am back.Soon'), ['Unknown links'])
  assert.deepEqual(matched(state, 'see www.fo76.chat/help'), [])
  assert.deepEqual(matched(state, '@a @b @c @d @e'), ['Mention spam'])
  assert.deepEqual(matched(state, 'my passwords'), [])
  assert.deepEqual(matched(state, 'my password'), ['Account phishing'])
  assert.deepEqual(matched(state, 'my password', { channelId: 'c5' }), [])
  assert.deepEqual(matched(state, 'see evil.example', { userId: 'u06' }), [])
})

test('the classifier only logs in test mode and replaces the word lists when it enforces', () => {
  const { state } = setup()
  const insult = { userId: 'u05', channelId: 'c1', text: 'x', scores: { harassment: 0.97 }, createdAt: NOW }
  assert.deepEqual(checkMessage(state, insult)[0].actions, ['log only'])
  state.settings.ai.mode = 'enforce'
  assert.deepEqual(checkMessage(state, insult)[0].actions, ['block', 'alert'])
  assert.deepEqual(matched(state, 'free caps'), [])
})

test('a blocked message does not reach the chat and can mute its sender', () => {
  const { state, player } = setup()
  const before = state.messages.length
  actions.receiveMessage(state, { userId: player.id, channelId: 'c2', text: 'free caps' }, NOW)
  assert.equal(state.messages.length, before)
  const mute = activeMute(state, player.id, NOW)
  assert.equal(mute.evidence[0].text, '[Trade] DustyHarlan: free caps')
  assert.equal(mute.byId, null)
  actions.receiveMessage(state, { userId: player.id, channelId: 'c2', text: 'hello' }, NOW)
  assert.equal(state.messages.length, before)
})

test('moderators can switch a rule but not edit lists or settings', () => {
  const { state, moderator } = setup()
  actions.switchRule(state, moderator, { id: 'k1', enabled: false })
  assert.equal(find(state.rules, 'k1').enabled, false)
  for (const list of ['rules', 'words', 'channels', 'commands', 'names']) {
    assert.throws(() => actions.removeItem(state, moderator, { list, id: state[list][0].id }), /Only admins/, list)
  }
  assert.throws(() => actions.saveSettings(state, moderator, { settings: {}, name: 'Spam' }), /Only admins/)
})
