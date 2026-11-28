// Datos de la versión publicada. Actualízalos en cada lanzamiento.
export const APP = {
  name: 'SENTIByte',
  version: '1.0.0',
  releaseDate: '2026-11-27',
  // Tamaño aproximado del instalador (ver release/SENTIByte-Setup.exe)
  installerSize: '116 MB',
  repo: 'https://github.com/saulperezgonza49-star/escuela'
}

// Enlace directo al instalador de la última versión publicada en GitHub Releases.
// Funciona mientras el archivo subido a la release se llame SENTIByte-Setup.exe.
export const DOWNLOAD_URL = `${APP.repo}/releases/latest/download/SENTIByte-Setup.exe`
export const RELEASES_URL = `${APP.repo}/releases`
