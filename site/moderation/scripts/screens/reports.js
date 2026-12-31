import { apply, reviewApplication, setReportStatus, submitReport } from '../actions.js'
import { area, badge, button, dialog, el, facts, field, form, heading, input, link, muted, panel, select, stack, table, time } from '../dom.js'
import { userLink } from '../parts.js'
import { fileCards, picturePicker } from '../pictures.js'
import { find, isStaff } from '../rules.js'

const TYPES = {
  player: { path: '/player-reports', title: 'Player reports', intro: 'Reports about the behavior of players.', mine: 'My player reports', add: 'Report a player', question: 'What happened?', hint: 'Name the player, what they did and when.' },
  bug: { path: '/bug-reports', title: 'Bug reports', intro: 'Technical problems that players found.', mine: 'My bug reports', add: 'Report a bug', question: 'What went wrong?', hint: 'What did you do, what did you expect and what happened?' },
}
const REPORT_STATUS = { open: ['Open', 'warning'], reviewed: ['Reviewed', 'active'], closed: ['Closed', 'muted'] }
const APPLICATION_STATUS = { pending: ['Pending', 'warning'], approved: ['Approved', 'active'], rejected: ['Rejected', 'danger'] }
const choices = statuses => Object.entries(statuses).map(([value, [label]]) => [value, label])
const excerpt = text => el('p', { class: 'line-clamp-2 text-sm wrap-anywhere' }, text)

const reportColumns = path => [
  { label: 'Report', cell: report => link(`${path}/${report.id}`, `#${report.number}`) },
  { label: 'Text', cell: ({ text }) => excerpt(text) },
  { label: 'Pictures', cell: report => report.pictures.length || muted('None') },
  { label: 'Date', cell: ({ createdAt }) => time(createdAt, 'date') },
]

export const reports = type => context => {
  const { path, title, intro } = TYPES[type]
  const [number, ...rest] = reportColumns(path)
  const setStatus = report => select(choices(REPORT_STATUS), {
    value: report.status, 'aria-label': `Status of report #${report.number}`,
    onchange: event => context.press(setReportStatus, { reportId: report.id, status: event.target.value }, `Report #${report.number} is ${event.target.value}.`),
  })
  const columns = [number, { label: 'From', cell: ({ userId }) => userLink(context.state, userId) }, ...rest, { label: 'Status', cell: setStatus }]
  return [heading(title, intro), context.live(() => table(columns, context.state.reports.filter(report => report.type === type), 'No reports.'))]
}

function reportDialog(context, type) {
  const { add, question, hint } = TYPES[type]
  const text = area({ rows: 6, maxlength: 2000 })
  const involved = input({ maxlength: 500, placeholder: '@PlayerName' })
  const files = picturePicker('Pictures (optional)', { most: 3, megabytes: 5 })
  dialog(add, close => form('Send report', () => context.act(submitReport,
    { type, text: text.value, involved: involved.value, pictures: files.read() }, 'Your report is sent.', close),
  [field(question, text, hint), type === 'player' && field('Players (optional)', involved), files.node].filter(Boolean)))
}

export const myReports = type => context => {
  const { path, mine, add } = TYPES[type]
  const columns = [...reportColumns(path), { label: 'Status', cell: ({ status }) => badge(...REPORT_STATUS[status]) }]
  return [
    heading(mine, null, button(add, () => reportDialog(context, type), { tone: 'primary' })),
    context.live(() => table(columns, context.state.reports.filter(report => report.type === type && report.userId === context.me.id), 'You have not sent a report yet.')),
  ]
}

function mentions(state, text) {
  return text.split(/(@[\w-]+)/).map(part => {
    const user = part.startsWith('@') && state.users.find(({ name }) => name === part.slice(1))
    return user ? userLink(state, user.id) : part
  })
}

