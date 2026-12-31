const PROPERTIES = new Set(['textContent', 'disabled', 'required', 'multiple', 'hidden', 'htmlFor'])
/** A select takes its value only after it has its options. */
const LATE = new Set(['value', 'checked'])

export function el(tag, properties = {}, ...children) {
  const node = document.createElement(tag)
  const entries = Object.entries(properties).filter(([, value]) => value !== undefined && value !== null && value !== false)
  for (const [key, value] of entries) {
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value)
    else if (PROPERTIES.has(key)) node[key] = value
    else if (!LATE.has(key)) node.setAttribute(key, value === true ? '' : value)
  }
  node.append(...children.flat(Infinity).filter(child => child !== null && child !== undefined && child !== false))
  for (const [key, value] of entries) if (LATE.has(key)) node[key] = value
  return node
}

/** `onlyIfChanged` keeps equal content, so that an update in the background does not close a menu or lose a click. */
export function replaceContent(container, nodes, { onlyIfChanged = false } = {}) {
  const isEqual = container.childNodes.length === nodes.length && nodes.every((node, index) => container.childNodes[index].isEqualNode(node))
  if (onlyIfChanged && isEqual) return false
  container.replaceChildren(...nodes)
  return true
}

const DATE = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })
const DATE_TIME = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const TIME = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' })
const FORMATS = { date: DATE, time: TIME, full: DATE_TIME }
export const formatTime = (at, format = 'full') => FORMATS[format].format(at)
export const time = (at, format) => el('time', { datetime: new Date(at).toISOString(), class: 'whitespace-nowrap' }, formatTime(at, format))

export const link = (path, ...children) => el('a', { href: `#${path}`, class: 'link' }, ...children)
export const badge = (label, tone = 'muted') => el('span', { class: 'badge', 'data-tone': tone }, label)
export const muted = (...children) => el('span', { class: 'text-muted' }, ...children)
export const panel = (...children) => el('section', { class: 'panel' }, ...children)
export const stack = (...children) => el('div', { class: 'grid grid-cols-1 gap-4' }, ...children)
export const row = (...children) => el('div', { class: 'flex flex-wrap items-center gap-2' }, ...children)

/** `subject` completes the name of the button for screen readers, for example "Mute DustyHarlan". */
export function button(label, onclick, { tone, small, disabled, subject, type = 'button' } = {}) {
  const classes = ['button', tone && `button-${tone}`, small && 'button-small'].filter(Boolean).join(' ')
  return el('button', { type, class: classes, onclick, disabled, 'aria-label': subject && `${label} ${subject}` }, label)
}

export function heading(title, description, ...actions) {
  return el('div', { class: 'mb-6 flex flex-wrap items-start justify-between gap-4' },
    el('div', { class: 'min-w-0' },
      el('h1', { class: 'text-xl', tabindex: '-1' }, title),
      description && el('p', { class: 'mt-2 max-w-reading text-muted' }, description)),
    actions.some(Boolean) && row(...actions))
}

/** On a narrow screen each row becomes a card, which shows the column names. */
export function table(columns, items, empty) {
  if (!items.length) return el('p', { class: 'panel text-muted' }, empty)
  return el('table', { class: 'data-table' },
    el('thead', {}, el('tr', {}, columns.map(({ label }) => el('th', { scope: 'col' }, label)))),
    el('tbody', {}, items.map(item => el('tr', {}, columns.map(({ label, cell }) =>
      el('td', { 'data-label': label }, el('div', { class: 'min-w-0' }, cell(item))))))))
}

export const facts = entries => el('dl', { class: 'facts' }, entries.filter(Boolean).map(([term, ...value]) =>
  el('div', {}, el('dt', {}, term), el('dd', {}, ...value))))

export const options = (entries, first) => [first && ['', first], ...entries].filter(Boolean)
  .map(entry => Array.isArray(entry) ? entry : [entry, entry]).map(([value, label]) => new Option(label, value))

export const input = (properties = {}) => el('input', { type: 'text', autocomplete: 'off', ...properties, class: `input ${properties.class ?? 'w-full'}` })
export const area = (properties = {}) => el('textarea', { rows: 3, ...properties, class: 'input w-full' })
export const select = (choices, properties = {}, first) => el('select', { ...properties, class: `input ${properties.class ?? ''}` }, options(choices, first))
export const check = (label, properties = {}) => el('label', { class: 'check' }, el('input', { type: 'checkbox', ...properties }), label)
export const toggle = (label, properties = {}) => el('label', { class: 'flex items-center gap-3' }, el('input', { type: 'checkbox', class: 'switch', ...properties }), label)

export function field(label, control, hint) {
  const hintId = hint && `hint-${crypto.randomUUID()}`
  if (hint) control.setAttribute('aria-describedby', hintId)
  return el('div', { class: 'grid content-start gap-1' }, el('label', { class: 'grid gap-1 font-semibold text-ink' }, label, control),
    hint && el('p', { id: hintId, class: 'text-sm text-muted' }, hint))
}

export const checks = (legend, choices, chosen) => el('fieldset', {}, el('legend', { class: 'mb-1 font-semibold text-ink' }, legend),
  el('div', { class: 'flex flex-wrap gap-x-5 gap-y-1' }, choices.map(([value, label]) => check(label, { value, checked: chosen.includes(value) }))))
export const checked = node => [...node.querySelectorAll('input:checked')].map(({ value }) => value)

export const radios = (legend, name, choices, chosen, onchange) => el('fieldset', { onchange }, el('legend', { class: 'mb-1 font-semibold text-ink' }, legend),
  el('div', { class: 'flex flex-wrap gap-x-5 gap-y-1' }, choices.map(([value, label]) =>
    el('label', { class: 'check' }, el('input', { type: 'radio', name, value, checked: value === chosen }), label))))

/** `submit` runs a rule. It returns an error text, which the form shows, or nothing. */
export function form(submitLabel, submit, children, { tone = 'primary', extra = [] } = {}) {
  const error = el('p', { class: 'text-danger empty:hidden', role: 'alert' })
  return el('form', {
    class: 'grid grid-cols-1 gap-4', novalidate: true,
    onsubmit: event => {
      event.preventDefault()
      error.textContent = submit() ?? ''
    },
  }, ...children, error, row(button(submitLabel, null, { tone, type: 'submit' }), ...extra))
}

/** An action can replace the button that opened the dialog. */
function returnFocus(opener) {
  if (opener.isConnected) return
  const label = opener.getAttribute('aria-label') ?? opener.textContent
  const twin = [...document.querySelectorAll('button')].find(node => (node.getAttribute('aria-label') ?? node.textContent) === label)
  const next = twin ?? document.querySelector('h1')
  next?.focus()
}

export function dialog(title, content) {
  const opener = document.activeElement
  const box = el('dialog', {
    class: 'dialog', 'aria-label': title,
    onclose: () => {
      box.remove()
      returnFocus(opener)
    },
  })
  const close = () => box.close()
  box.append(el('div', { class: 'mb-4 flex items-start justify-between gap-4' }, el('h2', { class: 'text-lg' }, title), button('Close', close, { small: true })), content(close))
  document.body.append(box)
  box.showModal()
}

export function formDialog(title, submitLabel, submit, children, settings) {
  dialog(title, close => form(submitLabel, () => {
    const error = submit()
    if (!error) close()
    return error
  }, children, settings))
}

export const confirmDialog = (title, text, submitLabel, submit) =>
  formDialog(title, submitLabel, submit, [el('p', {}, text)], { tone: 'danger' })
