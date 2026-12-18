import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const api = 'http://localhost:3000'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  root: 'src',
  publicDir: '../public',
  build: {
    outDir: '../dist',
    emptyOutDir: true
  },
  server: {
    proxy: { '/api': api, '/embed': api }
  }
})
