import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Frontend lives in /web. The Express server (server/index.js) boots Vite in
// middleware mode so everything is served from a single port (4332).
export default defineConfig({
  root: 'web',
  plugins: [react()],
  server: { middlewareMode: true },
  appType: 'custom',
})
