const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron')
const fs = require('fs')
const os = require('os')
const path = require('path')
const { getSystemStatus, ensureReady, getCpuAverage, calculateHealthScore } = require('./systemStatus')
const { version: APP_VERSION } = require('../../package.json')
const { getAdvancedHardware } = require('./hardware')
const { loadSpecs, getStartupApps } = require('./tools')
const { getPlans, PLAN_NAMES } = require('./power')
const { isAdmin } = require('./admin')

// ─── Utilidades ─────────────────────────────────────────────────────────────
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const COLORS = { ok: '#059669', warn: '#d97706', bad: '#e11d48', info: '#0e7490', muted: '#64748b' }

function windowsName() {
  // os.version() sigue diciendo "Windows 10" en Windows 11: se corrige por el número de compilación
  const build = Number(os.release().split('.')[2] || 0)
  let name = os.version() || 'Windows'
  if (build >= 22000) name = name.replace('Windows 10', 'Windows 11')
  return `${name} (compilación ${build})`
}

// "GoogleChromeAutoLaunch_3CFCA852…" → "GoogleChromeAutoLaunch"; "EPLTarget\P000…" → "EPLTarget"
const cleanStartupName = (name) => String(name || '').split('\\')[0].replace(/_[0-9A-F]{12,}$/i, '').trim() || String(name)

function uptimeText(seconds) {
  const d = Math.floor(seconds / 86400), h = Math.floor((seconds % 86400) / 3600), m = Math.floor((seconds % 3600) / 60)
  if (d) return `${d} día${d > 1 ? 's' : ''} y ${h} h`
  if (h) return `${h} h y ${m} min`
  return `${m} min`
}

// ─── Interpretación en lenguaje sencillo ────────────────────────────────────
function buildFindings(d) {
  const f = []
  const add = (level, title, text, action) => f.push({ level, title, text, action })

  // Procesador (promedio del último minuto: una lectura suelta puede ser un pico)
  const top = d.status.topProcess
  const cpu = d.cpu
  const when = d.cpuIsAverage ? 'En el último minuto trabajó en promedio' : 'Trabaja'
  if (cpu > 80) add('bad', 'El procesador está muy ocupado', `${when} al ${cpu}% de su capacidad${top ? `; el programa que más lo usa es «${top.name}»` : ''}. El equipo puede sentirse lento.`, 'Cierra los programas que no estés usando o finaliza el que más consume desde la sección Procesos.')
  else if (cpu > 50) add('warn', 'Uso del procesador elevado', `${when} al ${cpu}%. Hay programas trabajando en segundo plano.`, 'Si notas lentitud, revisa la sección Procesos.')
  else add('ok', 'Procesador con uso normal', `${when} al ${cpu}%, con capacidad de sobra.`)

  // Memoria
  const ramTotal = Number(d.status.ramTotal)
  if (d.status.ramPercent > 85) add('bad', 'La memoria RAM está casi llena', `Se usa el ${d.status.ramPercent}% (${d.status.ramUsed} de ${d.status.ramTotal} GB). Cuando se llena, Windows usa el disco y todo va más lento.`, ramTotal < 8 ? 'Cierra pestañas y programas pesados. Con menos de 8 GB, ampliar la RAM es la mejora más notable.' : 'Cierra pestañas del navegador y programas pesados, o usa «Liberar RAM».')
  else if (d.status.ramPercent > 70) add('warn', 'Uso de memoria elevado', `Se usa el ${d.status.ramPercent}% de la RAM (${d.status.ramUsed} de ${d.status.ramTotal} GB).`, 'Cierra lo que no uses si vas a abrir programas pesados.')
  else add('ok', 'Memoria con espacio suficiente', `Se usa el ${d.status.ramPercent}% (${d.status.ramUsed} de ${d.status.ramTotal} GB).`)

  // Discos
  for (const disk of d.status.disks) {
    const free = (disk.sizeGB - disk.usedGB).toFixed(1)
    if (disk.usePercent > 90) add('bad', `La unidad ${disk.mount} está casi llena`, `Solo quedan ${free} GB libres (${disk.usePercent}% ocupado). Windows necesita espacio libre para actualizarse y funcionar bien.`, 'Usa el Limpiador, vacía la papelera y desinstala programas o mueve archivos grandes.')
    else if (disk.usePercent > 80) add('warn', `La unidad ${disk.mount} se está llenando`, `Quedan ${free} GB libres (${disk.usePercent}% ocupado).`, 'Conviene liberar espacio pronto con el Limpiador.')
    else add('ok', `La unidad ${disk.mount} tiene espacio suficiente`, `Quedan ${free} GB libres de ${disk.sizeGB} GB.`)
  }

  // Temperatura
  const temp = parseFloat(d.status.cpuTemp)
  if (temp > 0) {
    if (temp > 85) add('bad', 'Temperatura del procesador muy alta', `Está a ${temp} °C. El calor excesivo reduce el rendimiento y acorta la vida del equipo.`, 'Comprueba que las rejillas de ventilación no estén tapadas y limpia el polvo.')
    else if (temp > 70) add('warn', 'Temperatura del procesador alta', `Está a ${temp} °C.`, 'Usa el equipo sobre una superficie dura y despejada.')
    else add('ok', 'Temperatura normal', `El procesador está a ${temp} °C.`)
  } else if (d.status.cpuTempStatus === 'needs-admin') {
    add('info', 'Temperatura no disponible', 'Windows solo permite leer la temperatura con permisos de administrador.', 'Abre SENTIByte como administrador para incluirla en el informe.')
  }

  // Batería
  const b = d.hardware.battery
  if (b.hasBattery && b.health != null) {
    if (b.health < 60) add('bad', 'La batería está muy desgastada', `Conserva el ${b.health}% de su capacidad original: dura bastante menos que cuando era nueva.`, 'Considera reemplazarla si la autonomía ya no te alcanza.')
    else if (b.health < 80) add('warn', 'La batería muestra desgaste', `Conserva el ${b.health}% de su capacidad original.`, 'Es normal con el uso; evita dejarla siempre al 100% conectada si tu equipo permite limitar la carga.')
    else add('ok', 'Batería en buen estado', `Conserva el ${b.health}% de su capacidad original.`)
  }

  // Programas de inicio
  if (d.startup.length > 10) add('warn', 'Muchos programas arrancan con Windows', `${d.startup.length} programas se abren solos al encender el equipo, lo que alarga el arranque.`, 'Desactiva los que no necesites en Administrador de tareas → Aplicaciones de arranque.')

  // Tiempo encendido
  if (d.uptime > 7 * 86400) add('warn', 'El equipo lleva muchos días sin reiniciarse', `Lleva encendido ${uptimeText(d.uptime)}.`, 'Reinicia el equipo de vez en cuando para aplicar actualizaciones y liberar recursos.')

  return f
}

