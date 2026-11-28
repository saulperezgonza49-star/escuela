// Cuando la app se reinicia como administrador, la instancia nueva arranca mientras
// la anterior todavía se está cerrando. Si ambas usan la misma carpeta de datos de
// Electron a la vez, la nueva puede quedarse bloqueada al iniciar. Por eso la
// instancia elevada recibe --sb-wait-pid=<pid> y espera (máx. 15 s) a que la
// anterior termine antes de que Electron inicialice nada.
// Debe llamarse al principio del script principal, antes de app.whenReady().
module.exports = function waitForParent(argv = process.argv) {
  const arg = argv.find(a => a.startsWith('--sb-wait-pid='))
  if (!arg) return
  const pid = Number(arg.split('=')[1])
  if (!Number.isInteger(pid) || pid <= 0) return

  const pause = new Int32Array(new SharedArrayBuffer(4))
  const deadline = Date.now() + 15000
  while (Date.now() < deadline) {
    try {
      process.kill(pid, 0) // solo comprueba si el proceso existe
    } catch (error) {
      if (error.code === 'ESRCH') return // ya terminó
      // EPERM: existe pero no tenemos acceso → sigue vivo
    }
    Atomics.wait(pause, 0, 0, 150)
  }
}
