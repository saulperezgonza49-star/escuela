const { ipcMain } = require('electron')
const { execFile } = require('child_process')

// GUIDs oficiales de los planes de energía de Windows
const PLANS = {
  high:     '8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c', // Alto rendimiento
  balanced: '381b4222-f694-41f0-9685-ff5bb260df2e', // Equilibrado
  saver:    'a1841308-35b6-436a-9f92-7632937237f6'  // Ahorro de energía
}
const NAMES = { high: 'Alto rendimiento', balanced: 'Equilibrado', saver: 'Ahorro de energía' }
const GUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi

function powercfg(args) {
  return new Promise((resolve, reject) => {
    execFile('powercfg', args, { encoding: 'utf8', timeout: 15000, windowsHide: true }, (error, stdout) => {
      if (error) reject(error)
      else resolve(stdout)
    })
  })
}

const keyOf = (guid) => Object.keys(PLANS).find(k => PLANS[k] === String(guid).toLowerCase()) || null

const exists = (guid) => powercfg(['/query', guid]).then(() => true, () => false)

// Ojo: en muchos portátiles Windows oculta "Alto rendimiento" de `powercfg /list`
// cuando no está activo, aunque sigue instalado. `/query <guid>` sí lo encuentra,
// así que se usa para saber qué planes existen. La salida está traducida al
// idioma de Windows: solo se leen los GUID.
async function getPlans() {
  const keys = Object.keys(PLANS)
  const [active, ...found] = await Promise.all([powercfg(['/getactivescheme']), ...keys.map(k => exists(PLANS[k]))])
  const activeGuid = ((active.match(GUID_RE) || [])[0] || '').toLowerCase()
  return {
    active: keyOf(activeGuid),
    available: keys.filter((k, i) => found[i])
  }
}

module.exports = { getPlans, PLAN_NAMES: NAMES }

ipcMain.handle('get-power-plan', async () => {
  try {
    return await getPlans()
  } catch (error) {
    console.error('[power] get-power-plan:', error.message)
    return { active: null, available: [] }
  }
})

ipcMain.handle('set-power-plan', async (event, planKey) => {
  const guid = PLANS[planKey]
  if (!guid) return { success: false, message: 'Plan no válido.' }

  try {
    if (!(await exists(guid))) {
      // Algunos equipos traen el plan eliminado pero conservan la plantilla de
      // Windows: duplicatescheme con el mismo GUID lo restaura. Si no hay plantilla,
      // el equipo simplemente no incluye ese plan.
      try {
        await powercfg(['-duplicatescheme', guid, guid])
      } catch {
        return { success: false, message: `Tu equipo no incluye el plan «${NAMES[planKey]}».${planKey === 'saver' ? ' Puedes usar el ahorro de batería de Windows en su lugar.' : ''}` }
      }
    }
    await powercfg(['/setactive', guid])

    const { active } = await getPlans()
    if (active !== planKey) throw new Error('El plan no quedó activo')
    return { success: true, active, message: `Plan de energía activo: ${NAMES[planKey]}` }
  } catch (error) {
    console.error('[power] set-power-plan:', error.message)
    return { success: false, message: `No se pudo activar «${NAMES[planKey]}». Puede que tu equipo no admita este plan.` }
  }
})
