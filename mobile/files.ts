import { Capacitor } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { download as webDownload } from '../src/lab/files'
import { lab } from '../src/ui/common'
export * from '../src/lab/files'
export function download(name: string, content: string, type = 'application/json') {
  if (!Capacitor.isNativePlatform()) return webDownload(name, content, type)
  void send(name, content).catch(() =>
    lab.notify('Sharing canceled or unavailable. Your setup is still on the bench.'),
  )
}
async function send(name: string, content: string) {
  const png = content.startsWith('data:image/png;base64,')
  const path = 'exports/' + name.replace(/[^A-Za-z0-9_. -]/g, '_')
  const { uri } = await Filesystem.writeFile({
    directory: Directory.Cache,
    path,
    recursive: true,
    data: png ? content.split(',')[1] : content,
    encoding: png ? undefined : Encoding.UTF8,
  })
  await Share.share({ files: [uri], dialogTitle: name })
}
if (Capacitor.isNativePlatform())
  document.addEventListener(
    'click',
    (e) => {
      const a = (e.target as Element).closest<HTMLAnchorElement>('a[download]')
      if (!a || !a.href.startsWith('blob:')) return
      e.preventDefault()
      fetch(a.href)
        .then((r) => r.text())
        .then((html) => download(a.download, html, 'text/html'))
        .catch(() => lab.notify('Unable to export manual'))
    },
    true,
  )
