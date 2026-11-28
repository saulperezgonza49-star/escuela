const { ipcMain } = require('electron')
const { execFile } = require('child_process')
const { isAdmin } = require('./admin')

// Nombres de servicio de Windows: letras, números y unos pocos símbolos seguros
const SERVICE_NAME_RE = /^[A-Za-z0-9_.\-$@]{1,256}$/

// Ejecuta PowerShell sin bloquear el proceso principal y devuelve el JSON como array
function psJson(command, timeout = 20000) {
  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', `[Console]::OutputEncoding=[Text.Encoding]::UTF8; ${command} | ConvertTo-Json -Compress`],
      { encoding: 'utf8', timeout, maxBuffer: 16 * 1024 * 1024, windowsHide: true },
      (error, stdout) => {
        if (error || !stdout || !stdout.trim()) return resolve([])
        try {
          const parsed = JSON.parse(stdout.trim())
          resolve(Array.isArray(parsed) ? parsed : [parsed])
        } catch {
          resolve([])
        }
      }
    )
  })
}

ipcMain.handle('get-windows-services', () =>
  psJson('Get-Service | Select-Object Name, DisplayName, @{n="Status";e={[int]$_.Status}}, @{n="StartType";e={[int]$_.StartType}}')
)

ipcMain.handle('stop-windows-service', async (event, serviceName) => {
  if (typeof serviceName !== 'string' || !SERVICE_NAME_RE.test(serviceName)) {
    return { success: false, message: 'Nombre de servicio no válido.' }
  }

  const admin = await isAdmin()
  // El nombre viaja por variable de entorno, nunca se interpola en el comando.
  // Códigos de salida: 2 = no existe, 3 = Windows no permitió detenerlo.
  const script = [
    '$s = Get-Service -Name $env:SENTIBYTE_SVC -ErrorAction SilentlyContinue',
    'if (-not $s) { exit 2 }',
    'try { Stop-Service -Name $env:SENTIBYTE_SVC -Force -ErrorAction Stop } catch { exit 3 }'
  ].join('; ')

  return new Promise((resolve) => {
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { timeout: 20000, windowsHide: true, env: { ...process.env, SENTIBYTE_SVC: serviceName } },
      (error) => {
        if (!error) return resolve({ success: true, message: `Servicio ${serviceName} detenido correctamente.` })
        if (error.code === 2) return resolve({ success: false, message: `El servicio «${serviceName}» no existe.` })
        resolve({
          success: false,
          message: admin
            ? `Windows no permitió detener «${serviceName}». Puede ser un servicio protegido o del que dependen otros.`
            : 'No se pudo detener el servicio. Ejecuta SENTIByte como administrador.'
        })
      }
    )
  })
})

module.exports = { psJson }
