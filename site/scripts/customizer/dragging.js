import { chatRect, clampPosition, ENTRY_HEIGHT, resizeRect, TAB_HEIGHT } from './geometry.js'
import { SCHEMA } from './schema.js'

const FRAME_EXTRA = TAB_HEIGHT + ENTRY_HEIGHT
const SMALLEST = { minWidth: 200, minHeight: FRAME_EXTRA + 30 }
const EDGES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
const CLICK_DISTANCE = 4

/**
 * Moves and resizes the chat with pointer and keyboard.
 * @param {HTMLButtonElement} frame
 * @param {object} target
 * @param {() => object} target.settings
 * @param {() => object} target.area visible stage area
 * @param {() => number} target.pixelsPerUnit
 * @param {() => void} target.begin called before a pointer drag
 * @param {() => void} target.end called after a pointer drag, before commit, cancel or click
 * @param {(rect: object) => void} target.move
 * @param {() => void} target.commit
 * @param {() => void} target.cancel
 * @param {(x: number, y: number) => void} target.click position inside the chat in stage units
 */
export function makeDraggable(frame, target) {
  const limits = () => {
    const area = target.area()
    return {
      ...SMALLEST, left: Math.ceil(area.left), top: Math.ceil(area.top),
      right: Math.floor(area.left + area.width), bottom: Math.floor(area.top + area.height),
    }
  }
  const apply = (start, edges, dx, dy) => target.move(edges
    ? resizeRect(start, edges, dx, dy, limits())
    : { ...start, ...clampPosition({ x: start.x + dx, y: start.y + dy }, start, target.area()) })

  for (const edges of EDGES) {
    const handle = document.createElement('span')
    handle.className = `handle handle-${edges}`
    handle.dataset.edges = edges
    frame.append(handle)
  }

  let drag = null
  frame.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return
    frame.setPointerCapture(event.pointerId)
    target.begin()
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, edges: event.target.dataset.edges, start: chatRect(target.settings()), moved: false }
  })
  frame.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return
    const dx = event.clientX - drag.x
    const dy = event.clientY - drag.y
    drag.moved ||= Math.hypot(dx, dy) >= CLICK_DISTANCE
    if (drag.moved) apply(drag.start, drag.edges, dx / target.pixelsPerUnit(), dy / target.pixelsPerUnit())
  })
  frame.addEventListener('pointerup', event => {
    if (event.pointerId !== drag?.id) return
    const { moved } = drag
    const bounds = frame.getBoundingClientRect()
    const scale = target.pixelsPerUnit()
    drag = null
    target.end()
    if (moved) target.commit()
    else target.click((event.clientX - bounds.left) / scale, (event.clientY - bounds.top) / scale)
  })
  const abort = () => {
    if (!drag) return
    drag = null
    target.end()
    target.cancel()
  }
  frame.addEventListener('pointercancel', abort)

  frame.addEventListener('keydown', event => {
    if (event.key === 'Escape') return abort()
    const arrow = ARROWS[event.key]
    if (!arrow || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    const step = event.shiftKey ? 10 : 1
    apply(chatRect(target.settings()), event.altKey ? 'se' : '', arrow[0] * step, arrow[1] * step)
  })
  frame.addEventListener('keyup', event => {
    if (ARROWS[event.key]) target.commit()
  })
}

/** Settings of a chat rectangle that includes tabs and entry box. */
export const rectToBox = ({ x, y, width, height }) => Object.fromEntries(Object.entries({
  'chatBoxLocation-X-Coordinate': x,
  'chatBoxLocation-Y-Coordinate': y,
  chatBoxWidth: width,
  chatBoxHeight: height - FRAME_EXTRA,
}).map(([key, value]) => {
  const { min, max } = SCHEMA.chatBoxSettings[key]
  return [key, Math.max(min, Math.min(value, max))]
}))
