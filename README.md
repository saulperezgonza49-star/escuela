# SENTIByte

Monitor de salud y optimizador para PC con Windows, hecho con Electron, Vue 3, Vite y Tailwind CSS 4.
Incluye su página web de descarga en [`web/`](web/) (Astro).

## Estructura

```
main.js            Proceso principal de Electron
preload.js         Puente seguro entre interfaz y sistema (window.api)
src/ipc/           Handlers del sistema: métricas, procesos, servicios, energía…
src/views/         Pantallas de la app (una por pestaña)
src/components/    Componentes reutilizables (tarjetas, anillos, gráficas, avisos)
resources/         Icono de la app (icon.svg → icon.png)
scripts/           Generar el icono y las capturas de pantalla
web/               Página web de descarga (Astro)
```

## Desarrollo

```bash
npm install
npm run dev          # Vite + Electron con recarga en caliente
```

## Autoprueba

Ejecuta todas las funciones de la app (igual que la interfaz) y guarda un informe y capturas en `selftest-output/`:

```bash
npm run selftest         # sin permisos de administrador
npm run selftest:admin   # la vuelve a abrir como administrador (Windows pide confirmación)
```

El limpiador se prueba en una carpeta temporal propia, el diálogo de exportar se simula, no se detiene
ningún servicio real y el plan de energía se devuelve al original al terminar.

## Crear el instalador

```bash
npm run dist         # genera release/SENTIByte-Setup.exe
```

## Publicar una versión

1. Sube `version` en `package.json` y en `web/src/config.ts`.
2. Ejecuta `npm run dist`.
3. En GitHub, crea una *Release* nueva y adjunta `release/SENTIByte-Setup.exe` **con ese nombre exacto**.
   El botón de la web apunta a `releases/latest/download/SENTIByte-Setup.exe`, así que siempre descarga la última.

## Página web

```bash
npm --prefix web install
npm run web:dev      # http://localhost:4321
npm run web:build    # genera web/dist/ (sitio estático)
```

`web/dist/` se puede subir tal cual a Netlify, Vercel, Cloudflare Pages o GitHub Pages.
Antes de publicar, cambia `site` en `web/astro.config.mjs` por tu dominio.

Para actualizar las capturas de la web con la versión actual de la app:

```bash
npm run screenshots  # guarda las imágenes en web/public/screenshots/
```

> Las capturas muestran datos reales del equipo donde se generan (modelo, procesos, servicios).
> Revísalas antes de publicar.
