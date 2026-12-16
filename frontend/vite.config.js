import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // The browser only talks to Vite; /api is forwarded to Laravel (no CORS setup).
    proxy: { '/api': process.env.VILA_API ?? 'http://127.0.0.1:8000' },
  },
})
