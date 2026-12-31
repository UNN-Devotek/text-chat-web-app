import { seed, VERSION } from './seed.js'

const STATE_KEY = 'moderation-demo'
const ACCOUNT_KEY = 'moderation-demo-account'
const DEFAULT_ACCOUNT = 'u02'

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

/** The demo lasts as long as the browser tab. */
export const store = {
  state: load(),
  accountId: sessionStorage.getItem(ACCOUNT_KEY) ?? DEFAULT_ACCOUNT,
  get account() {
    return this.state.users.find(({ id }) => id === this.accountId) ?? this.state.users[0]
  },
  save() {
    save(STATE_KEY, JSON.stringify(this.state))
  },
  switchTo(id) {
    this.accountId = id
    save(ACCOUNT_KEY, id)
  },
  reset() {
    this.state = seed()
    this.save()
  },
}
