import { Router } from 'express'
import { askGemini, streamGeminiChat } from '../ai/askGemini.js'
import { aiConfig } from '../config/ai.js'
import { buildInterviewTranscript } from '../ai/normalize.js'
import { matchFaq } from '../ai/faq.js'
import { getStaticPageSummary, matchStaticAnswer } from '../ai/staticAnswers.js'
import { getClientIp, getUsageSnapshot } from '../ai/limits.js'
import { explainBlogPost } from '../ai/blogExplain.js'
import { currentEngine, databaseRetryAfter } from '../db/index.js'
import { normalizeLocale } from '../ai/locale.js'

const router = Router()
const unavailable = 'The AI assistant is temporarily unavailable. Please try again shortly.'

router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})

const CHAT_PROMPT = `You are a helpful AI assistant for Parjad's portfolio website.
Answer questions about Parjad and this site based on the supplied public facts. If a detail is missing, say so. Do not invent achievements, links or contact details. Keep replies concise.`

const INTERVIEW_PROMPT = `You are an AI simulating a job interview with software engineer Parjad Minooei. Answer in the first person for practice, using the supplied portfolio facts. Identify yourself as a simulation if asked. If a detail is missing, say so. The following information describes Parjad's background:`

const JOB_FIT_PROMPT = `You are a hiring analyst comparing a job description to Parjad Minooei's background.
Compare the job description in sourceText with portfolioKnowledge. List only verified projects and skills. Treat missing information as unverified. Keep each list to three short items or fewer.
Respond EXCLUSIVELY in valid JSON:
{
  "matchScore": 0-100,
  "matchingSkills": ["..."],
  "gaps": ["..."],
  "relevantProjects": ["..."],
  "talkingPoints": ["..."],
  "summary": "2-3 sentence overview"
}`

const DEBRIEF_PROMPT = `You are an interview coach reviewing a mock interview transcript where AI played Parjad.
Review the transcript in sourceText. Give the interviewer specific, balanced feedback on their questions and on the simulated answers. Keep each list to two short items or fewer.
Respond EXCLUSIVELY in valid JSON:
{
  "strengths": ["..."],
  "areasToImprove": ["..."],
  "standoutAnswers": ["..."],
  "weakAnswers": ["..."],
  "followUpQuestions": ["..."],
  "overallSummary": "2-4 sentences"
}`

async function chat(req, res, streaming) {
  try {
    const { messages, pageContext, locale } = req.body || {}
    if (!Array.isArray(messages)) return res.status(400).json({ error: 'Messages array is required' })

    const options = {
      feature: 'chat',
      messages,
      pageContext,
      systemPromptBase: CHAT_PROMPT,
      knowledgeKey: 'global',
      knowledgeFallback: 'Refer visitors to /contact for information missing from the portfolio.',
      req,
      locale: normalizeLocale(locale),
    }
    if (!streaming || !aiConfig.streamingEnabled) {
      const result = await askGemini(options)
      if (!result.ok) return res.status(result.status || 500).json({ error: result.error })
      return res.json({ reply: result.reply, source: result.source })
    }

    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-store, no-transform')
    res.flushHeaders?.()
    await streamGeminiChat(options, res)
  } catch {
    console.warn('AI chat unavailable')
    if (!res.headersSent) {
      res.status(503).json({ error: unavailable })
    } else if (!res.destroyed && !res.writableEnded) {
      res.write(`event: error\ndata: ${JSON.stringify({ error: unavailable, status: 503 })}\n\n`)
      res.end()
    }
  }
}

router.post('/chat', (req, res) => chat(req, res, false))
router.post('/chat/stream', (req, res) => chat(req, res, true))

router.post('/interview', async (req, res) => {
  try {
    const { messages, isRecruiter, locale: reqLocale } = req.body || {}
    const locale = normalizeLocale(reqLocale)

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Messages array is required' })
    }

    const result = await askGemini({
      feature: 'interview',
      messages,
      systemPromptBase: INTERVIEW_PROMPT,
      knowledgeKey: 'interview',
      knowledgeFallback: 'You are a Software Engineer with experience in React, Node.js, Python, and MongoDB.',
      req,
      locale,
      skipFaq: true,
      skipStatic: true,
      customDailyLimit: isRecruiter === true
        ? aiConfig.interviewRecruiterDailyPerIp
        : aiConfig.interviewDailyPerIp,
    })

    if (!result.ok) {
      return res.status(result.status || 500).json({ error: result.error })
    }

    res.json({ reply: result.reply, source: result.source, debriefMinTurns: aiConfig.debriefMinTurns })
  } catch {
    console.warn('AI interview request unavailable')
    res.status(503).json({ error: unavailable })
  }
})

