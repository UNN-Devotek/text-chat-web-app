import { addEvidence } from './actions.js'
import { area, el, field, formDialog, muted } from './dom.js'
import { picture, picturePicker } from './pictures.js'
import { canSeeEvidence, chatLine } from './rules.js'

const LIMITS = { most: 5, megabytes: 10 }

/** The fields for a chat log and pictures. A message from the live feed is already in the log. */
export function evidenceFields(state, message) {
  const log = area({ maxlength: 8000, placeholder: 'Paste the messages here' })
  log.value = message ? chatLine(state, message) : ''
  const files = picturePicker('Pictures', LIMITS)
  const node = el('fieldset', { class: 'grid grid-cols-1 gap-4 rounded-control border border-line p-4' }, el('legend', { class: 'px-2 font-semibold text-ink' }, 'Evidence'),
    el('p', {}, 'Add at least one chat log or picture.'), field('Chat log', log), files.node)
  const read = () => [...(log.value.trim() ? [{ type: 'text', text: log.value.trim() }] : []), ...files.read()]
  return { node, read }
}

export const showEvidence = (state, item) => item.type === 'picture' ? picture(state, item) : el('pre', { class: 'log' }, item.text)

export function evidenceList(context, item) {
  if (!canSeeEvidence(context.me, item)) return el('p', { class: 'text-muted' }, 'Only admins and the person who issued this can see the evidence.')
  return el('div', { class: 'grid gap-3 md:grid-cols-2' }, item.evidence.map(entry => showEvidence(context.state, entry)))
}

const plural = (count, word) => `${count} ${word}${count > 1 ? 's' : ''}`
export function describeEvidence({ evidence }) {
  const count = type => evidence.filter(item => item.type === type).length
  return [count('picture') && plural(count('picture'), 'picture'), count('text') && plural(count('text'), 'text')].filter(Boolean).join(', ') || muted('None')
}

export function evidenceDialog(context, list, item) {
  const fields = evidenceFields(context.state)
  formDialog('Add evidence', 'Add evidence', () => context.act(addEvidence, { list, id: item.id, evidence: fields.read() }, 'The evidence is added.'), [fields.node])
}