function verdict(score) {
  if (score >= 80) return { label: 'Buen estado', color: COLORS.ok, text: 'Tu equipo funciona dentro de parámetros normales. Revisa abajo los detalles y recomendaciones.' }
  if (score >= 60) return { label: 'Requiere atención', color: COLORS.warn, text: 'Hay algunos puntos que conviene revisar para que el equipo funcione mejor.' }
  return { label: 'Estado crítico', color: COLORS.bad, text: 'Se detectaron problemas que pueden afectar al rendimiento. Sigue las recomendaciones de este informe.' }
}

// ─── Plantilla HTML ─────────────────────────────────────────────────────────
function bar(pct, color) {
  const v = Math.max(0, Math.min(100, Number(pct) || 0))
  return `<div class="bar"><span style="width:${v}%;background:${color}"></span></div>`
}
const toneFor = (pct, warn = 80, bad = 90) => (pct > bad ? COLORS.bad : pct > warn ? COLORS.warn : COLORS.info)

function renderHtml(d) {
  const s = d.status, b = d.hardware.battery
  const v = verdict(s.healthScore)
  const findings = buildFindings(d)
  const r = 54, circ = 2 * Math.PI * r, off = circ * (1 - s.healthScore / 100)
  const device = s.model && s.model.toLowerCase().startsWith((s.manufacturer || '').toLowerCase()) ? s.model : `${s.manufacturer} ${s.model}`.trim()
  const cpu = os.cpus()[0]
  const counts = { bad: 0, warn: 0, ok: 0, info: 0 }
  findings.forEach(x => counts[x.level]++)
  const levelLabel = { bad: 'Importante', warn: 'Revisar', ok: 'Correcto', info: 'Información' }

  const row = (k, val) => `<tr><th>${esc(k)}</th><td>${val}</td></tr>`

  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Informe SENTIByte</title>
<style>
  @page { size: A4; margin: 16mm 14mm 18mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Segoe UI Variable", "Segoe UI", system-ui, sans-serif; color: #0f172a; font-size: 10.5pt; line-height: 1.45; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  h1 { font-size: 20pt; margin: 0; letter-spacing: -.01em; }
  h2 { font-size: 13pt; margin: 22px 0 10px; padding-bottom: 6px; border-bottom: 2px solid #e2e8f0; }
  .muted { color: #64748b; }
  .header { display: flex; align-items: center; justify-content: space-between; padding-bottom: 14px; border-bottom: 3px solid #06b6d4; }
  .brand { display: flex; align-items: center; gap: 12px; }
  .brand small { display: block; color: #64748b; font-size: 9.5pt; }
  .meta { text-align: right; font-size: 9.5pt; color: #475569; }
  .summary { display: flex; gap: 22px; align-items: center; margin-top: 18px; padding: 18px; border: 1px solid #e2e8f0; border-radius: 12px; background: #f8fafc; break-inside: avoid; }
  .score { position: relative; width: 128px; height: 128px; flex-shrink: 0; }
  .score .val { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; }
  .score .val b { font-size: 30pt; line-height: 1; display: block; }
  .score .val span { font-size: 8pt; color: #64748b; letter-spacing: .12em; text-transform: uppercase; }
  .pill { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 9pt; font-weight: 600; color: white; }
  .counts { display: flex; gap: 14px; margin-top: 10px; font-size: 9.5pt; }
  .counts i { display: inline-block; width: 8px; height: 8px; border-radius: 50%; margin-right: 5px; }
  .finding { display: flex; gap: 12px; padding: 10px 12px; border: 1px solid #e2e8f0; border-left-width: 4px; border-radius: 8px; margin-bottom: 8px; break-inside: avoid; }
  .finding .tag { font-size: 8pt; font-weight: 700; text-transform: uppercase; letter-spacing: .06em; }
  .finding p { margin: 2px 0 0; }
  .finding .action { margin-top: 4px; color: #0f172a; }
  .finding .action::before { content: "Qué hacer: "; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #eef2f6; vertical-align: top; }
  .kv th { width: 34%; color: #475569; font-weight: 600; }
  .list th { background: #f1f5f9; font-size: 8.5pt; text-transform: uppercase; letter-spacing: .05em; color: #475569; }
  .num { font-variant-numeric: tabular-nums; }
  .bar { height: 7px; border-radius: 99px; background: #e2e8f0; overflow: hidden; margin-top: 4px; }
  .bar span { display: block; height: 100%; border-radius: 99px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px 14px; break-inside: avoid; }
  .card h3 { margin: 0 0 6px; font-size: 10.5pt; }
  .big { font-size: 18pt; font-weight: 700; }
  .section { break-inside: avoid; }
  .glossary dt { font-weight: 600; margin-top: 6px; }
  .glossary dd { margin: 0; color: #475569; }
  .footer { margin-top: 26px; padding-top: 10px; border-top: 1px solid #e2e8f0; font-size: 8.5pt; color: #64748b; }
</style></head><body>

<div class="header">
  <div class="brand">
    <svg width="40" height="40" viewBox="0 0 32 32"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#67e8f9"/><stop offset="1" stop-color="#0891b2"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#g)"/><path d="M6 17.5h4.6l2.6-6.5 4.2 11 2.6-6h6" fill="none" stroke="#04121a" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <div><h1>Informe de salud del equipo</h1><small>Generado por SENTIByte</small></div>
  </div>
  <div class="meta">${esc(d.date)}<br><b>${esc(device || 'Equipo Windows')}</b></div>
</div>

<div class="summary">
  <div class="score">
    <svg width="128" height="128" viewBox="0 0 128 128" style="transform:rotate(-90deg)">
      <circle cx="64" cy="64" r="${r}" fill="none" stroke="#e2e8f0" stroke-width="12"/>
      <circle cx="64" cy="64" r="${r}" fill="none" stroke="${v.color}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/>
    </svg>
    <div class="val"><div><b>${s.healthScore}</b><span>de 100</span></div></div>
  </div>
  <div>
    <span class="pill" style="background:${v.color}">${v.label}</span>
    <p style="margin:8px 0 0;font-size:11.5pt">${v.text}</p>
    <div class="counts">
      ${counts.bad ? `<span><i style="background:${COLORS.bad}"></i>${counts.bad} importante${counts.bad > 1 ? 's' : ''}</span>` : ''}
      ${counts.warn ? `<span><i style="background:${COLORS.warn}"></i>${counts.warn} para revisar</span>` : ''}
      <span><i style="background:${COLORS.ok}"></i>${counts.ok} correcto${counts.ok !== 1 ? 's' : ''}</span>
    </div>
  </div>
</div>

<h2>Resultados y recomendaciones</h2>
${findings.sort((a, b2) => ['bad', 'warn', 'info', 'ok'].indexOf(a.level) - ['bad', 'warn', 'info', 'ok'].indexOf(b2.level)).map(x => `
<div class="finding" style="border-left-color:${COLORS[x.level]}">
  <div style="flex:1">
    <span class="tag" style="color:${COLORS[x.level]}">${levelLabel[x.level]}</span>
    <div><b>${esc(x.title)}</b></div>
    <p class="muted">${esc(x.text)}</p>
    ${x.action ? `<p class="action">${esc(x.action)}</p>` : ''}
  </div>
</div>`).join('')}

<h2>Tu equipo</h2>
<table class="kv section">
  ${row('Equipo', esc(device || '—'))}
  ${row('Sistema operativo', esc(windowsName()))}
  ${row('Procesador', `${esc(cpu ? cpu.model.trim() : '—')} · ${os.cpus().length} hilos`)}
  ${row('Memoria RAM', `<span class="num">${esc(s.ramTotal)} GB</span>`)}
  ${row('Tarjeta gráfica', `${esc(d.specs.gpu)} · ${esc(d.specs.vram)}`)}
  ${row('Placa base', `${esc(d.specs.motherboard)} · BIOS ${esc(d.specs.biosVersion)}`)}
  ${row('Plan de energía', esc(d.plan.active ? PLAN_NAMES[d.plan.active] : 'Personalizado'))}
  ${row('Encendido desde hace', esc(uptimeText(d.uptime)))}
</table>

<h2>Uso de recursos en este momento</h2>
<div class="grid">
  <div class="card"><h3>Procesador${d.cpuIsAverage ? ' <span class="muted" style="font-weight:400">(promedio del último minuto)</span>' : ''}</h3><div class="big num">${d.cpu}%</div>${bar(d.cpu, toneFor(d.cpu, 50, 80))}
    <p class="muted" style="margin:6px 0 0">Qué tan ocupado está el «cerebro» del equipo.${parseFloat(s.cpuTemp) > 0 ? ` Temperatura: <b>${esc(s.cpuTemp)} °C</b>.` : ''}</p></div>
  <div class="card"><h3>Memoria RAM</h3><div class="big num">${s.ramPercent}%</div>${bar(s.ramPercent, toneFor(s.ramPercent, 70, 85))}
    <p class="muted" style="margin:6px 0 0">${esc(s.ramUsed)} de ${esc(s.ramTotal)} GB en uso. Es la memoria de trabajo de los programas abiertos.</p></div>
</div>

<div class="section">
<h2>Almacenamiento</h2>
<table class="list">
  <tr><th>Unidad</th><th>Ocupado</th><th>Libre</th><th style="width:38%">Uso</th></tr>
  ${s.disks.map(k => `<tr><td><b>${esc(k.mount)}</b></td><td class="num">${esc(k.usedGB)} de ${esc(k.sizeGB)} GB</td><td class="num">${(k.sizeGB - k.usedGB).toFixed(1)} GB</td><td><span class="num">${esc(k.usePercent)}%</span>${bar(k.usePercent, toneFor(k.usePercent))}</td></tr>`).join('')}
</table>
</div>

${b.hasBattery ? `<div class="section"><h2>Batería</h2>
<table class="kv">
  ${row('Carga actual', `<span class="num">${b.percent}%</span>${b.isCharging ? ' · conectada al cargador' : ' · funcionando con batería'}`)}
  ${row('Salud de la batería', b.health != null ? `<span class="num">${b.health}%</span> de la capacidad original${bar(b.health, b.health < 60 ? COLORS.bad : b.health < 80 ? COLORS.warn : COLORS.ok)}` : 'No disponible')}
</table>
<p class="muted">La salud indica cuánta energía puede guardar la batería hoy comparada con cuando era nueva. Por debajo del 80% se nota que dura menos.</p></div>` : ''}

<div class="section">
<h2>Programas que más recursos usan</h2>
<table class="list">
  <tr><th>Programa</th><th>Procesador</th><th>Memoria</th></tr>
  ${s.processesList.slice(0, 8).map(p => `<tr><td>${esc(p.name)}</td><td class="num">${esc(p.cpu)}%</td><td class="num">${esc(p.mem)}%</td></tr>`).join('')}
</table>
</div>

${d.startup.length ? `<div class="section"><h2>Programas que se abren al iniciar Windows (${d.startup.length})</h2>
<p class="muted" style="margin-top:0">Cuantos más programas arrancan solos, más tarda en encender el equipo.</p>
<p>${[...new Set(d.startup.map(x => cleanStartupName(x.Name)))].map(esc).join(' · ')}</p></div>` : ''}

<div class="section">
<h2>Glosario</h2>
<dl class="glossary">
  <dt>Puntuación de salud</dt><dd>Resumen de 0 a 100 basado en el uso del procesador, la memoria y el espacio en disco. Más de 80 es un buen estado.</dd>
  <dt>Procesador (CPU)</dt><dd>La pieza que ejecuta los programas. Si está siempre muy ocupado, el equipo va lento.</dd>
  <dt>Memoria RAM</dt><dd>Donde se guardan los programas abiertos mientras los usas. Si se llena, Windows recurre al disco, que es mucho más lento.</dd>
  <dt>Almacenamiento</dt><dd>Donde se guardan tus archivos y programas. Conviene dejar al menos un 15% libre.</dd>
</dl>
</div>

<div class="footer">
  Informe generado el ${esc(d.date)} por SENTIByte v${esc(APP_VERSION)}${d.admin ? ' (con permisos de administrador)' : ''}.
  Los datos se leyeron en este equipo y no se enviaron a ningún servidor. Los valores de uso reflejan el momento en que se generó el informe.
</div>
</body></html>`
}

// ─── Generación del PDF ─────────────────────────────────────────────────────
async function collect() {
  // El promedio se toma ANTES de recolectar: las consultas del informe disparan la CPU
  const started = Date.now()
  const avg = getCpuAverage(60_000, started)
  await ensureReady()
  const [status, hardware, specs, startup, plan, admin] = await Promise.all([
    getSystemStatus(),
    getAdvancedHardware({ waitBattery: true }),
    loadSpecs(),
    getStartupApps(),
    getPlans().catch(() => ({ active: null, available: [] })),
    isAdmin()
  ])
  const date = new Date(started).toLocaleString('es', { dateStyle: 'long', timeStyle: 'short' })
  if (avg != null) status.healthScore = calculateHealthScore(avg, status.ramPercent, status.disks)
  return {
    status, hardware, specs, startup, plan, admin, date, uptime: os.uptime(),
    cpu: avg ?? status.cpuUsage,
    cpuIsAverage: avg != null
  }
}

async function renderPdf(html) {
  const win = new BrowserWindow({ show: false, webPreferences: { javascript: false } })
  try {
    // Se escribe a un archivo temporal: las URL data: grandes pueden fallar
    const tmp = path.join(app.getPath('temp'), `sentibyte-informe-${process.pid}.html`)
    fs.writeFileSync(tmp, html, 'utf8')
    await win.loadFile(tmp)
    const pdf = await win.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true })
    fs.rmSync(tmp, { force: true })
    return pdf
  } finally {
    win.destroy()
  }
}

ipcMain.handle('export-report', async (event) => {
  try {
    const stamp = new Date().toISOString().slice(0, 10)
    const win = BrowserWindow.fromWebContents(event.sender)
    // app.getPath('desktop') respeta el escritorio redirigido a OneDrive
    const { canceled, filePath } = await dialog.showSaveDialog(win, {
      title: 'Guardar informe de salud',
      defaultPath: path.join(app.getPath('desktop'), `Informe SENTIByte ${stamp}.pdf`),
      filters: [{ name: 'Documento PDF', extensions: ['pdf'] }]
    })
    if (canceled || !filePath) return { success: false, message: 'Exportación cancelada.' }

    const data = await collect()
    const pdf = await renderPdf(renderHtml(data))
    fs.writeFileSync(filePath, pdf)

    if (process.env.SENTIBYTE_NO_OPEN !== '1') shell.openPath(filePath)
    return { success: true, path: filePath }
  } catch (error) {
    console.error('[report] export-report:', error)
    return { success: false, message: `No se pudo generar el informe: ${error.message}` }
  }
})

module.exports = { renderHtml, collect }
