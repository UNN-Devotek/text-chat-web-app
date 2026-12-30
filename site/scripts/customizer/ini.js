import { defaultSettings, parseValue, SCHEMA } from './schema.js'

const LEGACY_KEYS = { enableRandomNameColors: 'enableNameColors' }

export function serialize(settings) {
  const lines = []
  for (const [section, fields] of Object.entries(SCHEMA)) {
    if (section) lines.push(`[${section}]`)
    for (const key of Object.keys(fields)) lines.push(`${key} = ${settings[section][key]}`)
  }
  return lines.join('\r\n') + '\r\n'
}

/**
 * Invalid and missing keys keep their default.
 * @returns {{settings: object, found: number, problems: {line: number, message: string}[]}}
 */
export function parse(text) {
  const settings = defaultSettings()
  const problems = []
  let section = ''
  let found = 0
  text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/).forEach((raw, index) => {
    const report = message => problems.push({ line: index + 1, message })
    const line = raw.trim()
    if (!line || line.startsWith(';') || line.startsWith('#')) return
    const header = /^\[(.*)\]$/.exec(line)
    if (header) {
      section = header[1]
      if (!Object.hasOwn(SCHEMA, section)) return report(`Unknown section "${section}"`)
      // The mod uses only the last copy of a repeated section.
      settings[section] = defaultSettings()[section]
      return
    }
    const separator = line.indexOf('=')
    if (separator < 0) return report('Not a "key = value" line')
    const written = line.slice(0, separator).trim()
    const key = Object.hasOwn(LEGACY_KEYS, written) ? LEGACY_KEYS[written] : written
    if (!Object.hasOwn(SCHEMA, section)) return
    if (!Object.hasOwn(SCHEMA[section], key)) return report(`Unknown key "${written}"`)
    const value = parseValue(SCHEMA[section][key], line.slice(separator + 1))
    if (value === undefined) return report(`"${written}" has a value that the mod could reject`)
    settings[section][key] = value
    found += 1
  })
  return { settings, found, problems }
}
