import { createHash } from 'node:crypto'
import { readFileSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url))

/** Writes sw.js with the list of files this build made, so the app opens without internet. */
const serviceWorker = (): Plugin => ({
  name: 'service-worker',
  apply: 'build',
  configResolved(c) { if (c.build.outDir === '..') rmSync(here('../assets'), { recursive: true, force: true }) },
  generateBundle(_, bundle) {
    const files = ['./', 'logo.svg', 'icon-192.png', ...Object.keys(bundle).filter((f) => f !== 'index.html')]
    const version = createHash('sha256').update(files.join()).update(readFileSync(here('sw.js'))).update(readFileSync(here('index.html'))).digest('hex').slice(0, 10)
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync(here('sw.js'), 'utf8').replace("'__FILES__'", JSON.stringify(files)).replace('__VERSION__', version) })
  },
})

/** The demo is one HTML file with no server: its script, styles and logo go inside it. */
const oneFile = (): Plugin => ({
  name: 'one-file',
  enforce: 'post',
  generateBundle(_, bundle) {
    const html = bundle['index.html'] as { source: string }
    for (const [name, f] of Object.entries(bundle)) {
      if (name.endsWith('.css') && f.type === 'asset') html.source = html.source.replace(new RegExp(`<link[^>]*${name.replace(/[.]/g, '\\.')}[^>]*>`), () => `<style>${f.source}</style>`)
      else if (f.type === 'chunk') {
        html.source = html.source.replace(new RegExp(`<script[^>]*${name.replace(/[.]/g, '\\.')}[^>]*></script>`), '').replace('</body>', () => `<script type="module">${f.code.replace(/__VITE_PRELOAD__\w*/g, '[]').replace(/<\/script/g, '<\\/script')}</script></body>`)
      } else continue
      delete bundle[name]
    }
    html.source = html.source.replace(/<link rel="(icon|apple-touch-icon|manifest)"[^>]*>\s*/g, '')
  },
})

export default defineConfig(({ mode }) => ({
  base: './',
  resolve: { alias: { '@': here('src') } },
  plugins: [react(), tailwindcss(), mode === 'demo' ? oneFile() : serviceWorker()],
  build: mode === 'demo' ? { outDir: 'dist-demo', emptyOutDir: true, copyPublicDir: false, modulePreload: false, assetsInlineLimit: 1e7, rollupOptions: { output: { inlineDynamicImports: true } } } : { outDir: '..', emptyOutDir: false },
  server: { host: '127.0.0.1' },
}))
