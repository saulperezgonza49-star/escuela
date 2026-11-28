// Genera resources/icon.png (512x512) a partir de resources/icon.svg usando Electron.
// Uso: npm run icon
const { app, BrowserWindow } = require('electron')
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const SIZE = 512

app.whenReady().then(async () => {
  const svg = fs.readFileSync(path.join(ROOT, 'resources', 'icon.svg'), 'utf8')
  const html = `<html><body style="margin:0;background:transparent">
    <div style="width:${SIZE}px;height:${SIZE}px">${svg.replace('<svg ', `<svg width="${SIZE}" height="${SIZE}" `)}</div>
  </body></html>`

  const win = new BrowserWindow({
    width: SIZE, height: SIZE, show: false, frame: false, transparent: true,
    useContentSize: true, webPreferences: { offscreen: true }
  })
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html))
  await new Promise(r => setTimeout(r, 500))

  const image = await win.webContents.capturePage({ x: 0, y: 0, width: SIZE, height: SIZE })
  const out = path.join(ROOT, 'resources', 'icon.png')
  fs.writeFileSync(out, image.resize({ width: SIZE, height: SIZE }).toPNG())
  console.log('Icono generado:', out)
  app.quit()
})
