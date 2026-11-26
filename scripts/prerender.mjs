import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'vite'
import { prerenderRoutes } from '../src/config/publicRoutes.js'
import { localizePath } from '../src/utils/i18nRouting.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = path.join(root, 'dist')
const template = readFileSync(path.join(dist, 'index.html'), 'utf8')

async function compile(entry, outDir) {
  await build({
    root,
    configFile: false,
    esbuild: { jsx: 'automatic' },
    // Vercel packages this generated module separately from the frontend.
    // Bundle its runtime imports so the function only needs Node built-ins.
    ssr: { noExternal: entry === 'render-blog' },
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    build: {
      ssr: path.join(root, 'scripts', `${entry}.jsx`),
      outDir,
      copyPublicDir: false,
      rollupOptions: { output: { entryFileNames: `${entry}.mjs`, inlineDynamicImports: true } },
    },
  })
}

const functionDir = path.join(root, 'server', 'dist')
await compile('render-blog', functionDir)
writeFileSync(path.join(functionDir, 'page-template.html'), template)
const renderDir = mkdtempSync(path.join(root, 'node_modules', '.page-render-'))
try {
  await compile('render-home', renderDir)
  const { renderStaticPage } = await import(pathToFileURL(path.join(renderDir, 'render-home.mjs')).href)
  const routes = [
    ...prerenderRoutes(),
    { id: 'admin', path: '/admin' },
    { id: 'admin', path: '/admin/login' },
    { id: 'missing', path: '/404' },
  ]
  for (const route of routes) {
    for (const locale of ['en', 'fr']) {
      const pathname = localizePath(route.path, locale)
      const file = path.join(dist, pathname === '/' ? 'index.html' : `${pathname.slice(1)}.html`)
      mkdirSync(path.dirname(file), { recursive: true })
      writeFileSync(file, renderStaticPage(template, route, pathname))
    }
  }
  console.log(`Rendered ${routes.length * 2} localized pages. The production blog reads published content at request time.`)
} finally {
  rmSync(renderDir, { recursive: true, force: true })
}
