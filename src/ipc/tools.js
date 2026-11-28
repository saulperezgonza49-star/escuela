const { ipcMain } = require('electron')
const si   = require('systeminformation')
const { psJson } = require('./services')

// ─── Aplicaciones de inicio (Startup) ──────────────────────────────────────
const getStartupApps = () =>
  psJson('Get-CimInstance Win32_StartupCommand | Select-Object Name, Command, Location')

ipcMain.handle('get-startup-apps', getStartupApps)

// ─── GPU y Placa Base ───────────────────────────────────────────────────────
// No cambian mientras la app está abierta: se leen una vez (tarda ~10 s en Windows)
let specsPromise = null
function loadSpecs() {
  if (!specsPromise) {
    specsPromise = Promise.all([si.graphics(), si.baseboard(), si.bios()])
      .then(([graphics, baseboard, bios]) => {
        const gpu = graphics.controllers.find(c => c.vram) || graphics.controllers[0]
        return {
          gpu:         gpu ? gpu.model : 'Gráficos integrados',
          vram:        gpu && gpu.vram ? `${gpu.vram} MB` : 'Compartida',
          motherboard: [baseboard.manufacturer, baseboard.model].filter(Boolean).join(' ') || 'No detectada',
          biosVersion: bios.version || '—'
        }
      })
      .catch(error => {
        console.error('[tools] get-gpu-motherboard:', error)
        specsPromise = null
        return { gpu: 'No detectada', vram: '—', motherboard: 'No detectada', biosVersion: '—' }
      })
  }
  return specsPromise
}
setTimeout(loadSpecs, 5000) // precargar sin competir con el arranque

ipcMain.handle('get-gpu-motherboard', loadSpecs)

module.exports = { loadSpecs, getStartupApps }
