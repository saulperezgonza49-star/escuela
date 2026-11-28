const { ipcMain } = require('electron')
const si = require('systeminformation')
const { cached } = require('./cache')

// La batería tarda ~3 s en leerse en Windows: se refresca cada 15 s en segundo plano
const battery = cached(async () => {
  const b = await si.battery()
  const max  = b.maxCapacity || 0
  const orig = b.designedCapacity || 0
  return {
    hasBattery:    b.hasBattery,
    percent:       b.percent || 0,
    isCharging:    b.isCharging || b.acConnected || false,
    timeRemaining: b.timeRemaining || 0,
    health: max && orig ? Math.min(100, Math.max(0, Math.round((max / orig) * 100))) : null
  }
}, 15_000, 'battery')

battery.refresh()
si.networkStats().catch(() => {}) // la primera lectura de red es lenta; precalentar

const toMB = (v) => (Math.max(0, Number(v) || 0) / 1024 / 1024).toFixed(2)

async function getAdvancedHardware({ waitBattery = false } = {}) {
  if (waitBattery && battery.get() === null) await battery.refresh()
  let network = { rx_sec: '0.00', tx_sec: '0.00', rx_bytes: 0, tx_bytes: 0 }
  try {
    const stats = await si.networkStats()
    if (stats[0]) {
      const rx = Math.max(0, Number(stats[0].rx_sec) || 0)
      const tx = Math.max(0, Number(stats[0].tx_sec) || 0)
      network = { rx_sec: toMB(rx), tx_sec: toMB(tx), rx_bytes: rx, tx_bytes: tx }
    }
  } catch (error) {
    console.error('[hardware] networkStats:', error.message)
  }

  return {
    ready: battery.get() !== null,
    battery: battery.get() || { hasBattery: null, percent: 0, isCharging: false, timeRemaining: 0, health: null },
    network
  }
}

ipcMain.handle('get-advanced-hardware', () => getAdvancedHardware())

module.exports = { getAdvancedHardware }
