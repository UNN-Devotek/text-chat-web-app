import { badge, button, el, field, heading, input, muted, row, stack, table, time } from '../dom.js'
import { DAY, nameOf } from '../rules.js'

/** A leading sign would make a spreadsheet run the cell as a formula. */
const csvCell = value => `"${String(value).replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`

function download(state, entries) {
  const lines = [['Time', 'Person', 'Action', 'Target', 'Reason'], ...entries.map(entry =>
    [new Date(entry.createdAt).toISOString(), nameOf(state, entry.actorId), entry.action, entry.target, entry.reason])]
  const url = URL.createObjectURL(new Blob([lines.map(line => line.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv' }))
  el('a', { href: url, download: 'audit-log.csv' }).click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function audit(context) {
  const { state } = context
  const search = input({ type: 'search', placeholder: 'For example ban', oninput: () => context.refresh() })
  const [from, to] = [0, 1].map(() => input({ type: 'date', onchange: () => context.refresh() }))
  const shown = () => state.audit.filter(entry =>
    `${entry.action} ${entry.target} ${nameOf(state, entry.actorId)}`.toLowerCase().includes(search.value.trim().toLowerCase())
    && (!from.value || entry.createdAt >= new Date(`${from.value}T00:00`).getTime())
    && (!to.value || entry.createdAt < new Date(`${to.value}T00:00`).getTime() + DAY))
  const columns = [
    { label: 'Time', cell: ({ createdAt }) => time(createdAt) },
    { label: 'Person', cell: ({ actorId }) => nameOf(state, actorId) },
    { label: 'Action', cell: ({ action }) => badge(action) },
    { label: 'Target', cell: ({ target }) => target },
    { label: 'Reason', cell: ({ reason }) => reason ? el('p', { class: 'wrap-anywhere' }, reason) : muted('None') },
  ]
  return [
    heading('Audit log', 'Everything that staff and the automatic filters did.', button('Download CSV', () => download(state, shown()))),
    stack(row(field('Action or person', search), field('From', from), field('To', to)), context.live(() => table(columns, shown(), 'No entries match.'))),
  ]
}
