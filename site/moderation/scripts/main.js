import { button, confirmDialog, el, formatTime, heading, link, options } from './dom.js'
import { activeBan, activeMute, isKicked, isPending, isStaff, RuleError } from './rules.js'
import { appealDetail, appeals } from './screens/appeals.js'
import { audit } from './screens/audit.js'
import { banDetail, banForm, bans, evidence } from './screens/bans.js'
import { banned } from './screens/banned.js'
import { channels, commands, feed } from './screens/chat.js'
import { embeds, voice } from './screens/discord.js'
import { autoModeration, names, violations } from './screens/filters.js'
import { muteDetail, mutes } from './screens/mutes.js'
import { applicationDetail, applications, myApplications, myReports, reportDetail, reports } from './screens/reports.js'
import { profile, users } from './screens/users.js'
import { store } from './store.js'

const countOpen = type => state => state.reports.filter(report => report.type === type && report.status === 'open').length

/** `staff` and `player` name the screen for each kind of account. A missing one closes the page for that account. */
const PAGES = [
  { path: '/feed', group: 'Chat', label: 'Live feed', staff: feed },
  { path: '/channels', group: 'Chat', label: 'Channels', staff: channels },
  { path: '/commands', group: 'Chat', label: 'Commands', staff: commands },
  { path: '/users', group: 'Players', label: 'Users', staff: users },
  { path: '/player-reports', group: 'Players', label: 'Player reports', staff: reports('player'), player: myReports('player'), count: countOpen('player') },
  { path: '/bug-reports', group: 'Players', label: 'Bug reports', staff: reports('bug'), player: myReports('bug'), count: countOpen('bug') },
  { path: '/applications', group: 'Players', label: 'Applications', staff: applications, player: myApplications, count: state => state.applications.filter(({ status }) => status === 'pending').length },
  { path: '/bans', group: 'Bans and mutes', label: 'Bans', staff: bans },
  { path: '/mutes', group: 'Bans and mutes', label: 'Mutes', staff: mutes },
  { path: '/appeals', group: 'Bans and mutes', label: 'Appeals', staff: appeals, count: state => state.appeals.filter(appeal => isPending(state, appeal)).length },
  { path: '/evidence', group: 'Bans and mutes', label: 'Evidence', staff: evidence },
  { path: '/auto-moderation', group: 'Filters', label: 'Auto-moderation', staff: autoModeration },
  { path: '/violations', group: 'Filters', label: 'Violations', staff: violations },
  { path: '/names', group: 'Filters', label: 'Blocked names', staff: names },
  { path: '/voice', group: 'Discord', label: 'Voice channels', staff: voice },
  { path: '/embeds', group: 'Discord', label: 'Embeds', staff: embeds },
  { path: '/audit', group: 'System', label: 'Audit log', staff: audit },
]
const DETAILS = [
  { path: '/users/:id', parent: '/users', staff: profile, player: profile },
  { path: '/player-reports/:id', parent: '/player-reports', staff: reportDetail, player: reportDetail },
  { path: '/bug-reports/:id', parent: '/bug-reports', staff: reportDetail, player: reportDetail },
  { path: '/applications/:id', parent: '/applications', staff: applicationDetail },
  { path: '/bans/new', parent: '/bans', staff: banForm },
  { path: '/bans/:id', parent: '/bans', staff: banDetail },
  { path: '/mutes/:id', parent: '/mutes', staff: muteDetail },
  { path: '/appeals/:id', parent: '/appeals', staff: appealDetail },
]

const byId = id => document.getElementById(id)
const screen = byId('screen')
const menu = byId('menu')
const menuButton = byId('menu-button')
const account = byId('account')
const status = byId('status')
const FOCUSABLE = 'a[href], button:not(:disabled), input, select, textarea'

let current = new AbortController()
let redraws = []
let carriedMessage = ''

function announce(message) {
  status.textContent = message
  status.parentElement.hidden = !message
}

function matchRoute(role) {
  const [path, query] = (location.hash.slice(1) || '/').split('?')
  const parts = path.split('/')
  const match = [...PAGES, ...DETAILS].find(page => page[role] && page.path.split('/').length === parts.length
    && page.path.split('/').every((part, index) => part.startsWith(':') || part === parts[index]))
  return match && { ...match, id: parts[2], query: new URLSearchParams(query) }
}

/** Keeps the keyboard focus at the same place while the content is drawn again. */
function redraw(container, draw) {
  const controls = () => [...container.querySelectorAll(FOCUSABLE)]
  const index = controls().indexOf(document.activeElement)
  container.replaceChildren(...[draw()].flat(Infinity).filter(Boolean))
  if (index >= 0) controls()[Math.min(index, controls().length - 1)]?.focus()
}

const context = {
  get state() { return store.state },
  get me() { return store.account },
  /** Opens a screen and keeps the message of the last action. */
  go(path) {
    carriedMessage = status.textContent
    location.hash = path
  },
  /** Draws the content now and after every change of the data. */
  live(draw, properties = {}) {
    const container = el('div', properties)
    redraws.push(() => redraw(container, draw))
    redraw(container, draw)
    return container
  },
  refresh() { redraws.forEach(draw => draw()) },
  /** Runs an action. Returns its error text, or nothing. */
  act(action, values, message, done) {
    let result
    try {
      result = action(store.state, store.account, values)
    } catch (error) {
      if (error instanceof RuleError) return error.message
      throw error
    }
    changed()
    announce(message)
    done?.(result)
    return undefined
  },
  /** Runs an action of a button, which has no place for an error text. */
  press(action, values, message) {
    const error = context.act(action, values, message)
    if (error) announce(error)
  },
  background(action, values) {
    action(store.state, values)
    changed()
  },
  reload: () => show({ focus: true }),
}

