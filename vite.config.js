import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'

const entry = (p) => fileURLToPath(new URL(p, import.meta.url))

// mfapi.in moved to api.mfapi.in (verified 27 Nov 2026).
// CORS is open (Access-Control-Allow-Origin: *), so the app can fetch directly.
// This proxy is kept only as an optional fallback: /mfapi/mf/search?q=SBI -> https://api.mfapi.in/mf/search?q=SBI
const mfapiProxy = {
  '/mfapi': {
    target: 'https://api.mfapi.in',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/mfapi/, ''),
  },
}

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      input: {
        main: entry('./index.html'),
        'monthly-pnl': entry('./monthly-pnl.html'),
      },
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('recharts')) return 'recharts'
          if (id.includes('victory-vendor') || id.includes('d3-')) return 'd3'
          return 'vendor'
        },
      },
    },
  },
  server: { port: 3000, proxy: mfapiProxy },
  preview: { port: 3000, proxy: mfapiProxy },
})
