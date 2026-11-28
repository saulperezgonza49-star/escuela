const { app, ipcMain } = require('electron')
const { execFile } = require('child_process')
const fs = require('fs')
const path = require('path')

// "net session" solo funciona con permisos de administrador: es la forma
// más rápida y fiable de saber si el proceso está elevado.
let adminPromise = null
function isAdmin() {
  if (!adminPromise) {
    adminPromise = new Promise((resolve) => {
      if (process.platform !== 'win32') return resolve(false)
      execFile('net', ['session'], { windowsHide: true, timeout: 5000 }, (error) => resolve(!error))
    })
  }
  return adminPromise
}

// Comillas simples de PowerShell: ' se escribe ''
const psQuote = (s) => `'${String(s).replace(/'/g, "''")}'`

// Vuelve a abrir la app con permisos de administrador (Windows muestra el aviso UAC).
// Si el usuario cancela el aviso, la app actual sigue abierta.
function relaunchAsAdmin() {
  return new Promise((resolve) => {
    // En desarrollo argv incluye la ruta de la app (p. ej. "."); empaquetada no hay argumentos.
    // Con -Verb RunAs Windows ignora la carpeta de trabajo y arranca en System32,
    // así que toda ruta relativa que exista se convierte en absoluta.
    // Las variables de entorno no pasan al proceso elevado, por eso el modo dist va como argumento.
    const args = process.argv.slice(1)
      .filter(a => a !== '--dist' && !a.startsWith('--sb-wait-pid='))
      .map(a => (!a.startsWith('-') && fs.existsSync(path.resolve(a))) ? path.resolve(a) : a)
    if (!app.isPackaged && process.env.SENTIBYTE_DIST === '1') args.push('--dist')
    args.push(`--sb-wait-pid=${process.pid}`) // la instancia nueva espera a que esta se cierre

    // Start-Process en PowerShell 5 no pone comillas a los argumentos con espacios
    const argList = args.length ? ` -ArgumentList ${args.map(a => psQuote(`"${a}"`)).join(',')}` : ''
    const command = `Start-Process -FilePath ${psQuote(process.execPath)}${argList} -WorkingDirectory ${psQuote(process.cwd())} -Verb RunAs`

    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], { windowsHide: true }, (error) => {
      if (error) return resolve({ success: false, message: 'Se canceló la solicitud de permisos de administrador.' })
      resolve({ success: true })
      setTimeout(() => app.quit(), 300)
    })
  })
}

ipcMain.handle('get-app-info', async () => ({
  isAdmin: await isAdmin(),
  version: require('../../package.json').version,
  packaged: app.isPackaged
}))

ipcMain.handle('relaunch-as-admin', () => relaunchAsAdmin())

module.exports = { isAdmin }
