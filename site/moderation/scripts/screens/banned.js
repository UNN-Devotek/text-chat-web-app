import { replyToAppeal, submitAppeal, withdrawAppeal } from '../actions.js'
import { area, button, confirmDialog, el, facts, field, form, heading, panel, stack, time } from '../dom.js'
import { appealBadge, timeline } from '../parts.js'
import { picturePicker } from '../pictures.js'
import { activeBan, APPEAL_LENGTH, appealBlock, isPending } from '../rules.js'

function appealForm(context, ban) {
  const statement = area({ rows: 6, maxlength: APPEAL_LENGTH.max })
  const files = picturePicker('Pictures (optional)', { most: 3, megabytes: 5 })
  return panel(el('h2', { class: 'mb-2 text-lg' }, 'Appeal this ban'),
    el('p', { class: 'mb-4 max-w-reading' }, 'Tell us what happened and why the ban should change. A staff member who did not issue the ban decides.'),
    form('Send appeal', () => context.act(submitAppeal, { banId: ban.id, statement: statement.value, pictures: files.read() }, 'Your appeal is sent.', context.reload),
      [field('Your statement', statement, `${APPEAL_LENGTH.min} to ${APPEAL_LENGTH.max} characters`), files.node]))
}

function replyForm(context, appeal) {
  const text = area({ maxlength: APPEAL_LENGTH.max })
  const withdraw = button('Withdraw appeal', () => confirmDialog('Withdraw your appeal?', 'The ban stays. You can send a new appeal.', 'Withdraw appeal',
    () => context.act(withdrawAppeal, { appealId: appeal.id }, 'Your appeal is withdrawn.', context.reload)))
  return el('div', { class: 'mt-5 border-t border-line pt-5' }, form('Send message', () =>
    context.act(replyToAppeal, { appealId: appeal.id, text: text.value }, 'Your message is sent.', context.reload), [field('Add a message', text)], { extra: [withdraw] }))
}

const retryText = ({ decision }) => decision.retryAt
  ? ['You can appeal again after ', time(decision.retryAt, 'date'), '.']
  : 'This decision is final. You cannot appeal this ban again.'

function appealPanel(context, ban, appeal) {
  const { state } = context
  return panel(
    el('div', { class: 'mb-4 flex flex-wrap items-center justify-between gap-3' }, el('h2', { class: 'text-lg' }, `Your appeal #${appeal.number}`), appealBadge(state, appeal, context.me)),
    timeline(state, appeal, context.me),
    isPending(state, appeal) && replyForm(context, appeal),
    appeal.decision && appealBlock(state, ban) && el('p', { class: 'mt-4' }, retryText(appeal)))
}

/** The only screen of a banned player. */
export function banned(context) {
  const { state, me } = context
  const ban = activeBan(state, me.id)
  const appeals = state.appeals.filter(({ banId }) => banId === ban.id)
  return el('div', { class: 'mx-auto max-w-reading' },
    heading(ban.until ? 'You are banned for now' : 'You are banned', 'You cannot use the chat or your account. Only this page is open to you.'),
    stack(
      el('div', { class: 'notice' }, facts([['Category', ban.category], ['Reason', ban.reason], ['Since', time(ban.createdAt)], ['Ends', ban.until ? time(ban.until) : 'Never']])),
      !appealBlock(state, ban) && appealForm(context, ban),
      ...appeals.map(appeal => appealPanel(context, ban, appeal))))
}
