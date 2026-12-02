import React from 'react'
import { useTranslation } from 'react-i18next'
import { HomeSection } from '../src/pages/HomeSection.jsx'
import { AboutSection } from '../src/pages/AboutSection.jsx'
import { ProjectsSection } from '../src/pages/ProjectsSection.jsx'
import { LQFTBenchmarkPage } from '../src/pages/LQFTBenchmarkPage.jsx'
import { CameraFxPage } from '../src/pages/CameraFxPage.jsx'
import { QaLabPage } from '../src/pages/QaLabPage.jsx'
import { ContactSection } from '../src/pages/ContactSection.jsx'
import { StatsPage } from '../src/pages/StatsPage.jsx'
import { ExplorePage } from '../src/pages/ExplorePage.jsx'
import { AlgorithmMemorizerPage } from '../src/pages/AlgorithmMemorizerPage.jsx'
import { MockInterviewPage } from '../src/pages/MockInterviewPage.jsx'
import { PrivacyPage } from '../src/pages/PrivacyPage.jsx'
import { TermsPage } from '../src/pages/TermsPage.jsx'
import { TrustPage } from '../src/pages/TrustPage.jsx'
import { BrowserLabsGuide } from '../src/pages/BrowserLabsGuide.jsx'
import { NotFoundPage } from '../src/pages/NotFoundPage.jsx'
import { SEO } from '../src/components/SEO.jsx'
import { LocalizedLink } from '../src/components/ui/LocalizedLink.jsx'
import { renderPage } from './render-shell.jsx'

const pages = {
  home: HomeSection, about: AboutSection, projects: ProjectsSection, lqft: LQFTBenchmarkPage,
  cameraFx: CameraFxPage, qaLab: QaLabPage, contact: ContactSection, stats: StatsPage,
  explore: ExplorePage, algoMem: AlgorithmMemorizerPage, interview: MockInterviewPage,
  privacy: PrivacyPage, terms: TermsPage, trust: TrustPage, browserLabsGuide: BrowserLabsGuide, missing: NotFoundPage,
}

// The terminal, desktop, cinematic and external feed need browser APIs. Use
// the same descriptions and working links as the Explore directory before boot.
function BrowserAppIntro({ route }) {
  const { t } = useTranslation()
  return (
    <section className="container mx-auto max-w-3xl px-6 py-24">
      <SEO />
      <h1 className="text-3xl font-bold">{t(`explore.links.${route.id}.label`)}</h1>
      <p className="my-4">{t(`explore.links.${route.id}.desc`)}</p>
      <noscript>{t('seo.enableJavaScript')}</noscript>
      <p className="mt-4"><LocalizedLink to="/explore">{t('explore.title')}</LocalizedLink></p>
    </section>
  )
}

export function renderStaticPage(template, route, pathname) {
  const Page = pages[route.id]
  let element
  if (Page) element = <Page theme="emerald" />
  else if (route.id === 'admin') element = <SEO title="Admin — Parjad Minooei" description="Private admin area." noindex englishOnly />
  else element = <BrowserAppIntro route={route} />
  return renderPage(template, pathname, element)
}
