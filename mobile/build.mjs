import { build } from 'vite'
import { resolve } from 'node:path'
import { readFile, writeFile } from 'node:fs/promises'
// Replace only UI download imports. Remain on the same project parser and solver.
await build({
  mode: 'mobile',
  build: { outDir: 'mobile/www', emptyOutDir: true },
  plugins: [
    {
      name: 'mobile-shell',
      enforce: 'pre',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          return html
            .replace('/src/main.tsx', '/mobile/entry.ts')
            .replace('initial-scale=1.0', 'initial-scale=1.0, viewport-fit=cover')
        },
      },
      resolveId(source, importer) {
        if (source === '../lab/files' && importer?.replaceAll('\\', '/').includes('/src/ui/'))
          return resolve('mobile/files.ts')
      },
    },
  ],
})
let text = await readFile('THIRD_PARTY_NOTICES.txt', 'utf8')
for (const name of ['core', 'ios', 'android', 'filesystem', 'share'])
  text +=
    '\n@capacitor/' +
    name +
    '\n' +
    (await readFile('mobile/node_modules/@capacitor/' + name + '/LICENSE', 'utf8'))
await writeFile('mobile/www/NOTICES.txt', text)
