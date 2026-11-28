// Caché con refresco en segundo plano.
// En Windows muchas consultas de systeminformation lanzan PowerShell y tardan
// varios segundos. get() devuelve al instante el último valor conocido (o null)
// y, si está vencido, lanza un refresco sin bloquear a quien lo pide.
function cached(fetcher, interval, label = 'cache') {
  let value = null
  let updatedAt = 0
  let inFlight = null

  const refresh = () => {
    if (!inFlight) {
      inFlight = Promise.resolve()
        .then(fetcher)
        .then(v => { value = v; updatedAt = Date.now() })
        .catch(err => console.error(`[${label}]`, err.message))
        .finally(() => { inFlight = null })
    }
    return inFlight
  }

  return {
    get() {
      if (Date.now() - updatedAt > interval) refresh()
      return value
    },
    refresh
  }
}

module.exports = { cached }
