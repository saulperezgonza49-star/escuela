const { ipcMain } = require('electron')
const os = require('os')
const { execFile } = require('child_process')
const si = require('systeminformation')
const { cached } = require('./cache')
const { isAdmin } = require('./admin')

// Los datos lentos (PowerShell) se refrescan en segundo plano; ver cache.js

// Fabricante y modelo: el registro responde al instante; si.system() tarda ~20 s
function readBiosRegistry() {
  return new Promise((resolve, reject) => {
    execFile('reg', ['query', 'HKLM\\HARDWARE\\DESCRIPTION\\System\\BIOS'], { encoding: 'utf8', windowsHide: true, timeout: 5000 }, (error, stdout) => {
      if (error) return reject(error)
      const value = (name) => {
        const m = stdout.match(new RegExp(`^\\s*${name}\\s+REG_SZ\\s+(.+)$`, 'm'))
        return m ? m[1].trim() : ''
      }
      resolve({ manufacturer: value('SystemManufacturer'), model: value('SystemProductName') })
    })
  })
}

const systemInfo = cached(async () => {
  try {
    const info = await readBiosRegistry()
    if (info.model) return info
  } catch { /* se usa systeminformation */ }
  const s = await si.system()
  return { manufacturer: s.manufacturer || '', model: s.model || '' }
}, Infinity)

const disks = cached(async () => {
  const fsSize = await si.fsSize()
  return fsSize.map(d => ({
    mount: d.mount || d.fs,
    sizeGB: (d.size / 1024 ** 3).toFixed(1),
    usedGB: (d.used / 1024 ** 3).toFixed(1),
    usePercent: parseFloat(d.use).toFixed(1)
  }))
}, 30_000)

const processes = cached(async () => {
  const data = await si.processes()
  const list = (data && data.list) ? data.list : []
  const sorted = list
    .filter(p => p.name && p.pid !== 0 && p.pid !== 4 &&
      !['system idle process', 'system', 'idle'].includes(p.name.toLowerCase()))
    .sort((a, b) => b.cpu - a.cpu)
  return {
    topProcess: sorted[0]
      ? { name: sorted[0].name, pid: sorted[0].pid, cpu: sorted[0].cpu.toFixed(1) }
      : null,
    processesList: sorted.slice(0, 10).map(p => ({
      pid: p.pid,
      name: p.name,
      cpu: (p.cpu || 0).toFixed(1),
      mem: (p.mem || 0).toFixed(1)
    }))
  }
}, 5_000)

// En Windows la temperatura se lee de MSAcpi_ThermalZoneTemperature (WMI), que
// solo responde con permisos de administrador. Estados:
//   'ok'          → hay lectura
//   'needs-admin' → sin permisos de administrador
//   'unavailable' → con admin, pero el equipo no expone el sensor
//   'pending'     → todavía no se ha leído
// Si no hay lectura se deja de consultar para no lanzar PowerShell cada 2 s.
let tempStatus = 'pending'
const cpuTemp = cached(async () => {
  if (tempStatus === 'needs-admin' || tempStatus === 'unavailable') return null
  const t = await si.cpuTemperature()
  const value = t.main > 0 ? t.main : (t.max > 0 ? t.max : null)
  if (value) { tempStatus = 'ok'; return value }
  if (tempStatus === 'ok') return null // lectura puntual fallida: seguir intentando
  tempStatus = (await isAdmin()) ? 'unavailable' : 'needs-admin'
  return null
}, 15_000)

// Arrancar las lecturas lentas en cuanto carga el módulo
si.currentLoad().catch(() => {})
systemInfo.refresh(); disks.refresh(); processes.refresh(); cpuTemp.refresh()

function calculateHealthScore(cpuUsage, ramPercent, diskList) {
  let score = 100
  if (cpuUsage > 85) score -= 25
  else if (cpuUsage > 70) score -= 10

  if (ramPercent > 90) score -= 25
  else if (ramPercent > 80) score -= 15

  diskList.forEach(disk => {
    if (disk.usePercent > 90) score -= 20
    else if (disk.usePercent > 80) score -= 10
  })

  return Math.max(0, Math.min(100, Math.round(score)))
}

// Para el reporte: espera a que los datos lentos estén disponibles al menos una vez
async function ensureReady() {
  const pending = []
  if (systemInfo.get() === null) pending.push(systemInfo.refresh())
  if (disks.get() === null) pending.push(disks.refresh())
  if (processes.get() === null) pending.push(processes.refresh())
  await Promise.all(pending)
}

// Historial de CPU (una muestra por lectura, cada ~2 s) para promediar el último minuto
const cpuSamples = []

// Promedio de las muestras de los últimos `ms` milisegundos (null si hay pocas)
function getCpuAverage(ms = 60_000, until = Date.now()) {
  const recent = cpuSamples.filter(s => s.t <= until && until - s.t <= ms)
  if (recent.length < 3) return null
  return parseFloat((recent.reduce((a, s) => a + s.v, 0) / recent.length).toFixed(1))
}

async function getSystemStatus() {
  // currentLoad es rápido tras la primera llamada; la RAM se lee del propio SO
  let cpuUsage = 0
  try {
    cpuUsage = parseFloat((await si.currentLoad()).currentLoad.toFixed(1))
    cpuSamples.push({ t: Date.now(), v: cpuUsage })
    if (cpuSamples.length > 60) cpuSamples.shift()
  } catch (error) {
    console.error('[systemStatus] currentLoad:', error.message)
  }

  const total = os.totalmem()
  const used = total - os.freemem()
  const ramPercent = parseFloat(((used / total) * 100).toFixed(1))

  const info = systemInfo.get()
  const diskList = disks.get()
  const procs = processes.get()
  const temp = cpuTemp.get()

  return {
    ready: diskList !== null && procs !== null,
    healthScore: calculateHealthScore(cpuUsage, ramPercent, diskList || []),
    manufacturer: info ? info.manufacturer : '',
    model: info ? info.model : '',
    cpuUsage,
    cpuTemp: temp ? temp.toFixed(1) : '--',
    cpuTempStatus: tempStatus,
    ramTotal: (total / 1024 ** 3).toFixed(1),
    ramUsed: (used / 1024 ** 3).toFixed(1),
    ramPercent,
    disks: diskList || [],
    topProcess: procs ? procs.topProcess : null,
    processesList: procs ? procs.processesList : []
  }
}

ipcMain.handle('get-system-status', getSystemStatus)

module.exports = { getSystemStatus, ensureReady, getCpuAverage, calculateHealthScore }
