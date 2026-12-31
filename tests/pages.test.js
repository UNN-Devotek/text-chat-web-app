import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { test } from 'node:test'

const PAGES = ['index.html', '404.html', 'customize/index.html', 'moderation/index.html', 'ban-appeals/index.html']
const read = path => readFile(new URL(`../site/${path}`, import.meta.url), 'utf8')
const shared = html => ['header', 'footer'].map(tag =>
  new RegExp(`<${tag} [\\s\\S]*</${tag}>`).exec(html)[0].replace(' aria-current="page"', ''))

test('all pages have the same header and footer', async () => {
  const [first, ...others] = (await Promise.all(PAGES.map(read))).map(shared)
  others.forEach((page, index) => assert.deepEqual(page, first, PAGES[index + 1]))
})

test('pages have no inline script or style, which the security policy blocks', async () => {
  for (const page of PAGES) assert.doesNotMatch(await read(page), /<style|\sstyle=|\son\w+=|<script(?![^>]*\ssrc=)/, page)
})

test('the tools do not use files of each other', async () => {
  for (const [tool, other] of [['customize', 'moderation'], ['moderation', 'customize']]) {
    const files = await readdir(new URL(`../site/${tool}/`, import.meta.url), { recursive: true })
    for (const file of files.filter(name => /\.(js|css)$/.test(name))) {
      assert.doesNotMatch(await read(`${tool}/${file}`), new RegExp(`['"(/.]${other}/`), file)
    }
  }
})
