function boundedText(max, predicate = () => true) {
  return value => typeof value === 'string' && value.length <= max && predicate(value)
}

function mediaUrl(value) {
  if (value === '') return true
  if (/^\/(?![\\/])/.test(value)) return !/[\s\\]/.test(value)
  try {
    const url = new URL(value)
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
  } catch {
    return false
  }
}

const tags = value => Array.isArray(value) && value.length <= 40 && value.every(boundedText(80))
const boolean = value => typeof value === 'boolean'
const title = boundedText(260, value => Boolean(value.trim()))
const link = boundedText(2048, mediaUrl)
const articleFields = {
  title,
  excerpt: boundedText(2048),
  content: boundedText(90_000),
  image: link,
  featured: boolean,
  category: value => ['personal', 'technology', 'tutorial'].includes(value),
  date: boundedText(10, value => /^\d{4}-\d{2}-\d{2}$/.test(value)),
  readTime: boundedText(80),
  tags,
  status: value => ['draft', 'published'].includes(value),
  publishAt: boundedText(40, value => /^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value) && Number.isFinite(Date.parse(value))),
}
const projectFields = {
  title,
  description: boundedText(20_000),
  tags,
  liveUrl: link,
  githubUrl: link,
  image: link,
  featured: boolean,
  order: value => typeof value === 'number' && Number.isSafeInteger(value),
}

function parseFields(input, fields) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null
  const entries = Object.entries(input)
  if (!entries.length || entries.some(([name, value]) => !Object.hasOwn(fields, name) || !fields[name](value))) return null
  return Object.fromEntries(entries)
}

export function parseArticleFields(input) {
  return parseFields(input, articleFields)
}

export function parseProjectFields(input) {
  return parseFields(input, projectFields)
}
