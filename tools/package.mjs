import { spawnSync } from 'node:child_process'
import { build } from 'vite'
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const release = join(root, 'release')
await mkdir(release, { recursive: true })
const assets = {}
async function embed(name, mime) {
  assets[name] = 'data:' + mime + ';base64,' + (await readFile(join(root, 'public', name))).toString('base64')
}
await embed('photonarium.svg', 'image/svg+xml')
for (const name of await readdir(join(root, 'public', 'components'))) {
  if (name.endsWith('.webp')) await embed('components/' + name, 'image/webp')
}
const result = await build({
  root,
  mode: 'portable',
  logLevel: 'warn',
  define: { __BUNDLED_ASSETS__: JSON.stringify(assets) },
  build: {
    write: false,
    copyPublicDir: false,
    assetsInlineLimit: Infinity,
    cssCodeSplit: false,
    modulePreload: false,
    chunkSizeWarningLimit: 2400,
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const files = result.output
const get = (pattern) => {
  const list = files.filter((x) => pattern.test(x.fileName))
  if (list.length !== 1)
    throw Error('Expected one ' + pattern + ' in ' + files.map((v) => v.fileName).join(', '))
  return list[0]
}
const js = get(/\.js$/)
const css = get(/\.css$/)
const index = get(/\.html$/)
if (files.some((x) => /\.(woff2|webp)$/.test(x.fileName))) throw Error('Unexpected external assets')
let notices = ''
for (const lib of [
  'react',
  'react-dom',
  'scheduler',
  'three',
  'lucide-react',
  '@fontsource-variable/geist',
  '@fontsource-variable/geist-mono',
]) {
  const base = join(root, 'node_modules', lib)
  const meta = JSON.parse(await readFile(join(base, 'package.json'), 'utf8'))
  notices +=
    '\n' +
    lib +
    ' ' +
    meta.version +
    '\n' +
    '='.repeat(60) +
    '\n' +
    (await readFile(join(base, 'LICENSE'), 'utf8')) +
    '\n'
}
const html = String(index.source)
  .replace(
    '</body>',
    () =>
      '<script type="text/plain" id="third-party-notices">' +
      notices.replace(/<\/script/gi, '<\\/script') +
      '</script>\n  </body>',
  )
  .replace('./photonarium.svg', () => assets['photonarium.svg'])
  .replace(
    /<script [^>]*src="[^"]+\.js"><\/script>/,
    () => '<script type="module">' + js.code.replace(/<\/script/gi, '<\\/script') + '</script>',
  )
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css.source + '</style>')
if (
  !html.includes('<style>') ||
  !html.includes('<script type="module">') ||
  html.includes('src="./assets/') ||
  html.includes('href="./assets/')
)
  throw Error('Inline release assembly failed')
// Check the exact inline module as parsed by an HTML reader. Text inside
// bundled manuals or worker strings must never pick up template markup.
const moduleText = html.match(/<script type="module">([\s\S]*?)<\/script>/i)?.[1]
if (!moduleText || moduleText !== js.code.replace(/<\/script/gi, '<\\/script'))
  throw Error('Portable script was changed by template assembly')
const check = spawnSync(process.execPath, ['--input-type=module', '--check'], {
  input: moduleText,
  encoding: 'utf8',
})
if (check.status !== 0)
  throw Error('Invalid inline JavaScript: ' + (check.stderr?.slice(-1100) ?? check.error))
await writeFile(join(release, 'Photonarium.html'), html)
await writeFile(join(root, 'THIRD_PARTY_NOTICES.txt'), notices.trim() + '\n')
console.log(
  'Portable build: release/Photonarium.html (' +
    (Buffer.byteLength(html) / 1e6).toFixed(2) +
    ' MB), ' +
    Object.keys(assets).length +
    ' images included.',
)
