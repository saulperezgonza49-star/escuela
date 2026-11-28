// Autoprueba de SENTIByte: ejecuta cada función de window.api (igual que la interfaz)
// y guarda un informe JSON y capturas de la app.
//
// Uso:  npx electron scripts/selftest.js --out <carpeta> [--elevate]
//   --elevate  al terminar, reabre esta misma prueba como administrador usando
//              la función "Reiniciar como admin" de la app (Windows pedirá permiso).
//
// Seguridad: el limpiador se prueba en una carpeta temporal propia (no en tu %TEMP%),
// el diálogo de exportar se simula y no se detiene ningún servicio real.
const { app, BrowserWindow, dialog, ipcMain } = require('electron')
const { spawn } = require('child_process')
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const argOut = process.argv.indexOf('--out')
const OUT = path.resolve(argOut > -1 ? process.argv[argOut + 1] : path.join(ROOT, 'selftest-output'))
const ELEVATE = process.argv.includes('--elevate')

// El proceso elevado no tiene consola: todo error se guarda en un archivo
fs.mkdirSync(OUT, { recursive: true })
const LOG = path.join(OUT, 'selftest-log.txt')
const log = (msg) => { try { fs.appendFileSync(LOG, `[${new Date().toISOString()}] ${msg}\n`) } catch {} }
log(`inicio pid=${process.pid} cwd=${process.cwd()} argv=${JSON.stringify(process.argv)}`)
require(path.join(ROOT, 'src', 'waitForParent'))() // igual que main.js
log('instancia anterior cerrada (o no había)')
process.on('uncaughtException', (e) => { log('uncaughtException: ' + (e.stack || e)); app.exit(3) })
process.on('unhandledRejection', (e) => { log('unhandledRejection: ' + (e && e.stack || e)); app.exit(3) })

app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')
app.commandLine.appendSwitch('disable-renderer-backgrounding')

const wait = (ms) => new Promise(r => setTimeout(r, ms))
const results = []
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail })
  console.log(`${ok ? '  ✓' : '  ✗'} ${name}${detail ? ' — ' + detail : ''}`)
  log(`${ok ? 'OK ' : 'FALLA '} ${name}${detail ? ' — ' + detail : ''}`)
}

