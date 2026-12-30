const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00A0' }
const HIDDEN = new Set(['script', 'style', 'template', 'iframe', 'object', 'svg', 'math'])
const STYLES = { b: 'bold', i: 'italic', u: 'underline' }
const TOKEN = /<(\/?)([a-z][a-z0-9]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|&(#\d{1,7}|#x[0-9a-f]{1,6}|[a-z]+);|[^<&]+|[<&]/gi

const decode = entity => {
  if (!entity.startsWith('#')) return ENTITIES[entity.toLowerCase()] ?? `&${entity};`
  const code = /^#x/i.test(entity) ? parseInt(entity.slice(2), 16) : Number(entity.slice(1))
  return code > 31 && code <= 0x10FFFF && (code < 0xD800 || code > 0xDFFF) ? String.fromCodePoint(code) : ''
}

export const hexColor = value => {
  const digits = /^#?([0-9a-f]{6})$/i.exec(value ?? '')?.[1]
  return digits ? `#${digits.toUpperCase()}` : null
}

const fontColor = attributes => {
  const value = /\bcolor\s*=\s*["']?([^"'\s>]+)/i.exec(attributes)?.[1] ?? ''
  return value.includes('[[MENTION_COLOR]]') ? 'mention' : hexColor(value)
}

/**
 * Splits relay markup into plain text spans. Only b, i, u and font color have an effect.
 * @returns {{text: string, bold: boolean, italic: boolean, underline: boolean, color: string | null}[]}
 */
export function toSpans(markup) {
  const spans = []
  const depth = { bold: 0, italic: 0, underline: 0 }
  const colors = []
  let hidden = null
  const push = text => {
    if (hidden || !text) return
    spans.push({
      text, bold: depth.bold > 0, italic: depth.italic > 0, underline: depth.underline > 0,
      color: colors.findLast(Boolean) ?? null,
    })
  }
  for (const [token, slash, name, attributes, entity] of markup.matchAll(TOKEN)) {
    const tag = name?.toLowerCase()
    if (hidden) {
      if (slash && tag === hidden) hidden = null
    } else if (!tag) push(entity ? decode(entity) : token)
    else if (HIDDEN.has(tag)) hidden = slash ? null : tag
    else if (tag === 'br') push('\n')
    else if (tag === 'font') slash ? colors.pop() : colors.push(fontColor(attributes))
    else if (Object.hasOwn(STYLES, tag)) depth[STYLES[tag]] = Math.max(0, depth[STYLES[tag]] + (slash ? -1 : 1))
  }
  return spans
}
