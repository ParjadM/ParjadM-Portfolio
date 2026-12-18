import { slugContext } from './normalize.js'
import { currentEngine } from '../db/index.js'
import { BlogPost, Project } from '../db/mongo.js'
import { builtInProjectDetails, publicProjectDetails } from '../data/projectDescriptions.js'

const PAGE_HINTS = {
  '/': 'The user is on the portfolio home page.',
  '/about': 'The user is reading the About page (background, experience, education).',
  '/projects': 'The user is browsing the Projects gallery.',
  '/projects/lqftBenchmark': 'The user is on the LQFT Benchmark interactive demo page.',
  '/projects/cameraFx': 'The user is on the Camera FX browser demo.',
  '/projects/qaLab': 'The user is on the QA Engineering Lab page.',
  '/algorithm-memorizer': 'The user is on the Algorithm Memorizer — timed Python algorithm practice with Pyodide tests.',
  '/stats': 'Stats shows GitHub and LeetCode activity, ClickUp and a saved estimate for ranking LQFT results. The estimate assumes a comparison sort of N table rows and O(N) output space. There is no code submission form.',
  '/blog': 'The user is browsing the blog index.',
  '/contact': 'The user is on the Contact page.',
  '/interview': 'The user is on the Mock Interview page.',
  '/cli': 'The user is in fullscreen CLI terminal mode.',
  '/os': 'The user is in the ParjadOS desktop environment.',
  '/tech-news': 'The user is reading curated tech news.',
  '/explore': 'The user is on the Explore page.',
  '/guides/browser-labs': 'The visitor is reading the guide to the browser demos.',
  '/trust': 'The visitor is on the Trust page.',
  '/privacy': 'The visitor is reading the privacy notice.',
  '/terms': 'The visitor is reading the site terms.',
  '/intro': 'The visitor is watching the portfolio introduction.',
}

export const PUBLIC_AI_PATHS = [...Object.keys(PAGE_HINTS), '/blog/:id']

export function publicAiPath(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.length > 128) return ''
  const path = value.replace(/^\/fr(?=\/|$)/, '').replace(/\/+$/, '') || '/'
  if (Object.hasOwn(PAGE_HINTS, path)) return path
  if (/^\/blog\/[0-9a-f]{24}$/i.test(path)) return '/blog/:id'
  return ''
}

export async function loadPublicPageContext(requested, locale) {
  const path = publicAiPath(requested?.pathname)
  const fallback = { type: 'page', pathname: path === '/blog/:id' ? '/blog' : path }
  if (requested?.type === 'project') {
    const project = builtInProjectDetails(path === '/projects' ? requested.id : path, locale)
    if (project) return { ...fallback, type: 'project', ...project }
  }
  const id = typeof requested?.id === 'string' && /^[0-9a-f]{24}$/i.test(requested.id) ? requested.id : ''
  if (currentEngine !== 'mongo' || !id) return fallback

  try {
    if (requested.type === 'project' && path === '/projects') {
      const doc = await Project.findById(id, { title: 1, description: 1, tags: 1, githubUrl: 1, liveUrl: 1 }).maxTimeMS(1500).lean()
      if (doc) {
        const details = publicProjectDetails(doc)
        return {
          ...fallback, type: 'project', title: doc.title?.slice(0, 120),
          description: (locale === 'fr' ? details.descriptionFr || details.description : details.description)?.slice(0, 500),
          tags: (doc.tags || []).slice(0, 8).map(tag => tag.slice(0, 36)),
          githubUrl: doc.githubUrl?.slice(0, 200), liveUrl: details.liveUrl?.slice(0, 200),
        }
      }
    }
    if (requested.type === 'blog' && path === '/blog/:id' && requested.pathname.toLowerCase().endsWith(`/${id.toLowerCase()}`)) {
      const doc = await BlogPost.findOne({ _id: id, status: 'published', publishAt: { $lte: new Date() } }, { title: 1, excerpt: 1, category: 1 }).maxTimeMS(1500).lean()
      if (doc) return { ...fallback, type: 'blog', title: doc.title?.slice(0, 120), excerpt: doc.excerpt?.slice(0, 500), category: doc.category?.slice(0, 60) }
    }
  } catch {
    console.warn('AI page context unavailable')
  }
  return fallback
}