function changed() {
  store.save()
  drawShell()
  context.refresh()
}

function drawMenu(role, parent) {
  const pages = PAGES.filter(page => page[role])
  const groups = role === 'staff' ? [...new Set(pages.map(({ group }) => group))] : ['My cases']
  const items = pages.map(page => ({ ...page, group: role === 'staff' ? page.group : 'My cases' }))
  if (role === 'player') items.unshift({ path: `/users/${store.account.id}`, group: 'My cases', label: 'Profile' })
  redraw(menu, () => groups.map(group => el('div', { class: 'mb-4' },
    el('h2', { class: 'mb-1 px-3 text-sm font-semibold text-muted' }, group),
    el('ul', {}, items.filter(item => item.group === group).map(({ path, label, count }) => {
      const open = role === 'staff' ? count?.(store.state) : 0
      const isCurrent = path === parent || path === location.hash.slice(1)
      return el('li', {}, el('a', { href: `#${path}`, class: 'side-link', 'aria-current': isCurrent && 'page' }, label,
        open > 0 && el('span', { class: 'count' }, open, el('span', { class: 'sr-only' }, ' open'))))
    })))))
  menuButton.textContent = `Menu: ${items.find(({ path }) => path === parent)?.label ?? 'Start'}`
}

function describe(user) {
  if (activeBan(store.state, user.id)) return `${user.name} (banned)`
  if (activeMute(store.state, user.id)) return `${user.name} (muted)`
  return isStaff(user) ? `${user.name} (${user.role})` : user.name
}

function drawAccounts() {
  const group = (label, users) => el('optgroup', { label }, options(users.map(user => [user.id, describe(user)])))
  const everyone = store.state.users
  account.replaceChildren(group('Staff', everyone.filter(isStaff)),
    group('Banned players', everyone.filter(user => activeBan(store.state, user.id))),
    group('Players', everyone.filter(user => !isStaff(user) && !activeBan(store.state, user.id))))
  account.value = store.account.id
}

const roleOf = user => isStaff(user) ? 'staff' : 'player'
const isLocked = () => Boolean(activeBan(store.state, store.account.id))

function drawShell() {
  drawAccounts()
  byId('menu-area').hidden = isLocked()
  if (!isLocked()) drawMenu(roleOf(store.account), matchRoute(roleOf(store.account))?.parent ?? location.hash.slice(1).split('?')[0])
}

function restriction(user) {
  if (isKicked(user)) return `You were kicked from the chat. You can come back at ${formatTime(user.kickedUntil, 'time')}.`
  const mute = activeMute(store.state, user.id)
  if (mute) return `You cannot write in the chat until ${formatTime(mute.until)}. Reason: ${mute.reason}`
  return null
}

function openStart() {
  const path = isStaff(store.account) ? '/appeals' : `/users/${store.account.id}`
  if (location.hash === `#${path}`) show()
  else context.go(path)
}

const missing = () => [heading('Not found', 'This entry does not exist any more.'), link('/', 'Go to the start')]

function drawPage() {
  if (isLocked()) return banned(context)
  const role = roleOf(store.account)
  const route = matchRoute(role)
  const notice = role === 'player' && restriction(store.account)
  const content = route[role]({ ...context, state: store.state, me: store.account, id: route.id, query: route.query, signal: current.signal })
  return [notice && el('p', { class: 'notice mb-6' }, notice), content ?? missing()]
}

function show({ focus = false } = {}) {
  current.abort()
  current = new AbortController()
  redraws = []
  const role = roleOf(store.account)
  if (!isLocked() && !matchRoute(role)) return openStart()
  drawShell()
  menu.classList.add('max-lg:hidden')
  menuButton.setAttribute('aria-expanded', 'false')
  screen.replaceChildren(...[drawPage()].flat(Infinity).filter(Boolean))
  byId('scroll').scrollTop = 0
  if (focus) window.scrollTo(0, 0)
  const title = screen.querySelector('h1')
  document.title = `${title.textContent} - Moderation demo - Text Chat Tools`
  if (focus) title.focus({ preventScroll: true })
}

menuButton.addEventListener('click', () => {
  const isHidden = menu.classList.toggle('max-lg:hidden')
  menuButton.setAttribute('aria-expanded', String(!isHidden))
})
account.addEventListener('change', () => {
  const isStaffChange = isStaff(store.account) && isStaff(store.state.users.find(({ id }) => id === account.value))
  store.switchTo(account.value)
  if (isStaffChange) show()
  else openStart()
})
byId('reset').addEventListener('click', () => confirmDialog('Reset the demo?', 'This removes everything that you changed in the demo.', 'Reset demo', () => {
  store.reset()
  announce('The demo is reset.')
  show()
}))
status.after(button('Dismiss', () => announce(''), { small: true }))
window.addEventListener('hashchange', () => {
  announce(carriedMessage)
  carriedMessage = ''
  show({ focus: true })
})
show()
