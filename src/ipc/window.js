const { BrowserWindow, ipcMain } = require('electron')
const path = require('path')

const ROOT = path.join(__dirname, '..', '..')

// Colores de la barra de título integrada (deben coincidir con --bg en style.css)
const TITLEBAR = {
  dark:  { color: '#090c12', symbolColor: '#8391a7', height: 48 },
  light: { color: '#f3f5f9', symbolColor: '#5a6678', height: 48 }
}

function createMainWindow({ loadDist = false, width = 1180, height = 780, show = true } = {}) {
  const win = new BrowserWindow({
    width,
    height,
    minWidth: 980,
    minHeight: 640,
    show,
    title: 'SENTIByte',
    backgroundColor: TITLEBAR.dark.color,
    icon: path.join(ROOT, 'resources', 'icon.png'),
    titleBarStyle: 'hidden',
    titleBarOverlay: TITLEBAR.dark,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(ROOT, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  })

  if (loadDist) {
    win.loadFile(path.join(ROOT, 'dist', 'index.html'))
  } else {
    win.loadURL('http://localhost:5173')
  }
  return win
}

// La interfaz avisa cuando cambia entre modo claro y oscuro
ipcMain.handle('set-titlebar-theme', (event, theme) => {
  const win = BrowserWindow.fromWebContents(event.sender)
  const colors = TITLEBAR[theme === 'light' ? 'light' : 'dark']
  if (!win) return
  try {
    win.setTitleBarOverlay(colors)
    win.setBackgroundColor(colors.color)
  } catch {
    // setTitleBarOverlay no existe en todas las plataformas
  }
})

module.exports = { createMainWindow }
