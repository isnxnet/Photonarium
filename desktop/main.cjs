const { app, BrowserWindow, Menu, shell, session } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const mac = process.platform === 'darwin'
app.setName('Photonarium')
if (process.platform === 'win32') app.setAppUserModelId('app.photonarium.lab')
function create() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 620,
    useContentSize: true,
    backgroundColor: '#101115',
    title: 'Photonarium',
    show: false,
    icon: path.join(__dirname, 'lab/icon.png'),
    webPreferences: { sandbox: true, nodeIntegration: false, contextIsolation: true, webviewTag: false },
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (
      url.startsWith('https://') &&
      fs.readFileSync(path.join(__dirname, 'lab/references.json'), 'utf8').includes(JSON.stringify(url))
    )
      shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.on('before-input-event', (e, i) => {
    if (!mac && i.type === 'keyDown' && i.key === 'F11' && !i.isAutoRepeat) {
      e.preventDefault()
      win.setFullScreen(!win.isFullScreen())
    }
  })
  win.once('ready-to-show', () => win.show())
  win.loadFile(path.join(__dirname, 'lab/Photonarium.html'))
}
app.whenReady().then(() => {
  Menu.setApplicationMenu(
    mac
      ? Menu.buildFromTemplate([
          { role: 'appMenu' },
          { label: 'Edit', submenu: [{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }] },
          { label: 'View', submenu: [{ role: 'togglefullscreen' }] },
          { role: 'windowMenu' },
        ])
      : null,
  )
  const ses = session.defaultSession
  ses.setPermissionRequestHandler((_wc, _p, cb) => cb(false))
  ses.setPermissionCheckHandler(() => false)
  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (_d, cb) => cb({ cancel: true }))
  ses.on('will-download', (_event, item) =>
    item.setSaveDialogOptions({
      title: 'Export from Photonarium',
      defaultPath: path.join(app.getPath('downloads'), path.basename(item.getFilename())),
    }),
  )
  create()
  app.on('activate', () => {
    if (!BrowserWindow.getAllWindows().length) create()
  })
})
app.on('window-all-closed', () => {
  if (!mac) app.quit()
})
