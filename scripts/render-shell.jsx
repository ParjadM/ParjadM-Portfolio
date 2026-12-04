import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Route, Routes, StaticRouter } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { Footer } from '../src/components/layout/Footer.jsx'
import { Header } from '../src/components/layout/Header.jsx'
import { PublicPageData } from '../src/utils/useFetchWithCache.js'
import { getLocaleFromPath, isFullscreenPath } from '../src/utils/i18nRouting.js'
import en from '../src/locales/en/translation.json'
import fr from '../src/locales/fr/translation.json'

const languages = {}
for (const [locale, translation] of Object.entries({ en, fr })) {
  const instance = createInstance()
  instance.init({ lng: locale, initAsync: false, resources: { [locale]: { translation } } })
  languages[locale] = instance
}

// The build and CMS responses share the client components, translation bundles
// and Helmet metadata. No database data or locale is stored between requests.
export function renderPage(template, pathname, element, { pattern = '*', pageData = null } = {}) {
  const locale = getLocaleFromPath(pathname)
  const context = {}
  const fullscreen = isFullscreenPath(pathname)
  const body = renderToStaticMarkup(
    <HelmetProvider context={context}>
      <StaticRouter location={pathname}>
        <I18nextProvider i18n={languages[locale]}>
          <PublicPageData.Provider value={pageData}>
            <div className={`site-shell prerendered-page${fullscreen ? '' : ' site-page-shell'}`} data-theme="emerald">
              {!fullscreen && <Header theme="emerald" />}
              <main id="main-content" tabIndex={-1} className={fullscreen ? '' : 'responsive-content pt-[4.75rem] sm:pt-20 md:pt-24'}>
                <Routes>
                  <Route path={pattern} element={element} />
                </Routes>
              </main>
              {!fullscreen && <Footer />}
            </div>
          </PublicPageData.Provider>
        </I18nextProvider>
      </StaticRouter>
    </HelmetProvider>,
  )
  const { title, meta, link, script } = context.helmet
  const head = [title, meta, link, script].map(tag => tag.toString()).join('\n    ')
  let html = template.replace('<html lang="en">', `<html lang="${locale === 'fr' ? 'fr-CA' : 'en'}">`)
    .replace(/<!--page-head-->[\s\S]*?<!--end-page-head-->/, () => head)
  if (pathname !== '/' && pathname !== '/fr') {
    html = html.replace(/<link\s+rel="preload"\s+as="image"[^>]*>/, '')
  }
  const state = pageData
    ? `<script type="application/json" id="public-page-data">${JSON.stringify(pageData).replace(/</g, '\\u003c')}</script>`
    : ''
  return html.replace('<div id="root"></div>', () => `<div id="root">${body}</div>${state}`)
}
