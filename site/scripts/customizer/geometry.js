/** The mod draws in stage units. The game scales this stage to the screen and centers it. */
export const STAGE = { width: 1920, height: 1080 }
export const TAB_HEIGHT = 30
export const ENTRY_HEIGHT = 24
const USER_LIST_SCALE = 0.8333
const USER_LIST_EXTRA_HEIGHT = 24

/** Visible stage area: offsets are negative on screens wider or taller than 16:9. */
export function visibleArea({ width, height }) {
  const scale = Math.min(width / STAGE.width, height / STAGE.height)
  const area = { width: width / scale, height: height / scale }
  return { scale, left: (STAGE.width - area.width) / 2, top: (STAGE.height - area.height) / 2, ...area }
}

export function chatRect(settings) {
  const box = settings.chatBoxSettings
  return {
    x: box['chatBoxLocation-X-Coordinate'],
    y: box['chatBoxLocation-Y-Coordinate'],
    width: box.chatBoxWidth,
    height: TAB_HEIGHT + box.chatBoxHeight + ENTRY_HEIGHT,
  }
}

export function userListRect({ chatBoxSettings, chatBoxTabSettings, userListSettings }) {
  return {
    x: chatBoxSettings.chatBoxWidth,
    y: chatBoxTabSettings.showChatBoxTabs ? 0 : TAB_HEIGHT,
    width: userListSettings.userListWidth * USER_LIST_SCALE,
    height: userListSettings.userListHeight + USER_LIST_EXTRA_HEIGHT,
    textScale: USER_LIST_SCALE,
  }
}

/** The chat with the user list, if the player shows it. */
export function fullRect(settings) {
  const chat = chatRect(settings)
  if (!settings.userListSettings.showUserList) return chat
  const list = userListRect(settings)
  return { ...chat, width: chat.width + list.width, height: Math.max(chat.height, list.y + list.height) }
}

const clamp = (value, min, max) => Math.max(min, Math.min(value, Math.max(min, max)))

/** Keeps the chat inside the visible area. The top left corner wins if it does not fit. */
export function clampPosition({ x, y }, size, area) {
  const left = Math.ceil(area.left)
  const top = Math.ceil(area.top)
  return {
    x: clamp(Math.round(x), left, Math.floor(area.left + area.width - size.width)),
    y: clamp(Math.round(y), top, Math.floor(area.top + area.height - size.height)),
  }
}

/** @param {number} column 0 left, 0.5 center, 1 right. @param {number} row 0 top, 0.5 middle, 1 bottom. */
export const anchorPosition = (column, row, size, area) => clampPosition({
  x: area.left + (area.width - size.width) * column,
  y: area.top + (area.height - size.height) * row,
}, size, area)

/**
 * @param {{x: number, y: number, width: number, height: number}} start
 * @param {string} edges any of n, e, s and w
 */
export function resizeRect(start, edges, dx, dy, limits) {
  const next = { ...start }
  if (edges.includes('e')) next.width = clamp(start.width + dx, limits.minWidth, limits.right - start.x)
  if (edges.includes('s')) next.height = clamp(start.height + dy, limits.minHeight, limits.bottom - start.y)
  if (edges.includes('w')) {
    next.width = clamp(start.width - dx, limits.minWidth, start.x + start.width - limits.left)
    next.x = start.x + start.width - next.width
  }
  if (edges.includes('n')) {
    next.height = clamp(start.height - dy, limits.minHeight, start.y + start.height - limits.top)
    next.y = start.y + start.height - next.height
  }
  return Object.fromEntries(Object.entries(next).map(([key, value]) => [key, Math.round(value)]))
}
