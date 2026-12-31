import { DAY, find } from './rules.js'

export const TRIGGERS = {
  keyword: 'Keyword', preset: 'Word list', mentions: 'Mention spam', link: 'Link', spam: 'Spam',
}
export const ACTIONS = { block: 'Block', alert: 'Alert staff', timeout: 'Time out', mute: 'Mute' }
export const PRESETS = {
  profanity: ['damn', 'crap', 'bloody hell'],
  insults: ['idiot', 'moron', 'loser'],
  scams: ['free caps', 'cheap caps', 'caps for cash'],
}

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const wholeWord = phrase => new RegExp(`(?<!\\w)${escape(phrase)}(?!\\w)`, 'i')
const firstMatch = (patterns, text) => patterns.map(pattern => pattern.exec(text)?.[0]).find(Boolean) ?? null
const lines = value => value ?? []

export function isValidPattern(source) {
  try {
    new RegExp(source, 'i')
    return true
  } catch {
    return false
  }
}

function matchWords(rule, text, words, expressions = []) {
  if (lines(rule.allowed).some(phrase => wholeWord(phrase).test(text))) return null
  return firstMatch([...words.map(wholeWord), ...expressions.map(source => new RegExp(source, 'i'))], text)
}

function matchLink(rule, text) {
  const domains = [...text.matchAll(/(?:https?:\/\/)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?=[/\s]|$)/gi)].map(match => match[1].toLowerCase())
  const allowed = domain => lines(rule.allowed).some(entry => domain === entry || domain.endsWith(`.${entry}`))
  return domains.find(domain => !allowed(domain)) ?? null
}

function matchSpam(state, message) {
  const { spamLimit, spamSeconds } = state.settings
  const recent = state.messages.filter(({ userId, createdAt }) =>
    userId === message.userId && createdAt > message.createdAt - spamSeconds * 1000)
  return recent.length >= spamLimit ? `${recent.length + 1} messages` : null
}

const MATCHERS = {
  keyword: (state, rule, { text }) => matchWords(rule, text, lines(rule.keywords), lines(rule.expressions)),
  preset: (state, rule, { text }) => matchWords(rule, text, lines(rule.presets).flatMap(name => PRESETS[name])),
  mentions: (state, rule, { text }) => {
    const count = text.match(/@\w+/g)?.length ?? 0
    return count > rule.limit ? `${count} mentions` : null
  },
  link: (state, rule, { text }) => matchLink(rule, text),
  spam: (state, rule, message) => matchSpam(state, message),
}

function isExempt(state, rule, { channelId, userId }) {
  const roles = find(state.users, userId)?.discordRoles ?? []
  return rule.exemptChannels.includes(channelId) || roles.some(role => rule.exemptRoles.includes(role))
}

function checkRule(state, rule, message) {
  if (!rule.enabled || isExempt(state, rule, message)) return null
  const matched = MATCHERS[rule.trigger](state, rule, message)
  if (!matched) return null
  return { rule: rule.name, trigger: rule.trigger, matched, actions: rule.actions, timeoutSeconds: rule.timeoutSeconds }
}

function checkWord(word, message) {
  const matched = firstMatch([word.regex ? new RegExp(word.phrase, 'i') : wholeWord(word.phrase)], message.text)
  return matched && { rule: 'Word filter', trigger: 'keyword', matched, actions: [word.test ? 'log only' : 'block'] }
}

/** Returns every rule that the message breaks. */
export function checkMessage(state, message) {
  return [
    ...state.words.map(word => checkWord(word, message)),
    ...state.rules.map(rule => checkRule(state, rule, message)),
  ].filter(Boolean)
}

export const muteLength = ({ actions, timeoutSeconds }) =>
  actions.includes('mute') ? DAY : actions.includes('timeout') ? timeoutSeconds * 1000 : 0
