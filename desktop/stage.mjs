import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
await mkdir('lab', { recursive: true })
await copyFile('../release/Photonarium.html', 'lab/Photonarium.html')
await copyFile('assets/icon.png', 'lab/icon.png')
await copyFile('../THIRD_PARTY_NOTICES.txt', 'lab/THIRD_PARTY_NOTICES.txt')
const manual = await readFile('../docs/Photonarium Manual.html', 'utf8')
const links = [...manual.matchAll(/href="(https:\/\/[^"]+)"/g)].map(
  (m) => new URL(m[1].replaceAll('&amp;', '&')).href,
)
await writeFile('lab/references.json', JSON.stringify(links))
