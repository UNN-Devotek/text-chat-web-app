import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const lock = JSON.parse(await readFile(new URL('../mod.lock.json', import.meta.url), 'utf8'))
const folder = new URL('../local/mod/', import.meta.url)
const target = new URL(`text-chat-${lock.version}.zip`, folder)
const CLIENT = { 'user-agent': 'nexus-client/1.0' }

async function request(url, headers) {
  const response = await fetch(url, { headers: { ...CLIENT, ...headers }, signal: AbortSignal.timeout(120_000) })
  if (!response.ok) throw new Error(`Nexus Mods answered ${response.status}`)
  return response
}

const apikey = process.env.NEXUS_API_KEY
if (!apikey) throw new Error('NEXUS_API_KEY is empty. A direct download needs the key of a Premium account')

const api = `https://api.nexusmods.com/v1/games/${lock.gameDomain}/mods/${lock.modId}`
const { files } = await (await request(`${api}/files.json?category=main`, { apikey })).json()
const newest = files.reduce((a, b) => (a.uploaded_timestamp > b.uploaded_timestamp ? a : b))
if (newest.file_id !== lock.fileId) console.warn(`mod.lock.json pins ${lock.version}. The newest version is ${newest.version}`)

const [mirror] = await (await request(`${api}/files/${lock.fileId}/download_link.json`, { apikey })).json()
const archive = Buffer.from(await (await request(mirror.URI)).arrayBuffer())
if (createHash('sha256').update(archive).digest('hex') !== lock.sha256) throw new Error('The checksum differs from mod.lock.json')

await mkdir(folder, { recursive: true })
await writeFile(target, archive)
console.log(`Saved Text Chat ${lock.version} to local/mod/`)
