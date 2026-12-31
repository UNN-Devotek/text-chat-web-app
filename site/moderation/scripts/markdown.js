import { el } from './dom.js'

/** The part of the Discord text format that embeds use. */
const INLINE = [
  [/`([^`\n]+)`/, ([, text]) => el('code', {}, text)],
  [/\*\*([^]+?)\*\*/, ([, text]) => el('strong', { class: 'text-ink' }, inline(text))],
  [/__([^]+?)__/, ([, text]) => el('u', {}, inline(text))],
  [/~~([^]+?)~~/, ([, text]) => el('s', {}, inline(text))],
  [/\*([^\s*][^*]*)\*/, ([, text]) => el('em', {}, inline(text))],
  [/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/, ([, text, url]) => el('a', { class: 'link', href: url, target: '_blank', rel: 'noopener noreferrer' }, text)],
]

export function inline(text) {
  const matches = INLINE.map(([pattern, create]) => ({ match: pattern.exec(text), create })).filter(({ match }) => match)
  if (!matches.length) return [text]
  const { match, create } = matches.reduce((first, next) => next.match.index < first.match.index ? next : first)
  return [text.slice(0, match.index), create(match), ...inline(text.slice(match.index + match[0].length))]
}

const BLOCKS = [
  [/^#{1,3}\s+(.*)/, text => el('p', { class: 'text-lg font-bold text-ink' }, inline(text))],
  [/^>\s(.*)/, text => el('blockquote', { class: 'border-l-4 border-line pl-3' }, inline(text))],
  [/^[-*]\s+(.*)/, text => el('p', { class: 'bullet' }, inline(text))],
]

export const markdown = text => text.split('\n').map(line => {
  for (const [pattern, create] of BLOCKS) {
    const match = pattern.exec(line)
    if (match) return create(match[1])
  }
  return el('p', { class: 'min-h-3' }, inline(line))
})
