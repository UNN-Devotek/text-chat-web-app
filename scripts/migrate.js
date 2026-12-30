import { readFile, writeFile } from 'node:fs/promises'
import { CURRENT_VERSION, migrate } from '../site/scripts/customizer/design.js'

const PRESETS = new URL('../site/presets.json', import.meta.url)

const presets = JSON.parse(await readFile(PRESETS, 'utf8'))
const pending = presets.filter(({ design }) => design.version !== CURRENT_VERSION).map(({ name }) => name)
const migrated = presets.map(preset => ({ ...preset, design: migrate(preset.design) }))

if (!pending.length) {
  console.log(`All presets are at version ${CURRENT_VERSION}`)
} else if (process.argv.includes('--check')) {
  console.error(`Run "npm run migrate". Presets with an old version: ${pending.join(', ')}`)
  process.exitCode = 1
} else {
  await writeFile(PRESETS, JSON.stringify(migrated, null, 2) + '\n')
  console.log(`Migrated to version ${CURRENT_VERSION}: ${pending.join(', ')}`)
}
