import { dialog, el, row } from './dom.js'

const TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp']

/** Invented evidence is a list of chat lines instead of a picture file. */
function drawLines(state, lines) {
  return el('div', { class: 'capture' }, lines.map(([channelId, name, text]) => {
    const channel = state.channels.find(({ id }) => id === channelId)
    const tag = el('span', {}, `[${channel?.name ?? 'Chat'}] `)
    tag.style.color = channel?.color ?? ''
    return el('p', {}, tag, el('b', {}, `${name}: `), text)
  }))
}

function drawPicture(state, { lines, url, name }) {
  if (lines) return drawLines(state, lines)
  if (url) return el('img', { src: url, alt: name, class: 'mx-auto max-h-[70dvh]' })
  return el('p', { class: 'capture text-muted' }, 'The demo does not keep your picture after a reload.')
}

const drawText = ({ text }) => el('pre', { class: 'log' }, text)

/** All cards have one size and cut long contents. A click shows everything. */
export function fileCard(state, item) {
  const isText = item.type === 'text'
  const name = isText ? 'Chat log' : item.name
  const draw = () => isText ? drawText(item) : drawPicture(state, item)
  return el('button', { type: 'button', class: 'file-card', 'aria-label': `Enlarge ${name}`, onclick: () => dialog(name, draw) },
    el('span', { class: 'file-card-content' }, draw()), el('span', { class: 'file-card-name' }, name))
}

export const fileCards = (state, items) => el('div', { class: 'file-grid' }, items.map(item => fileCard(state, item)))

/** The files stay in the browser. */
export function picturePicker(label, { most, megabytes }) {
  let files = []
  const list = el('ul', { class: 'text-sm text-muted' })
  const control = el('input', {
    type: 'file', multiple: true, accept: TYPES.join(), class: 'file-input',
    onchange: () => {
      const picked = [...control.files]
      files = picked.filter(({ type, size }) => TYPES.includes(type) && size <= megabytes * 1024 * 1024).slice(0, most)
      list.replaceChildren(...files.map(({ name }) => el('li', {}, name)),
        ...(files.length < picked.length ? [el('li', { class: 'text-warning' }, `${picked.length - files.length} not added. The limit is ${most} pictures of ${megabytes} MB.`)] : []))
    },
  })
  return {
    node: el('div', { class: 'grid gap-1' }, el('label', { class: 'grid gap-1 font-semibold text-ink' }, label, row(control)),
      el('p', { class: 'text-sm font-normal text-muted' }, `PNG, JPG, GIF or WebP. Up to ${most} pictures of ${megabytes} MB. They stay in your browser.`), list),
    read: () => files.map(file => ({ type: 'picture', name: file.name, url: URL.createObjectURL(file) })),
  }
}
