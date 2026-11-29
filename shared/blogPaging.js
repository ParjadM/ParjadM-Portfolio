const categories = new Set(['technology', 'tutorial', 'personal'])

export const BLOG_RELATED_LIMIT = 3

export function readBlogPage(search) {
  const params = new URLSearchParams(search)
  const rawPage = params.get('page')
  const parsed = Number(rawPage)
  const page = Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : 1
  const category = params.get('category')
  return { page, category: categories.has(category) ? category : 'all' }
}

export function blogPageSearch(page, category = 'all') {
  const params = new URLSearchParams()
  if (page > 1) params.set('page', String(page))
  if (category !== 'all') params.set('category', category)
  const query = params.toString()
  return query ? `?${query}` : ''
}
