import React from 'react'
import { useTranslation } from 'react-i18next'
import { EditorialAd } from '../components/EditorialAd.jsx'
import { SEO } from '../components/SEO.jsx'
import { LocalizedLink } from '../components/ui/LocalizedLink.jsx'
import { PageTransition } from '../components/ui/PageTransition.jsx'

const labs = [
  { key: 'search', id: 'algorithm-memorizer', path: '/algorithm-memorizer' },
  { key: 'tree', id: 'lqft', path: '/projects/lqftBenchmark' },
  { key: 'camera', id: 'camera-fx', path: '/projects/cameraFx' },
]

export function BrowserLabsGuide() {
  const { t } = useTranslation()
  return (
    <PageTransition className="px-5 py-12 md:py-20">
      <SEO titleKey="guide.seoTitle" descriptionKey="guide.seoDesc" />
      <article className="mx-auto max-w-3xl text-gray-300 leading-relaxed">
        <LocalizedLink className="text-sm underline underline-offset-4 max-lg:inline-flex max-lg:min-h-11 max-lg:items-center" to="/projects">{t('qaLab.back')}</LocalizedLink>
        <header className="mt-5 mb-10 max-lg:mt-3 max-lg:mb-7">
          <h1 className="text-3xl md:text-5xl font-bold text-white">{t('guide.title')}</h1>
          <p className="mt-4 text-lg">{t('guide.intro')}</p>
        </header>
        {labs.map(({ key, id, path }) => (
          <section key={id} aria-labelledby={id} className="mb-10 max-lg:mb-4 max-lg:rounded-2xl max-lg:border max-lg:border-[var(--surface-border)] max-lg:bg-[var(--contrast-surface)] max-lg:p-4 sm:max-lg:p-6">
            <h2 id={id} className="scroll-mt-28 text-2xl font-semibold text-white">{t(`guide.${key}.title`)}</h2>
            <p className="mt-3">{t(`guide.${key}.purpose`)}</p>
            <ol className="my-4 ml-6 list-decimal space-y-2">
              {t(`guide.${key}.steps`, { returnObjects: true }).map(step => <li key={step}>{step}</li>)}
            </ol>
            <p>{t(`guide.${key}.result`)}</p>
            <LocalizedLink to={path} className="mt-3 inline-block font-semibold text-white underline underline-offset-4 max-lg:inline-flex max-lg:min-h-11 max-lg:items-center">
              {t(`guide.${key}.open`)}
            </LocalizedLink>
          </section>
        ))}
        <section aria-labelledby="results" className="mb-8 max-lg:mt-7">
          <h2 id="results" className="text-2xl font-semibold text-white">{t('guide.checkTitle')}</h2>
          <p className="mt-3">{t('guide.checkBody')}</p>
        </section>
        <EditorialAd />
      </article>
    </PageTransition>
  )
}

export default BrowserLabsGuide
