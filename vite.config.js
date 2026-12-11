import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import process from 'node:process'

// F69 — endereço público do site, usado nas tags de prévia de link do index.html
// (%VITE_SITE_URL%). Com domínio próprio, basta definir VITE_SITE_URL no Render.
process.env.VITE_SITE_URL ||= 'https://rpgcustomizado.onrender.com'

export default defineConfig({
  plugins: [react()],
  appType: 'spa',
})