app.whenReady().then(async () => {
  log('app lista')
  // Carpeta temporal de prueba para el limpiador (os.tmpdir() lee TEMP/TMP)
  const mode = { admin: null }
  const sandbox = path.join(OUT, 'temp-sandbox')
  fs.rmSync(sandbox, { recursive: true, force: true })
  fs.mkdirSync(path.join(sandbox, 'subcarpeta'), { recursive: true })
  for (const n of ['a.tmp', 'b.log', 'c.dat']) fs.writeFileSync(path.join(sandbox, n), 'x'.repeat(200 * 1024))
  fs.writeFileSync(path.join(sandbox, 'subcarpeta', 'no-borrar.txt'), 'debe quedarse')
  process.env.TEMP = sandbox
  process.env.TMP = sandbox

  // Diálogo de "Guardar como" simulado
  const reportPath = path.join(OUT, 'informe-prueba.pdf')
  process.env.SENTIBYTE_NO_OPEN = '1' // no abrir el visor de PDF durante la prueba
  dialog.showSaveDialog = async () => ({ canceled: false, filePath: reportPath })

  require(path.join(ROOT, 'src', 'ipc'))
  const { createMainWindow } = require(path.join(ROOT, 'src', 'ipc', 'window'))

  // Ventana oculta con el mismo preload que la app
  const blank = path.join(OUT, 'blank.html')
  fs.writeFileSync(blank, '<!doctype html><title>selftest</title>')
  const probe = new BrowserWindow({ show: false, webPreferences: { preload: path.join(ROOT, 'preload.js'), contextIsolation: true } })
  await probe.loadFile(blank)
  const api = (expr) => probe.webContents.executeJavaScript(`(async () => ${expr})()`)
  const timed = async (expr) => { const t = Date.now(); const v = await api(expr); return [v, Date.now() - t] }

  // --elevate sin permisos: saltar directo a reabrir como admin con la función de la app
  if (ELEVATE && !(await api('window.api.getAppInfo()')).isAdmin) {
    console.log('Reabriendo la prueba como administrador (acepta el aviso de Windows)…')
    const res = await api('window.api.relaunchAsAdmin()')
    console.log(res.success ? 'Prueba elevada iniciada.' : `No se pudo elevar: ${res.message}`)
    if (!res.success) app.exit(2)
    return
  }

  let originalPlan = null
  try {
    // ── Permisos ──────────────────────────────────────────────────────
    const info = await api('window.api.getAppInfo()')
    mode.admin = info.isAdmin
    console.log(`\n== Modo: ${info.isAdmin ? 'ADMINISTRADOR' : 'SIN ADMINISTRADOR'} ==`)
    check('getAppInfo devuelve isAdmin booleano', typeof info.isAdmin === 'boolean', `isAdmin=${info.isAdmin}`)

    // ── Estado del sistema ───────────────────────────────────────────
    const [first, t1] = await timed('window.api.getSystemStatus()')
    check('getSystemStatus responde rápido la primera vez', t1 < 2500, `${t1} ms`)
    let status = first
    for (let i = 0; i < 25 && !(status.ready && status.cpuTempStatus !== 'pending'); i++) {
      await wait(2000); status = await api('window.api.getSystemStatus()')
    }
    check('getSystemStatus llega a ready', status.ready)
    check('CPU entre 0 y 100', status.cpuUsage >= 0 && status.cpuUsage <= 100, `${status.cpuUsage}%`)
    check('RAM coherente', status.ramPercent > 0 && status.ramPercent <= 100 && Number(status.ramTotal) > 0, `${status.ramUsed}/${status.ramTotal} GB (${status.ramPercent}%)`)
    check('Discos detectados', status.disks.length > 0, status.disks.map(d => `${d.mount} ${d.usePercent}%`).join(', '))
    check('Lista de procesos', status.processesList.length > 0, `${status.processesList.length} procesos, top: ${status.topProcess && status.topProcess.name}`)
    check('Puntuación de salud 0-100', status.healthScore >= 0 && status.healthScore <= 100, String(status.healthScore))
    const tempOk = info.isAdmin
      ? (status.cpuTempStatus === 'ok' && parseFloat(status.cpuTemp) > 0) || status.cpuTempStatus === 'unavailable'
      : status.cpuTempStatus === 'needs-admin'
    check('Temperatura según permisos', tempOk, `estado=${status.cpuTempStatus}, valor=${status.cpuTemp}`)
    const [modelNow] = await timed('window.api.getSystemStatus()')
    check('Fabricante/modelo', !!modelNow.model, `${modelNow.manufacturer} / ${modelNow.model}`)
    const [, tFast] = await timed('window.api.getSystemStatus()')
    check('getSystemStatus rápido en régimen normal', tFast < 1500, `${tFast} ms`)

    // ── Batería y red ────────────────────────────────────────────────
    let hw = await api('window.api.getAdvancedHardware()')
    for (let i = 0; i < 15 && hw.battery.hasBattery == null; i++) { await wait(1500); hw = await api('window.api.getAdvancedHardware()') }
    check('Batería leída', hw.battery.hasBattery != null, `hay=${hw.battery.hasBattery} carga=${hw.battery.percent}% salud=${hw.battery.health}% cargando=${hw.battery.isCharging}`)
    check('Red con números válidos', Number.isFinite(hw.network.rx_bytes) && Number.isFinite(hw.network.tx_bytes), `rx=${Math.round(hw.network.rx_bytes / 1024)} KB/s tx=${Math.round(hw.network.tx_bytes / 1024)} KB/s`)

    // ── Herramientas ─────────────────────────────────────────────────
    const specs = await api('window.api.getGpuMotherboard()')
    check('GPU y placa base', specs.gpu && specs.gpu !== 'No detectada', `${specs.gpu} (${specs.vram}) · ${specs.motherboard} · BIOS ${specs.biosVersion}`)
    const startup = await api('window.api.getStartupApps()')
    check('Aplicaciones de inicio (array)', Array.isArray(startup), `${startup.length} apps`)

    // ── Servicios ────────────────────────────────────────────────────
    const [services, tSvc] = await timed('window.api.getWindowsServices()')
    check('Lista de servicios', services.length > 50 && typeof services[0].Status === 'number', `${services.length} servicios en ${tSvc} ms`)
    const inj = await api(`window.api.stopWindowsService("x'; Start-Process calc; '")`)
    check('Rechaza nombre de servicio malicioso', !inj.success && /no válido/.test(inj.message), inj.message)
    const ghost = await api(`window.api.stopWindowsService('SentiByteServicioInexistente')`)
    check('Servicio inexistente devuelve error claro', !ghost.success && /no existe/.test(ghost.message), ghost.message)

    // ── Procesos ─────────────────────────────────────────────────────
    const child = spawn(process.execPath, ['-e', 'setTimeout(()=>{}, 120000)'], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } })
    await wait(500)
    const killed = await api(`window.api.killProcess(${child.pid})`)
    await wait(500)
    check('Finaliza un proceso de prueba', killed.success && child.exitCode !== null || child.signalCode !== null, killed.message)
    const sys = await api('window.api.killProcess(4)')
    check('Protege el proceso System', !sys.success, sys.message)
    const bad = await api(`window.api.killProcess('abc')`)
    check('Rechaza PID inválido', !bad.success, bad.message)

    // ── Limpiador (carpeta de prueba) ────────────────────────────────
    // (otros programas lanzados por la prueba también escriben en TEMP; solo se
    //  comprueba que los 3 archivos de prueba desaparecen y la subcarpeta se queda)
    const clean = await api('window.api.cleanTempFiles()')
    const left = fs.readdirSync(sandbox)
    const gone = ['a.tmp', 'b.log', 'c.dat'].every(n => !left.includes(n))
    check('Limpiador borra solo archivos sueltos', clean.success && gone && clean.deletedFilesCount >= 3 && fs.existsSync(path.join(sandbox, 'subcarpeta', 'no-borrar.txt')),
      `${clean.deletedFilesCount} archivos, ${clean.freedMB} MB; quedan: ${left.join(', ')}`)

    // ── Liberar RAM ──────────────────────────────────────────────────
    const [ram, tRam] = await timed('window.api.flushRam()')
    check('Liberar RAM funciona', ram.success && ram.trimmed > 0, `${ram.freedMB} MB liberados, ${ram.trimmed}/${ram.total} procesos, caché=${ram.purged}, ${tRam} ms`)
    if (info.isAdmin) check('Con admin vacía la caché en espera', ram.purged === true)
    const ramAgain = await api('Promise.all([window.api.flushRam(), window.api.flushRam()])')
    check('Evita dos liberaciones simultáneas', ramAgain.some(r => !r.success && /en curso/.test(r.message)))

    // ── Plan de energía (se restaura el original al terminar) ────────
    const plan0 = await api('window.api.getPowerPlan()')
    originalPlan = plan0.active
    check('Lee el plan de energía', !!plan0.active, `activo=${plan0.active} instalados=${plan0.available.join(',')}`)
    const target = plan0.active === 'balanced' ? 'saver' : 'balanced'
    const setRes = await api(`window.api.setPowerPlan('${target}')`)
    const plan1 = await api('window.api.getPowerPlan()')
    check(`Cambia a "${target}"`, setRes.success && plan1.active === target, setRes.message)
    // "Ahorro de energía": debe activarse si existe, o explicar que el equipo no lo incluye
    const saverRes = await api(`window.api.setPowerPlan('saver')`)
    const saverOk = plan0.available.includes('saver') ? saverRes.success : (saverRes.success || /no incluye/.test(saverRes.message))
    check('"Ahorro de energía" se activa o se explica que no existe', saverOk, saverRes.message)
    if (plan0.active) {
      const back = await api(`window.api.setPowerPlan('${plan0.active}')`)
      const plan2 = await api('window.api.getPowerPlan()')
      check('Restaura el plan original', back.success && plan2.active === plan0.active, `activo=${plan2.active}`)
    }
    const badPlan = await api(`window.api.setPowerPlan('turbo')`)
    check('Rechaza plan inválido', !badPlan.success)

    // ── Exportar reporte (diálogo simulado) ──────────────────────────
    const [exp, tExp] = await timed('window.api.exportReport()')
    let pdfOk = false, size = 0
    try {
      const buf = fs.readFileSync(reportPath)
      size = buf.length
      pdfOk = buf.subarray(0, 5).toString() === '%PDF-' && size > 20000
    } catch {}
    check('Genera el informe PDF', exp.success && pdfOk, `${exp.message || exp.path} · ${Math.round(size / 1024)} KB en ${tExp} ms`)

    // ── Barra de título ──────────────────────────────────────────────
    await api(`window.api.setTitleBarTheme('light')`)
    check('Cambia el tema de la barra de título sin errores', true)
  } catch (error) {
    check('Sin excepciones inesperadas', false, error.stack || String(error))
  } finally {
    // Pase lo que pase, dejar el plan de energía como estaba
    if (originalPlan) await api(`window.api.setPowerPlan('${originalPlan}')`).catch(() => {})
  }

  // ── Capturas de la app real en este modo ─────────────────────────────
  try {
    const shots = path.join(OUT, mode.admin ? 'shots-admin' : 'shots-user')
    fs.mkdirSync(shots, { recursive: true })
    const win = createMainWindow({ loadDist: true, width: 1280, height: 800 })
    win.webContents.setBackgroundThrottling(false)
    await new Promise(r => win.webContents.once('did-finish-load', r))
    const run = (js) => win.webContents.executeJavaScript(js)
    await run(`localStorage.setItem('sb-theme','dark'); localStorage.setItem('sb-accent','cyan'); location.reload()`)
    await new Promise(r => win.webContents.once('did-finish-load', r))
    for (const [tab, ms] of [['dashboard', 12000], ['tools', 8000], ['services', 6000]]) {
      await run(`document.querySelector('[data-tab="${tab}"]').click()`)
      await wait(ms)
      fs.writeFileSync(path.join(shots, `${tab}.png`), (await win.webContents.capturePage()).toPNG())
    }
    // Errores de consola de la interfaz
    const consoleErrors = []
    win.webContents.on('console-message', (e) => { if (e.level === 'error') consoleErrors.push(e.message) })
    await wait(3000)
    check('Interfaz sin errores de consola', consoleErrors.length === 0, consoleErrors.join(' | '))
    win.destroy()
  } catch (error) {
    check('Capturas de la app', false, String(error))
  }

  const file = path.join(OUT, `selftest-${mode.admin ? 'admin' : 'user'}.json`)
  fs.writeFileSync(file, JSON.stringify({ admin: mode.admin, date: new Date().toISOString(), results }, null, 2))
  const failed = results.filter(r => !r.ok).length
  console.log(`\n${results.length - failed}/${results.length} pruebas correctas. Informe: ${file}`)

  app.exit(failed ? 1 : 0)
})