function formatProjectContext(project) {
  if (!project) return ''
  const lines = [`Focused project: ${project.title || 'Unknown'}`]
  if (project.description) lines.push(`Description: ${project.description}`)
  if (project.tags?.length) lines.push(`Tech stack: ${project.tags.join(', ')}`)
  if (project.githubUrl) lines.push(`GitHub: ${project.githubUrl}`)
  if (project.liveUrl) lines.push(`Live/demo: ${project.liveUrl}`)
  return lines.join('\n')
}

function formatBlogContext(blog) {
  if (!blog) return ''
  const lines = [`Focused blog post: ${blog.title || 'Unknown'}`]
  if (blog.category) lines.push(`Category: ${blog.category}`)
  if (blog.excerpt) lines.push(`Excerpt: ${blog.excerpt}`)
  return lines.join('\n')
}

export function normalizePageContext(pageContext) {
  if (!pageContext || typeof pageContext !== 'object') return null
  return {
    pathname: pageContext.pathname || '',
    type: pageContext.type || 'page',
    title: pageContext.title || '',
    id: pageContext.id || '',
    description: pageContext.description || '',
    tags: Array.isArray(pageContext.tags) ? pageContext.tags : [],
    excerpt: pageContext.excerpt || '',
    category: pageContext.category || '',
    githubUrl: pageContext.githubUrl || '',
    liveUrl: pageContext.liveUrl || '',
  }
}

export function buildContextSlug(pageContext, legacyContext) {
  const ctx = normalizePageContext(pageContext)
  if (ctx) {
    const slug = [ctx.type, ctx.pathname, ctx.title, ctx.id].filter(Boolean).join('|')
    if (slug) return slugContext(slug)
  }
  return slugContext(legacyContext)
}

export function resolveChatContext({ pageContext }) {
  const ctx = normalizePageContext(pageContext)
  const parts = []

  if (ctx?.pathname) {
    const path = publicAiPath(ctx.pathname)
    if (Object.hasOwn(PAGE_HINTS, path)) parts.push(PAGE_HINTS[path])
  }

  if (ctx?.type === 'project') {
    parts.push(formatProjectContext(ctx))
  } else if (ctx?.type === 'blog') {
    parts.push(formatBlogContext(ctx))
  } else if (ctx?.title && ctx?.description) {
    parts.push(`${ctx.title}: ${ctx.description}`)
  }

  return parts.join('\n\n') || 'The user is browsing the portfolio site.'
}

export function getPageGreeting(pathname, pageContext) {
  const ctx = normalizePageContext(pageContext)
  if (ctx?.type === 'project' && ctx.title) {
    return `Hi! Ask me anything about **${ctx.title}** — tech stack, design choices, or how it was built.`
  }
  if (ctx?.type === 'blog' && ctx.title) {
    return `Hi! I can help explain **${ctx.title}** or answer questions about this article.`
  }

  const path = pathname || ctx?.pathname || '/'
  if (path.includes('lqftBenchmark')) {
    return "Hi! You're on the LQFT Benchmark page. Ask about persistent trees, complexity, or how the demo works."
  }
  if (path.startsWith('/blog/')) {
    return 'Hi! Reading a blog post? I can summarize or explain it in plain language.'
  }
  if (path === '/stats') {
    return 'Hi! Ask about GitHub, LeetCode or the estimate for ranking LQFT results.'
  }
  if (path === '/interview') {
    return 'Hi! Ready to practice? I can explain how Mock Interview works or answer questions about Parjad.'
  }
  if (path === '/projects') {
    return 'Hi! Exploring projects? Ask about any build, tech stack, or use the Ask AI button on a card.'
  }
  if (path === '/about') {
    return 'Hi! On the About page — ask about experience, education, or background.'
  }
  if (path === '/contact') {
    return 'Hi! Need to reach Parjad? I can point you to the best way to get in touch.'
  }
  if (path === '/os' || path === '/cli') {
    return 'Hi! In terminal/OS mode — I know the commands, apps, and portfolio content. What do you need?'
  }
  if (path.startsWith('/admin')) {
    return 'Welcome to the Admin Dashboard. I can help with site content and AI knowledge management questions.'
  }
  return "Hi! I'm Parjad's AI assistant. How can I help you today?"
}
