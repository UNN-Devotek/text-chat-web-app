import { spawn } from 'node:child_process'
import { watch } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const SITE = fileURLToPath(new URL('../site/', import.meta.url))
const PORT = 8080
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
}
const RELOAD_CLIENT = "new EventSource('/dev/reload').onmessage = () => location.reload()"

// The pages must work under the policy of the production server.
const POLICY = /Content-Security-Policy "([^"]+)"/.exec(
  await readFile(new URL('../deploy/nginx.conf', import.meta.url), 'utf8'))[1]

const browsers = new Set()
let timer
watch(SITE, { recursive: true }, () => {
  clearTimeout(timer)
  timer = setTimeout(() => browsers.forEach(browser => browser.write('data: changed\n\n')), 100)
})

const css = spawn('npm', ['run', 'css', '--', '--watch=always'], { stdio: 'inherit' })
css.on('exit', code => process.exit(code ?? 1))

async function send(response, status, path) {
  const body = await readFile(join(SITE, path))
  const type = extname(path)
  response.writeHead(status, { 'content-type': TYPES[type] ?? 'application/octet-stream', 'cache-control': 'no-store', 'content-security-policy': POLICY })
  response.end(type === '.html' ? `${body}<script src="/dev/reload.js"></script>` : body)
}

createServer(async (request, response) => {
  try {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://localhost').pathname))
    if (path === '/dev/reload.js') return response.writeHead(200, { 'content-type': TYPES['.js'] }).end(RELOAD_CLIENT)
    if (path === '/dev/reload') {
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      browsers.add(response)
      return response.on('close', () => browsers.delete(response))
    }
    await send(response, 200, extname(path) ? path : join(path, 'index.html'))
  } catch {
    await send(response, 404, '404.html')
  }
}).listen(PORT, () => console.log(`Serving site/ on port ${PORT}`))

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => css.kill() && process.exit())