export function reportDetail(context) {
  const { state, me } = context
  const report = find(state.reports, context.id)
  if (!report || (!isStaff(me) && report.userId !== me.id)) return undefined
  const { path } = TYPES[report.type]
  return [
    heading(`Report #${report.number}`, null, el('a', { class: 'button', href: `#${path}` }, 'All reports')),
    stack(
      context.live(() => panel(facts([
        ['From', isStaff(me) ? userLink(state, report.userId) : me.name], ['Received', time(report.createdAt)],
        ['Status', badge(...REPORT_STATUS[report.status])], report.involved && ['Players', ...(isStaff(me) ? mentions(state, report.involved) : [report.involved])],
      ]), isStaff(me) && el('div', { class: 'mt-4 flex flex-wrap gap-2' }, choices(REPORT_STATUS).filter(([value]) => value !== report.status).map(([status, label]) =>
        button(`Mark as ${label.toLowerCase()}`, () => context.press(setReportStatus, { reportId: report.id, status }, `Report #${report.number} is ${status}.`)))))),
      panel(el('p', { class: 'max-w-reading whitespace-pre-wrap' }, report.text)),
      report.pictures.length > 0 && panel(el('h2', { class: 'mb-3 text-lg' }, 'Pictures'), fileCards(state, report.pictures))),
  ]
}

const applicationStatus = ({ status }) => badge(...APPLICATION_STATUS[status])
const answers = application => el('dl', { class: 'grid max-w-reading gap-4' }, application.answers.map(({ label, text }) =>
  el('div', {}, el('dt', { class: 'font-semibold text-ink' }, label), el('dd', { class: 'whitespace-pre-wrap' }, text || muted('No answer')))))

export function applications(context) {
  const columns = [
    { label: 'Applicant', cell: ({ userId }) => userLink(context.state, userId) },
    { label: 'Time zone', cell: application => application.answers.find(({ label }) => label === 'Time zone')?.text ?? muted('No answer') },
    { label: 'Received', cell: ({ createdAt }) => time(createdAt, 'date') },
    { label: 'Status', cell: applicationStatus },
    { label: 'Actions', cell: application => link(`/applications/${application.id}`, 'Read application') },
  ]
  return [heading('Applications', 'Players who want to join the moderation team.'), context.live(() => table(columns, context.state.applications, 'No applications.'))]
}

export function applicationDetail(context) {
  const application = find(context.state.applications, context.id)
  if (!application) return undefined
  const status = select(choices(APPLICATION_STATUS), { value: application.status })
  const notes = area({ maxlength: 2000 })
  notes.value = application.notes
  return [
    heading('Application', null, el('a', { class: 'button', href: '#/applications' }, 'All applications')),
    stack(
      panel(facts([['From', userLink(context.state, application.userId)], ['Received', time(application.createdAt)]])),
      panel(answers(application)),
      panel(form('Save', () => context.act(reviewApplication, { applicationId: application.id, status: status.value, notes: notes.value }, 'The application is saved.'),
        [field('Status', status), field('Staff notes', notes, 'The applicant does not see notes.')]))),
  ]
}

function applyDialog(context) {
  const fields = context.state.applyFields.map(question => ({ ...question, control: (question.long ? area : input)({ placeholder: question.placeholder, maxlength: 2000 }) }))
  dialog('Join the moderation team', close => form('Send application', () => context.act(apply,
    { answers: Object.fromEntries(fields.map(({ key, control }) => [key, control.value])) }, 'Your application is sent.', close),
  fields.map(({ label, required, control }) => field(required ? label : `${label} (optional)`, control))))
}

export function myApplications(context) {
  const mine = () => context.state.applications.filter(({ userId }) => userId === context.me.id)
  return [
    heading('Join the moderation team', 'You can have one pending application at a time.', button('Apply', () => applyDialog(context), { tone: 'primary' })),
    context.live(() => mine().length
      ? stack(mine().map(application => panel(el('p', { class: 'mb-4 flex items-center gap-3' }, applicationStatus(application), time(application.createdAt, 'date')), answers(application))))
      : el('p', { class: 'panel text-muted' }, 'You have not applied yet.')),
  ]
}