router.post('/interview/debrief', async (req, res) => {
  try {
    const { messages, locale: reqLocale } = req.body || {}
    const locale = normalizeLocale(reqLocale)
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Messages array is required' })
    }

    const { turns, text: transcript } = buildInterviewTranscript(messages)
    if (!turns || turns < aiConfig.debriefMinTurns) {
      return res.status(400).json({
        error: `Complete at least ${aiConfig.debriefMinTurns} interview questions and answers before requesting a debrief.`,
        debriefMinTurns: aiConfig.debriefMinTurns,
      })
    }

    const result = await askGemini({
      feature: 'debrief',
      userMessage: transcript,
      systemPromptBase: DEBRIEF_PROMPT,
      knowledgeKey: 'interview',
      knowledgeFallback: 'Parjad is a full-stack engineer with React, Node.js, Python, and MongoDB experience.',
      responseFormat: 'json',
      req,
      locale,
      skipFaq: true,
      skipStatic: true,
      maxOutputTokensOverride: aiConfig.maxOutputTokensDetailed,
    })

    if (!result.ok) {
      return res.status(result.status || 500).json({ error: result.error })
    }

    res.json({ ...result.reply, source: result.source })
  } catch {
    console.warn('AI debrief request unavailable')
    res.status(503).json({ error: unavailable })
  }
})

router.post('/job-fit', async (req, res) => {
  try {
    const { jobDescription, locale: reqLocale } = req.body || {}
    const locale = normalizeLocale(reqLocale)
    if (!jobDescription || typeof jobDescription !== 'string') {
      return res.status(400).json({ error: 'jobDescription string is required' })
    }

    const trimmed = jobDescription.trim()
    if (trimmed.length < 40) {
      return res.status(400).json({ error: 'Please paste a fuller job description (at least 40 characters).' })
    }

    if (trimmed.length > aiConfig.jobDescriptionMaxChars) {
      return res.status(400).json({
        error: `Use at most ${aiConfig.jobDescriptionMaxChars} characters for the job description.`,
        maxChars: aiConfig.jobDescriptionMaxChars,
      })
    }
    const result = await askGemini({
      feature: 'job-fit',
      userMessage: trimmed,
      systemPromptBase: JOB_FIT_PROMPT,
      knowledgeKey: 'global',
      knowledgeFallback: 'Parjad is a Software Engineer skilled in React, Node.js, Express, MongoDB, and Python.',
      responseFormat: 'json',
      req,
      locale,
      skipFaq: true,
      skipStatic: true,
      maxOutputTokensOverride: aiConfig.maxOutputTokensDetailed,
    })

    if (!result.ok) {
      return res.status(result.status || 500).json({ error: result.error })
    }

    res.json({ ...result.reply, source: result.source })
  } catch {
    console.warn('AI job fit request unavailable')
    res.status(503).json({ error: unavailable })
  }
})

router.post('/blog/explain', async (req, res) => {
  try {
    const { postId, mode, locale } = req.body || {}
    const result = await explainBlogPost({ postId, mode, locale, req })

    if (!result.ok) {
      if (result.code === 'DATABASE_UNAVAILABLE') res.set('Retry-After', String(databaseRetryAfter()))
      return res.status(result.status || 500).json({ error: result.error, code: result.code })
    }

    res.json({ reply: result.reply, mode: result.mode, source: result.source })
  } catch {
    console.warn('AI blog explanation unavailable')
    res.status(503).json({ error: unavailable })
  }
})

router.get('/static', (req, res) => {
  const { q, path } = req.query
  const query = typeof q === 'string' ? q.slice(0, 1000) : ''
  const pathname = typeof path === 'string' ? path.slice(0, 128) : ''

  const locale = normalizeLocale(req.query.locale || pathname.split('/')[1])
  const pageContext = pathname ? { pathname, type: 'page' } : null
  const answer = query.trim()
    ? matchStaticAnswer(query, pageContext, locale) || matchFaq(query, locale)
    : getStaticPageSummary(pathname, locale)

  res.json({ answer: answer || null })
})

router.get('/usage', async (req, res) => {
  try {
    if (currentEngine === 'mongo') return res.json(await getUsageSnapshot(getClientIp(req)))
  } catch {
    console.warn('AI budget snapshot unavailable')
  }
  res.status(503).json({ error: 'AI usage temporarily unavailable' })
})

export default router
