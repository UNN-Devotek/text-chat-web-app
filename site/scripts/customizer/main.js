import presets from '../../presets.json' with { type: 'json' }
import themes from '../../themes.json' with { type: 'json' }
import { drawChat } from './chatView.js'
import { applyTheme, CURRENT_VERSION, defaultDesign, hasTheme, isScreenSide, readDesign, SCREEN_LIMITS } from './design.js'
import { makeDraggable, rectToBox } from './dragging.js'
import { createFields, GROUPS } from './fields.js'
import { anchorPosition, chatRect, clampPosition, fullRect, STAGE, TAB_HEIGHT, visibleArea } from './geometry.js'
import { parse, serialize } from './ini.js'
import { TABS } from './messages.js'
import { createStore } from './store.js'

const STORAGE_KEY = 'text-chat-design'
const LARGEST_INI = 100_000
const CLOSE_UP_FILL = 0.9

const byId = id => document.getElementById(id)
const screenBox = byId('screen')
const stage = byId('stage')
const chat = byId('chat')
const frame = byId('chat-frame')
const status = byId('status')

const view = { tab: 0, open: true, closeUp: false }
let customScene = null
// A moving camera would change the scale under the pointer.
let dragCamera = null

function loadDesign() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored ? readDesign(JSON.parse(stored)) : defaultDesign()
  } catch (error) {
    console.warn('The saved design could not be read.', error)
    return defaultDesign()
  }
}

function saveDesign(design) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(design))
  } catch (error) {
    console.warn('The design could not be saved.', error)
  }
}

function showProblems(problems) {
  byId('import-problems').replaceChildren(...problems.map(({ line, message }) =>
    Object.assign(document.createElement('li'), { textContent: `Line ${line}: ${message}` })))
}

const announce = message => { status.textContent = message }
const area = () => visibleArea(store.value.screen)

/** Shows the whole screen, or enlarges the part around the chat. */
function camera() {
  if (dragCamera) return dragCamera
  const visible = area()
  const whole = { scale: screenBox.clientWidth / visible.width, x: visible.left, y: visible.top }
  if (!view.closeUp) return whole
  const rect = chatRect(store.value.settings)
  const scale = Math.max(whole.scale, CLOSE_UP_FILL * Math.min(screenBox.clientWidth / rect.width, screenBox.clientHeight / rect.height))
  const start = (from, size, position, length, pixels) =>
    Math.max(from, Math.min(from + size - pixels / scale, position + length / 2 - pixels / scale / 2))
  return {
    scale,
    x: start(visible.left, visible.width, rect.x, rect.width, screenBox.clientWidth),
    y: start(visible.top, visible.height, rect.y, rect.height, screenBox.clientHeight),
  }
}

