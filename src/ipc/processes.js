const { ipcMain } = require('electron')

// PIDs que nunca se deben finalizar (System Idle Process y System)
const PROTECTED_PIDS = new Set([0, 4])

ipcMain.handle('kill-process', async (event, pid) => {
  const target = Number(pid)
  if (!Number.isInteger(target) || target <= 0 || PROTECTED_PIDS.has(target)) {
    return { success: false, message: 'PID no válido.' }
  }
  if (target === process.pid) {
    return { success: false, message: 'No se puede finalizar la propia aplicación.' }
  }

  try {
    process.kill(target)
    return { success: true, message: `Proceso ${target} finalizado.` }
  } catch (error) {
    const message = error.code === 'EPERM'
      ? 'Acceso denegado. Ejecuta como Administrador para finalizar este proceso.'
      : error.code === 'ESRCH'
        ? 'El proceso ya no existe.'
        : `No se pudo finalizar el proceso: ${error.message}`
    return { success: false, message }
  }
})
