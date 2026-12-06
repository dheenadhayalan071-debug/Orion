import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

function offlineAssetWorker(): Plugin {
  let assets: string[] = []
  return {
    name: 'orion-offline-asset-worker',
    apply: 'build',
    generateBundle(_options, bundle) {
      assets = Object.keys(bundle)
        .filter(name => /\.(js|css|woff2|woff|png|svg)$/.test(name))
        .map(name => `/${name}`)
    },
    closeBundle() {
      const shell = ['/', '/manifest.webmanifest', '/icon.svg', '/icons/orion-192.png', '/icons/orion-512.png', ...assets]
      const version = createHash('sha1').update(shell.join('|')).digest('hex').slice(0, 10)
      const source = `const CACHE='orion-shell-${version}';\nconst SHELL=${JSON.stringify(shell)};\nself.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));\nself.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('orion-shell-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));\nself.addEventListener('fetch',event=>{if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request).then(response=>{if(response.ok&&response.type==='basic'){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));}return response;}).catch(()=>caches.match('/'))));});\n`
      writeFileSync(resolve(process.cwd(), 'dist/sw.js'), source)
    },
  }
}

export default defineConfig({
  plugins: [react(), offlineAssetWorker()],
  server: { host: '0.0.0.0', allowedHosts: true },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three-vendor'
          if (id.includes('/node_modules/@react-three/fiber/')) return 'r3f-vendor'
          if (id.includes('/node_modules/lucide-react/')) return 'icons-vendor'
          if (id.includes('/node_modules/react/') || id.includes('/node_modules/react-dom/') || id.includes('/node_modules/scheduler/')) return 'react-vendor'
        },
      },
    },
  },
})
