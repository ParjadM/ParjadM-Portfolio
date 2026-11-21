import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import { createInstance } from 'i18next'
import { I18nextProvider } from 'react-i18next'
import { HomeSection } from '../src/pages/HomeSection.jsx'
import { localizePath } from '../src/utils/i18nRouting.js'

export async function renderHome(locale, translation) {
  const i18n = createInstance()
  await i18n.init({ lng: locale, resources: { [locale]: { translation } } })
  return renderToStaticMarkup(
    <HelmetProvider>
      <StaticRouter location={localizePath('/', locale)}>
        <I18nextProvider i18n={i18n}>
          <div className="site-shell prerendered-home">
            <main id="main-content" className="responsive-content pt-[4.75rem] sm:pt-20 md:pt-24">
              <HomeSection theme="emerald" />
            </main>
          </div>
        </I18nextProvider>
      </StaticRouter>
    </HelmetProvider>
  )
}
