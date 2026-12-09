import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// mfapi.in moved to api.mfapi.in (verified 27 Nov 2026).
// CORS is open (Access-Control-Allow-Origin: *), so the app can fetch directly.
// This proxy is kept only as an optional fallback: /mfapi/mf/search?q=SBI -> https://api.mfapi.in/mf/search?q=SBI
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/mfapi': {
        target: 'https://api.mfapi.in',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/mfapi/, ''),
      },
    },
  },
})
