// Abre la app compilada (dist/) con datos reales y guarda una captura de cada pestaña.
// Uso: npm run screenshots   (las imágenes van a web/public/screenshots/)
// Opcional: electron scripts/screenshots.js <carpeta-de-salida>
const { app } = require('electron')
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'web', 'public', 'screenshots'))
const wait = (ms) => new Promise(r => setTimeout(r, ms))

// Si la ventana queda tapada por otras, Windows deja de pintarla y capturePage
// devuelve un fotograma viejo. Esto mantiene el renderizado activo.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.commandLine.appendSwitch('disable-background-timer-throttling')

// [nombre de archivo, pestaña, espera en ms]
const SHOTS = [
  ['dashboard', 'dashboard', 25000], // da tiempo a llenar el historial de CPU/RAM
  ['processes', 'processes', 3000],
  ['hardware',  'hardware',  16000],
  ['optimizer', 'optimizer', 1500],
  ['tools',     'tools',     15000],
  ['services',  'services',  15000]
]

app.whenReady().then(async () => {
  const { createMainWindow } = require(path.join(ROOT, 'src', 'ipc'))
  const win = createMainWindow({ loadDist: true, width: 1280, height: 800 })
  win.webContents.setBackgroundThrottling(false)
  await new Promise(r => win.webContents.once('did-finish-load', r))
  fs.mkdirSync(OUT, { recursive: true })

  const run = (js) => win.webContents.executeJavaScript(js)
  const save = async (name) => {
    const img = await win.webContents.capturePage()
    fs.writeFileSync(path.join(OUT, `${name}.png`), img.toPNG())
    console.log('  ✓', name)
  }

  // Siempre en modo oscuro con acento cian
  await run(`localStorage.setItem('sb-theme','dark'); localStorage.setItem('sb-accent','cyan'); location.reload()`)
  await new Promise(r => win.webContents.once('did-finish-load', r))

  for (const [name, tab, ms] of SHOTS) {
    await run(`document.querySelector('[data-tab="${tab}"]').click()`)
    await wait(ms)
    await save(name)
  }

  // Una captura en modo claro del estado general
  await run(`document.querySelector('[data-tab="dashboard"]').click()`)
  await run(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Modo claro'))?.click()`)
  await wait(2500)
  await save('dashboard-light')
  await run(`localStorage.setItem('sb-theme','dark')`)

  console.log('Capturas guardadas en', OUT)
  app.quit()
})
