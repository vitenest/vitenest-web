import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const api = 'http://localhost:3000'
const src = path.join(import.meta.dirname, 'src')

/** The development server answers every /admin address with the admin panel, like server/app.js does. */
const adminPanel = {
  name: 'admin-panel',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (/^\/admin(\/[^.]*)?(\?.*)?$/.test(req.url)) req.url = '/admin/index.html'
      next()
    })
  }
}

// Two separate apps: the website for visitors and the admin panel.
// https://vite.dev/guide/build#multi-page-app
export default defineConfig({
  plugins: [react(), adminPanel],
  root: 'src',
  publicDir: '../public',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    rolldownOptions: {
      input: { website: path.join(src, 'index.html'), admin: path.join(src, 'admin/index.html') },
      output: {
        // One file for what both panels use, instead of many tiny ones.
        codeSplitting: {
          groups: [{ name: 'shared', test: /src[\\/]common[\\/](?!components[\\/]NamedIcon)|[\\/]shared[\\/]|node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ }]
        }
      }
    }
  },
  server: {
    proxy: { '/api': api, '/embed': api }
  }
})
