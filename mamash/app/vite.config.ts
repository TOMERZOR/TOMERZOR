import { createHash } from 'node:crypto'
import { readFileSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url))

/** Where the app is served. A preview of a link and an installed app need whole addresses. */
const SITE = 'https://tomerzor.github.io/TOMERZOR/mamash/'
/** The other teams of the course. Team 5 has the root, as it had before there were others. */
const TEAMS = [1, 2, 3, 4, 6, 7]

/**
 * The pages around the app. index.html is team 5's. Every other team has a folder with a page that says whose it is, its
 * own icon (logo.mjs) and its own service worker; the app itself, in assets, is one. sw.js gets the list of files this
 * build made, so the app opens without internet.
 */
const pages = (): Plugin => ({
  name: 'pages',
  enforce: 'post',
  apply: 'build',
  configResolved(c) { if (c.build.outDir === '..') rmSync(here('../assets'), { recursive: true, force: true }) },
  generateBundle(_, bundle) {
    const html = String((bundle['index.html'] as { source: string }).source), assets = Object.keys(bundle).filter((f) => f !== 'index.html')
    const read = (file: string) => readFileSync(here(file), 'utf8'), worker = read('sw.js'), colours = read('src/teams.css')
    const emit = (fileName: string, source: string) => void this.emitFile({ type: 'asset', fileName, source })
    const sw = (folder: string, team: string, files: string[], page: string) => {
      const version = createHash('sha256').update(files.join()).update(worker).update(page).digest('hex').slice(0, 10)
      emit(`${folder}sw.js`, worker.replace("'__FILES__'", JSON.stringify(files)).replace('__TEAM__', team).replace('__VERSION__', version))
    }
    sw('', 'mamash', ['./', 'logo.svg', 'icon-192.png', ...assets], html)
    for (const n of TEAMS) {
      const change = (page: string, from: string | RegExp, to: string) => { if (page.split(from).length !== 2) throw new Error(`index.html: ${from}`); return page.replace(from, to) }
      const dark = new RegExp(`data-team='${n}'\\]\\[data-theme='dark'\\] {\\s*--bg: (#\\w+)`).exec(colours)![1]!, at = `${SITE}${n}/`
      let page = html.replaceAll('"./assets/', '"../assets/')
      page = change(page, '<html ', `<html data-team="${n}" `)
      page = change(page, 'content="#0f120f"', `content="${dark}"`)
      page = change(page, /<meta name="description"[^>]*>/, [
        `<meta name="description" content="הלוז, המשימות והאנשים של צוות ${n}" />`,
        `<meta property="og:title" content="ממ״ש קל · צוות ${n}" />`,
        '<meta property="og:description" content="הלוז, המשימות והעדכונים של הצוות, במקום אחד" />',
        '<meta property="og:type" content="website" />',
        `<meta property="og:image" content="${at}icon-512.png" />`,
      ].join('\n    '))
      emit(`${n}/index.html`, page)
      emit(`${n}/manifest.webmanifest`, JSON.stringify({ ...JSON.parse(read('public/manifest.webmanifest')), id: new URL(at).pathname }, null, 2))
      emit(`${n}/manifest-ios.webmanifest`, read('public/manifest-ios.webmanifest'))
      sw(`${n}/`, `mamash${n}`, ['./', 'icon-192.png', ...assets.map((f) => `../${f}`)], page)
    }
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
  plugins: [react(), tailwindcss(), mode === 'demo' ? oneFile() : pages()],
  build: mode === 'demo' ? { outDir: 'dist-demo', emptyOutDir: true, copyPublicDir: false, modulePreload: false, assetsInlineLimit: 1e7, rollupOptions: { output: { inlineDynamicImports: true } } } : { outDir: '..', emptyOutDir: false },
  server: { host: '127.0.0.1' },
}))
