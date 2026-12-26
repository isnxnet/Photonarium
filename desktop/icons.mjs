import sharp from 'sharp'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
const logo = await readFile('public/photonarium.svg', 'utf8')
async function icon(path, width, height = width, ratio = 0.76, bg = '#101115') {
  const side = Math.round(Math.min(width, height) * ratio)
  const svg = Buffer.from(logo.replace('<svg ', '<svg width="' + side + '" height="' + side + '" '))
  const image = sharp({
    create: { width, height, channels: bg ? 3 : 4, background: bg || '#00000000' },
  }).composite([{ input: svg }])
  const output = bg ? sharp(await image.png().toBuffer()).removeAlpha() : image
  await output.png().toFile(path)
}
await mkdir('desktop/assets/appx', { recursive: true })
await icon('desktop/assets/icon.png', 512)
for (const [key, w, h] of [
  ['StoreLogo', 50],
  ['Square150x150Logo', 150],
  ['Square44x44Logo', 44],
  ['Wide310x150Logo', 310, 150],
])
  await icon('desktop/assets/appx/' + key + '.png', w, h)
const ios = 'mobile/ios/App/App/Assets.xcassets/'
await icon(ios + 'AppIcon.appiconset/AppIcon-512@2x.png', 1024)
for (const name of await readdir(ios + 'Splash.imageset'))
  if (name.endsWith('.png')) await icon(ios + 'Splash.imageset/' + name, 2732, 2732, 0.12)
const res = 'mobile/android/app/src/main/res/'
for (const folder of await readdir(res)) {
  if (folder.startsWith('drawable') && (await readdir(res + folder)).includes('splash.png'))
    await icon(res + folder + '/splash.png', 1024, 1024, 0.16)
}
for (const [i, d] of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'].entries()) {
  const base = res + 'mipmap-' + d + '/ic_launcher'
  const scale = [1, 1.5, 2, 3, 4][i]
  for (const end of ['', '_round']) await icon(base + end + '.png', 48 * scale)
  await icon(base + '_foreground.png', 108 * scale, 108 * scale, 0.6, null)
}
await writeFile(
  res + 'values/ic_launcher_background.xml',
  '<resources><color name="ic_launcher_background">#101115</color></resources>\n',
)
