// @ts-check
import { defineConfig } from 'astro/config'
import tailwindcss from '@tailwindcss/vite'

// Cambia `site` por el dominio final cuando publiques la web
// (se usa para las URLs absolutas de las etiquetas Open Graph).
export default defineConfig({
  site: 'https://sentibyte.example.com',
  vite: {
    plugins: [tailwindcss()]
  }
})
