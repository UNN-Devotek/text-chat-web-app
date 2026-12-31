import { defaultSettings, mapSchema, parseValue } from './schema.js'

/** MIGRATIONS[n] turns a design of version n + 1 into version n + 2. Never edit a released entry. */
export const MIGRATIONS = []
export const CURRENT_VERSION = MIGRATIONS.length + 1

export const SCREEN_LIMITS = { min: 320, max: 16384 }
const DEFAULT_SCREEN = { width: 1920, height: 1080 }

export const defaultDesign = () => ({
  version: CURRENT_VERSION, screen: { ...DEFAULT_SCREEN }, settings: defaultSettings(),
})

export function migrate(design, migrations = MIGRATIONS) {
  const latest = migrations.length + 1
  if (!Number.isInteger(design?.version) || design.version < 1 || design.version > latest) {
    throw new Error(`Unsupported design version ${design?.version}`)
  }
  return migrations.slice(design.version - 1)
    .reduce((current, step, index) => ({ ...step(current), version: design.version + index + 1 }), design)
}

export const isScreenSide = value =>
  Number.isInteger(value) && value >= SCREEN_LIMITS.min && value <= SCREEN_LIMITS.max

/** Accepts stored data of any origin. Invalid parts fall back to their default. */
export function readDesign(stored) {
  const design = migrate(stored)
  const { width, height } = design.screen ?? {}
  return {
    version: CURRENT_VERSION,
    screen: isScreenSide(width) && isScreenSide(height) ? { width, height } : { ...DEFAULT_SCREEN },
    settings: mapSchema((field, section, key) =>
      parseValue(field, design.settings?.[section]?.[key] ?? '') ?? field.default),
  }
}

/** A theme holds only the settings that it changes. */
export const applyTheme = (settings, theme) => mapSchema((_, section, key) => theme[section]?.[key] ?? settings[section][key])

export const hasTheme = (settings, theme) => Object.entries(theme).every(([section, values]) =>
  Object.entries(values).every(([key, value]) => settings[section][key] === value))
