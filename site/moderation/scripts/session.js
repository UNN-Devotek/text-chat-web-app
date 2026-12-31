import { button, confirmDialog, el, options } from './dom.js'
import { activeBan, activeMute, isStaff, RuleError } from './rules.js'
import { store } from './store.js'

const status = document.getElementById('status')
status.after(button('Dismiss', () => announce(''), { small: true }))

export function announce(message) {
  status.textContent = message
  status.parentElement.hidden = !message
}

export const lastMessage = () => status.textContent

/** The part of the context that every page gives to its screens. */
export function createSession(login, { changed, reload }) {
  /** Runs an action. Returns its error text, or nothing. */
  function act(action, values, message, done) {
    let result
    try {
      result = action(store.state, login.account, values)
    } catch (error) {
      if (error instanceof RuleError) return error.message
      throw error
    }
    changed()
    announce(message)
    done?.(result)
    return undefined
  }
  return {
    get state() { return store.state },
    get me() { return login.account },
    act,
    /** Runs an action of a button, which has no place for an error text. */
    press(action, values, message) {
      const error = act(action, values, message)
      if (error) announce(error)
    },
    reload,
  }
}

function describe(user) {
  if (activeBan(store.state, user.id)) return `${user.name} (banned)`
  if (activeMute(store.state, user.id)) return `${user.name} (muted)`
  return isStaff(user) ? `${user.name} (${user.role})` : user.name
}

export function drawAccounts(menu, login, { withStaff }) {
  const isBanned = user => activeBan(store.state, user.id)
  const everyone = store.state.users
  const groups = [
    withStaff && ['Staff', everyone.filter(isStaff)],
    ['Banned players', everyone.filter(isBanned)],
    ['Players', everyone.filter(user => !isStaff(user) && !isBanned(user))],
  ].filter(Boolean)
  menu.replaceChildren(...groups.map(([label, users]) => el('optgroup', { label }, options(users.map(user => [user.id, describe(user)])))))
  menu.value = login.account.id
}

export function connectReset(show) {
  document.getElementById('reset').addEventListener('click', () => confirmDialog('Reset the demo?', 'This removes everything that you changed in the demo.', 'Reset demo', () => {
    store.reset()
    announce('The demo is reset.')
    show()
  }))
}
