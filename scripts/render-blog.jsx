import React from 'react'
import { BlogSection } from '../src/pages/BlogSection.jsx'
import { BlogPostPage } from '../src/pages/BlogPostPage.jsx'
import { NotFoundPage } from '../src/pages/NotFoundPage.jsx'
import { renderPage } from './render-shell.jsx'

export function renderBlog(template, pathname, pageData, detail, missing) {
  const Page = missing ? NotFoundPage : detail ? BlogPostPage : BlogSection
  const prefix = pathname.startsWith('/fr/') ? '/fr' : ''
  const pattern = detail ? `${prefix}/blog/:id` : `${prefix}/blog`
  return renderPage(template, pathname, <Page theme="emerald" />, { pattern, pageData })
}
