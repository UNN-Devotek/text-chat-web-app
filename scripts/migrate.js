import { readFile, writeFile } from 'node:fs/promises'
import { CURRENT_VERSION, migrate } from '../site/customize/scripts/design.js'

const THEMES = new URL('../site/customize/themes.json', import.meta.url)

const themes = JSON.parse(await readFile(THEMES, 'utf8'))
const pending = themes.filter(({ version }) => version !== CURRENT_VERSION).map(({ name }) => name)
const migrated = themes.map(theme => migrate(theme))

if (!pending.length) {
  console.log(`All themes are at version ${CURRENT_VERSION}`)
} else if (process.argv.includes('--check')) {
  console.error(`Run "npm run migrate". Themes with an old version: ${pending.join(', ')}`)
  process.exitCode = 1
} else {
  await writeFile(THEMES, JSON.stringify(migrated, null, 2) + '\n')
  console.log(`Migrated to version ${CURRENT_VERSION}: ${pending.join(', ')}`)
}
