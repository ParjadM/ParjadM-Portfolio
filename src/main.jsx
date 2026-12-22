import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import '@fontsource-variable/outfit'
import './index.css'
import './visual-polish.css'
import './pages/HomeSection.css'
import './theme-contrast.css'
import { apiCache } from './utils/apiClient.js'
import i18n, { ensureLocale } from './i18n.js'
import { getLocaleFromPath } from './utils/i18nRouting.js'
import { preloadPublicRoute } from './components/layout/AppRoutes.jsx'
import { ErrorBoundary } from './components/ErrorBoundary.jsx'
import { installErrorReporter } from './utils/errorReporter.js'
import { installWebVitalsReporter } from './utils/webVitals.js'
import { installChunkLoadRecovery } from './utils/lazyWithRetry.js'
import { installConsentRuntime } from './utils/consentManager.js'

installConsentRuntime()
installChunkLoadRecovery()
installErrorReporter()
installWebVitalsReporter()

// Drop one-shot recovery cache-bust param after a successful boot.
try {
  const url = new URL(window.location.href)
  if (url.searchParams.has('_chunkfix')) {
    url.searchParams.delete('_chunkfix')
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
  }
} catch {}

async function bootstrap() {
  const initialLocale = getLocaleFromPath(window.location.pathname)
  await Promise.all([ensureLocale(initialLocale), preloadPublicRoute(window.location.pathname)])
  // URL locale must win over detector/localStorage before first paint.
  if (i18n.language !== initialLocale) {
    await i18n.changeLanguage(initialLocale)
  }

  const pageData = document.getElementById('public-page-data')
  if (pageData) {
    const { url, payload } = JSON.parse(pageData.textContent)
    apiCache.set(url, payload)
    pageData.remove()
  }

  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  )
}

bootstrap()
