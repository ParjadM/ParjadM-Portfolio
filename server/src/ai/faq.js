import { readFileSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import { normalizeText } from './normalize.js'
import { normalizeLocale } from './locale.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const faqPath = join(__dirname, '../../data/faq.json')

let faqEntries = null

function loadFaq() {
  if (faqEntries) return faqEntries
  try {
    const entries = JSON.parse(readFileSync(faqPath, 'utf8'))
    faqEntries = new Map()
    for (const entry of entries) {
      for (const pattern of entry.patterns) {
        faqEntries.set(normalizeText(pattern), entry)
      }
    }
  } catch {
    faqEntries = new Map()
  }
  return faqEntries
}

export function matchFaq(question, locale = 'en') {
  // Only remove greetings and politeness. Extra details can change the answer.
  const normalizedQuestion = normalizeText(question)
    .replace(/^(?:hi|hey|hello|bonjour|salut) /, '')
    .replace(/^(?:please|svp|s il vous plait) /, '')
    .replace(/ (?:please|svp|s il vous plait)$/, '')
  if (!normalizedQuestion || normalizedQuestion.length > 120) return null

  const french = normalizeLocale(locale) === 'fr'
  // In French, “résumé” requests a summary. Visitors ask for a CV by name.
  if (french && normalizedQuestion === 'resume') return null
  const entry = loadFaq().get(normalizedQuestion)
  if (!entry) return null
  return (french ? entry.answerFr : entry.answer) || null
}
