// Si venimos de "Reiniciar como admin", esperar a que la instancia anterior se cierre
require('./src/waitForParent')()

const { app, BrowserWindow } = require('electron')

// En desarrollo se carga el servidor de Vite; empaquetado (o con SENTIBYTE_DIST=1 / --dist) se carga dist/
const loadDist = app.isPackaged || process.env.SENTIBYTE_DIST === '1' || process.argv.includes('--dist')
if (loadDist) process.env.SENTIBYTE_DIST = '1'

app.whenReady().then(() => {
  const { createMainWindow } = require('./src/ipc')

  createMainWindow({ loadDist })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow({ loadDist })
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
