import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const API = 'http://localhost:8080'

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    host: true,
    port: 5173,
    // В режиме сервера фронт и API работают на одном домене — так проще для новичка:
    // один туннель, одна ссылка, никаких CORS-настроек.
    proxy: {
      '/api': { target: API, changeOrigin: true },
      '/uploads': { target: API, changeOrigin: true },
      '/demo': { target: API, changeOrigin: true },
    },
  },
  preview: {
    host: true,
    port: 4173,
    proxy: {
      '/api': { target: API, changeOrigin: true },
      '/uploads': { target: API, changeOrigin: true },
      '/demo': { target: API, changeOrigin: true },
    },
  },
  build: { outDir: 'dist', assetsDir: 'assets', target: 'es2020' },
})
