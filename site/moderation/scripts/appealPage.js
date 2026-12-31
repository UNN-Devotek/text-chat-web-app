import { heading, stack } from './dom.js'
import { ownAppeals } from './parts.js'
import { activeBan, isPending } from './rules.js'
import { banned } from './screens/banned.js'
import { connectReset, createSession, drawAccounts } from './session.js'
import { createLogin, store } from './store.js'

/** A banned player who has not appealed yet. */
const FIRST_ACCOUNT = 'u15'

const screen = document.getElementById('screen')
const account = document.getElementById('account')
const staffView = document.getElementById('staff-view')
const login = createLogin('appeal', FIRST_ACCOUNT)
const session = createSession(login, { changed: () => store.save(), reload: () => show({ focus: true }) })

function free({ state, me }) {
  const appeals = ownAppeals({ state, me })
  return [
    heading('You are not banned', appeals.length ? 'You can use the chat. Your earlier appeals stay here.' : 'You can use the chat. If you get banned, you can appeal here.'),
    stack(...appeals),
  ]
}

function show({ focus = false } = {}) {
  const { state, me } = session
  drawAccounts(account, login, { withStaff: false })
  screen.replaceChildren(...[activeBan(state, me.id) ? banned(session) : free(session)].flat(Infinity))
  const open = state.appeals.find(appeal => appeal.userId === me.id && isPending(state, appeal))
  staffView.href = `/moderation/#/appeals${open ? `/${open.id}` : ''}`
  if (!focus) return
  window.scrollTo(0, 0)
  screen.querySelector('h1').focus({ preventScroll: true })
}

account.addEventListener('change', () => {
  login.switchTo(account.value)
  show()
})
connectReset(show)
show()
