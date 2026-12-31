import { addNote, askPlayer, assignAppeal, decideAppeal } from '../actions.js'
import { area, button, el, field, form, formatTime, heading, input, link, muted, panel, radios, row, select, stack, table, time } from '../dom.js'
import { evidenceList } from '../evidence.js'
import { appealBadge, timeline, userLink } from '../parts.js'
import { APPEAL_LENGTH, decisionBlock, find, isPending, isStaff, nameOf, RETRY_CHOICES } from '../rules.js'
import { banFacts } from './bans.js'

export function outcomeText(appeal) {
  const { until, retryAt } = appeal.decision
  const retry = retryAt ? `The player can appeal again after ${formatTime(retryAt, 'date')}.` : 'This decision is final.'
  return { accepted: 'The ban is removed.', reduced: `The ban now ends on ${until && formatTime(until)}. ${retry}`, denied: `The ban stays. ${retry}` }[appeal.status]
}

const FILTERS = {
  pending: ['Open', (state, appeal) => isPending(state, appeal)],
  mine: ['Assigned to me', (state, appeal, me) => isPending(state, appeal) && appeal.assigneeId === me.id],
  done: ['Closed', (state, appeal) => !isPending(state, appeal)],
}

export function appeals(context) {
  let filter = 'pending'
  const columns = [
    { label: 'Appeal', cell: appeal => link(`/appeals/${appeal.id}`, `#${appeal.number}`) },
    { label: 'Player', cell: appeal => userLink(context.state, appeal.userId) },
    { label: 'Ban', cell: appeal => { const ban = find(context.state.bans, appeal.banId); return [link(`/bans/${ban.id}`, `#${ban.number}`), ` ${ban.category}`] } },
    { label: 'Statement', cell: appeal => el('p', { class: 'line-clamp-2 text-sm wrap-anywhere' }, appeal.statement) },
    { label: 'Status', cell: appeal => appealBadge(context.state, appeal, context.me) },
    { label: 'Reviewer', cell: appeal => appeal.assigneeId ? nameOf(context.state, appeal.assigneeId) : muted('Nobody') },
    { label: 'Received', cell: appeal => time(appeal.createdAt) },
  ]
  const count = key => context.state.appeals.filter(appeal => FILTERS[key][1](context.state, appeal, context.me)).length
  return [
    heading('Ban appeals', 'Banned players explain here why their ban should change. An admin who did not issue the ban decides.'),
    context.live(() => stack(
      el('div', { class: 'flex flex-wrap gap-2', role: 'group', 'aria-label': 'Filter' }, Object.entries(FILTERS).map(([key, [label]]) =>
        el('button', { type: 'button', class: 'tab', 'aria-pressed': String(key === filter), onclick: () => { filter = key; context.refresh() } }, `${label} (${count(key)})`))),
      table(columns, context.state.appeals.filter(appeal => FILTERS[filter][1](context.state, appeal, context.me)), 'No appeals here.'),
    )),
  ]
}

function reviewer(context, appeal) {
  const { state, me } = context
  const team = state.users.filter(isStaff).map(({ id, name }) => [id, name])
  const assign = assigneeId => context.press(assignAppeal, { appealId: appeal.id, assigneeId }, assigneeId ? `${nameOf(state, assigneeId)} reviews this appeal.` : 'Nobody reviews this appeal.')
  return row(
    el('label', { class: 'flex items-center gap-2' }, 'Reviewer', select(team, { value: appeal.assigneeId ?? '', onchange: event => assign(event.target.value) }, 'Nobody')),
    appeal.assigneeId !== me.id && button('Assign to me', () => assign(me.id)))
}

function composer(context, appeal) {
  const text = area({ maxlength: APPEAL_LENGTH.max })
  const send = (action, message) => {
    const error = context.act(action, { appealId: appeal.id, text: text.value }, message)
    if (!error) text.value = ''
    return error
  }
  const failed = el('p', { class: 'text-danger empty:hidden', role: 'alert' })
  const note = button('Add staff note', () => { failed.textContent = send(addNote, 'The note is added.') ?? '' })
  return el('div', { class: 'mt-5 border-t border-line pt-5' }, form('Send to player', () => {
    failed.textContent = ''
    return send(askPlayer, 'The message is sent. The appeal waits for the player.')
  }, [field('Message or note', text, 'The player sees messages from "Moderation team". Only staff see notes.'), failed], { extra: [note] }))
}

function decisionForm(context, appeal) {
  const block = decisionBlock(context.state, context.me, appeal)
  if (block) return el('p', {}, block)
  const days = input({ type: 'number', min: 1, max: 3650, value: 7, class: 'w-28' })
  const daysField = field('Days from now', days)
  const retry = select(RETRY_CHOICES)
  const retryField = field('The player can appeal again', retry)
  const reason = area({ maxlength: APPEAL_LENGTH.max })
  let outcome = null
  const adapt = () => {
    daysField.hidden = outcome !== 'reduced'
    retryField.hidden = !['reduced', 'denied'].includes(outcome)
  }
  adapt()
  const choices = radios('Decision', 'outcome', [['accepted', 'Remove the ban'], ['reduced', 'Shorten the ban'], ['denied', 'Keep the ban']], outcome, event => {
    outcome = event.target.value
    adapt()
  })
  return form('Send decision', () => context.act(decideAppeal,
    { appealId: appeal.id, outcome, reason: reason.value, days: Number(days.value), retry: retry.value }, 'The decision is sent to the player.', context.reload),
  [choices, daysField, retryField, field('Explanation', reason, 'The player sees this text.')])
}

export function appealDetail(context) {
  const { state } = context
  const appeal = find(state.appeals, context.id)
  if (!appeal) return undefined
  const ban = find(state.bans, appeal.banId)
  const pending = isPending(state, appeal)
  return [
    heading(`Appeal #${appeal.number}`, null, el('a', { class: 'button', href: '#/appeals' }, 'All appeals')),
    el('div', { class: 'grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]' },
      stack(
        context.live(() => el('div', { class: 'flex flex-wrap items-center justify-between gap-3' }, appealBadge(state, appeal, context.me), isPending(state, appeal) && reviewer(context, appeal))),
        panel(el('h2', { class: 'mb-4 text-lg' }, 'Conversation'), context.live(() => timeline(state, appeal, context.me)), pending && composer(context, appeal)),
        panel(el('h2', { class: 'mb-4 text-lg' }, 'Decision'), appeal.decision ? el('p', {}, outcomeText(appeal)) : decisionForm(context, appeal)),
      ),
      stack(
        panel(el('h2', { class: 'mb-3 text-lg' }, link(`/bans/${ban.id}`, `Ban #${ban.number}`)), banFacts(state, ban)),
        panel(el('h2', { class: 'mb-3 text-lg' }, 'Evidence'), evidenceList(context, ban)),
      )),
  ]
}