function drawScreen() {
  const { screen, settings } = store.value
  const visible = area()
  screenBox.style.setProperty('--screen-ratio', screen.width / screen.height)
  const { scale, x, y } = camera()
  stage.style.transform = `scale(${scale}) translate(${-x}px, ${-y}px)`
  Object.assign(byId('scene').style, {
    left: `${visible.left}px`, top: `${visible.top}px`, width: `${visible.width}px`, height: `${visible.height}px`,
  })
  drawChat(chat, settings, view)
  byId('tab').disabled = !settings.chatBoxTabSettings.showChatBoxTabs
  const rect = chatRect(settings)
  Object.assign(frame.style, { left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px` })
  // Handles keep their size on the page at every zoom.
  frame.style.setProperty('--unit', `${1 / scale}px`)
}

function warnings({ screen, settings }) {
  const visible = area()
  const isOutside = ({ x, y, width, height }) => x < visible.left || y < visible.top
    || x + width > visible.left + visible.width || y + height > visible.top + visible.height
  const chatOutside = isOutside(chatRect(settings))
  const { x, y } = chatRect(settings)
  const wide = Math.abs(screen.width / screen.height - STAGE.width / STAGE.height) > 0.01
  return [
    settings[''].bridgeMode && 'Bridge mode is on. The game shows no chat window.',
    chatOutside && 'Part of the chat is outside the screen.',
    !chatOutside && isOutside(fullRect(settings)) && 'Part of the user list is outside the screen. It shows on the Server tab.',
    settings.miscellaneousSettings.defaultToGlobalChat && !settings.channelVisibilitySettings.showGlobal
      && 'Global stays visible while "Start in Global" is on.',
    wide && 'This screen is not 16:9. The position here is an estimate, so check it in the game.',
    (x < 0 || y < 0) && 'A negative position is not tested in the game yet.',
  ].filter(Boolean)
}

function showWarnings(design) {
  byId('warnings').replaceChildren(...warnings(design).map(text =>
    Object.assign(document.createElement('li'), { textContent: text })))
}

function showResolution() {
  const { width, height } = store.value.screen
  const select = byId('resolution')
  const known = [...select.options].find(option => option.value === `${width}x${height}`)
  select.value = known?.value ?? 'custom'
  for (const [id, value] of [['screen-width', width], ['screen-height', height]]) {
    byId(id).value = value
  }
}

function render(design) {
  drawScreen()
  updateFields.forEach(update => update(design.settings))
  showWarnings(design)
  showResolution()
  byId('theme').value = themes.find(({ settings }) => hasTheme(design.settings, settings))?.name ?? ''
  byId('output').value = serialize(design.settings)
  byId('undo').disabled = !store.canUndo
  byId('redo').disabled = !store.canRedo
  saveDesign(design)
}

const store = createStore(loadDesign(), design => render(design))

const withValues = (section, values) => {
  const { settings } = store.value
  return { ...store.value, settings: { ...settings, [section]: { ...settings[section], ...values } } }
}
const placeChat = rect => store.change(withValues('chatBoxSettings', rectToBox(rect)))

function commitPosition() {
  store.commit()
  const { x, y, width, height } = chatRect(store.value.settings)
  announce(`Chat at ${x}, ${y}. Size ${width} by ${height}.`)
}

const updateFields = Object.entries(GROUPS).map(([group, fields]) => createFields(
  document.querySelector(`[data-fields="${group}"]`), fields, {
    onInput: (section, key, value) => store.change(withValues(section, { [key]: value })),
    onCommit: store.commit,
    onCancel: store.cancel,
  }))

makeDraggable(frame, {
  settings: () => store.value.settings,
  area,
  pixelsPerUnit: () => camera().scale,
  begin: () => { dragCamera = camera() },
  end: () => {
    dragCamera = null
    drawScreen()
  },
  move: placeChat,
  commit: commitPosition,
  cancel: store.cancel,
  click: (x, y) => {
    const { chatBoxSettings, chatBoxTabSettings } = store.value.settings
    if (y > TAB_HEIGHT || !chatBoxTabSettings.showChatBoxTabs) return
    selectTab(Math.min(TABS.length - 1, Math.max(0, Math.floor(x / (chatBoxSettings.chatBoxWidth / TABS.length)))))
  },
})

function selectTab(index) {
  view.tab = index
  byId('tab').value = index
  drawScreen()
}

function setScreen(width, height) {
  if (!isScreenSide(width) || !isScreenSide(height)) {
    showResolution()
    return announce(`Use a width and height from ${SCREEN_LIMITS.min} to ${SCREEN_LIMITS.max}.`)
  }
  const { settings } = store.value
  const rect = chatRect(settings)
  const position = clampPosition(rect, rect, visibleArea({ width, height }))
  store.replace({ ...withValues('chatBoxSettings', rectToBox({ ...rect, ...position })), screen: { width, height } })
}

byId('tab').append(...TABS.map(({ label }, index) => new Option(label, index)))
byId('tab').addEventListener('change', event => selectTab(Number(event.target.value)))
byId('chat-open').addEventListener('change', event => {
  view.open = event.target.checked
  drawScreen()
})
byId('close-up').addEventListener('change', event => {
  view.closeUp = event.target.checked
  drawScreen()
})
byId('show-hud').addEventListener('change', event => { byId('hud').toggleAttribute('hidden', !event.target.checked) })

byId('resolution').addEventListener('change', ({ target }) => {
  if (target.value === 'custom') return byId('screen-width').focus()
  setScreen(...target.value.split('x').map(Number))
})
for (const id of ['screen-width', 'screen-height']) {
  byId(id).addEventListener('change', () => setScreen(Number(byId('screen-width').value), Number(byId('screen-height').value)))
}

byId('background').addEventListener('change', ({ target }) => {
  if (target.value === 'custom' && !customScene) {
    target.value = byId('scene').dataset.scene
    return byId('scene-file').click()
  }
  showScene(target.value)
})
byId('scene-pick').addEventListener('click', () => byId('scene-file').click())
byId('scene-file').addEventListener('change', async ({ target }) => {
  const [file] = target.files
  target.value = ''
  if (!file) return
  const url = URL.createObjectURL(file)
  try {
    const image = Object.assign(new Image(), { src: url })
    await image.decode()
  } catch {
    URL.revokeObjectURL(url)
    return announce('This file is not a picture that the browser can show.')
  }
  if (customScene) URL.revokeObjectURL(customScene)
  customScene = url
  showScene('custom')
})

function showScene(name) {
  const scene = byId('scene')
  scene.dataset.scene = name
  scene.style.backgroundImage = name === 'custom' ? `url("${customScene}")` : ''
  byId('background').value = name
  byId('scene-pick').hidden = name !== 'custom'
}

document.querySelectorAll('[data-anchor]').forEach(button => button.addEventListener('click', () => {
  const [column, row] = button.dataset.anchor.split(' ').map(Number)
  const { settings } = store.value
  placeChat({ ...chatRect(settings), ...anchorPosition(column, row, fullRect(settings), area()) })
  commitPosition()
}))

byId('presets').append(...presets.map(({ name, design }) => {
  const button = Object.assign(document.createElement('button'), { type: 'button', className: 'button', textContent: name })
  button.addEventListener('click', () => {
    store.replace({ version: CURRENT_VERSION, screen: store.value.screen, settings: readDesign(design).settings })
    showProblems([])
    announce(`Applied the style ${name}. Undo brings your design back.`)
  })
  return button
}))

byId('theme').append(...themes.map(({ name }) => new Option(name)))
byId('theme').addEventListener('change', ({ target }) => {
  const { settings } = themes.find(({ name }) => name === target.value)
  store.replace({ ...store.value, settings: applyTheme(store.value.settings, settings) })
  announce(`Applied the colors of ${target.value}. Position, size and channels stay.`)
})

byId('undo').addEventListener('click', store.undo)
byId('redo').addEventListener('click', store.redo)
byId('reset').addEventListener('click', () => {
  store.replace({ ...defaultDesign(), screen: store.value.screen })
  showProblems([])
  announce('Back to the standard settings of the mod. Undo brings your design back.')
})
document.addEventListener('keydown', event => {
  const typing = event.target.matches('textarea, input:not([type="checkbox"], [type="range"], [type="color"])')
  if (typing || !(event.ctrlKey || event.metaKey) || event.altKey) return
  const key = event.key.toLowerCase()
  const action = key === 'y' || (key === 'z' && event.shiftKey) ? store.redo : key === 'z' && store.undo
  if (!action) return
  event.preventDefault()
  action()
})

byId('download').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([serialize(store.value.settings)], { type: 'text/plain' }))
  Object.assign(document.createElement('a'), { href: url, download: 'chatmod.ini' }).click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
  announce('Downloaded chatmod.ini.')
})
byId('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(serialize(store.value.settings))
    announce('Copied the contents of chatmod.ini.')
  } catch {
    byId('output').closest('details').open = true
    byId('output').select()
    announce('The browser blocked copying. The text is selected, so press Ctrl+C.')
  }
})
byId('import').addEventListener('click', () => byId('import-file').click())
byId('import-file').addEventListener('change', async ({ target }) => {
  const [file] = target.files
  target.value = ''
  if (!file) return
  showProblems([])
  if (file.size > LARGEST_INI) return announce('This file is too large for a chatmod.ini.')
  const { settings, found, problems } = parse(await file.text())
  showProblems(problems)
  if (!found) return announce('This file has no settings of the chat mod.')
  store.replace({ ...store.value, settings })
  announce(problems.length
    ? `Opened ${file.name}. ${problems.length} lines were skipped and use the standard value.`
    : `Opened ${file.name}.`)
})

new ResizeObserver(drawScreen).observe(screenBox)
render(store.value)
