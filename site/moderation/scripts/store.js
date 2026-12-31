import { seed, VERSION } from './seed.js'

const STATE_KEY = 'moderation-demo'

/** Addresses of picked files stop working after a reload. */
const withoutFiles = (key, value) => key === 'url' && String(value).startsWith('blob:') ? undefined : value

function load() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(STATE_KEY), withoutFiles)
    if (stored?.version === VERSION) return stored
  } catch (error) {
    console.warn('The saved demo could not be read.', error)
  }
  return seed()
}

function save(key, value) {
  try {
    sessionStorage.setItem(key, value)
  } catch (error) {
    console.warn('The demo could not be saved.', error)
  }
}

/** The demo lasts as long as the browser tab. All pages of the demo share it. */
export const store = {
  state: load(),
  save() {
    save(STATE_KEY, JSON.stringify(this.state))
  },
  reset() {
    this.state = seed()
    this.save()
  },
}

/** The account that replaces the login. Each page remembers its own. */
export function createLogin(page, firstId) {
  const key = `${STATE_KEY}-${page}`
  let accountId = sessionStorage.getItem(key) ?? firstId
  const find = id => store.state.users.find(user => user.id === id)
  return {
    get account() { return find(accountId) ?? find(firstId) ?? store.state.users[0] },
    switchTo(id) {
      accountId = id
      save(key, id)
    },
  }
}

// A page from the back button would overwrite the changes of the page after it.
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload()
})
