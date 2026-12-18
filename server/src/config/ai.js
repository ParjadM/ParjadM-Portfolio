function boundedSetting(raw, fallback, min, max) {
  const value = Number(raw)
  return Number.isInteger(value) && value >= min && value <= max ? value : fallback
}

export const aiConfig = {
  dailyCallLimit: Number(process.env.AI_DAILY_CALL_LIMIT || 200),
  chatDailyPerIp: Number(process.env.AI_CHAT_DAILY_PER_IP || 15),
  interviewDailyPerIp: Number(process.env.AI_INTERVIEW_DAILY_PER_IP || 10),
  interviewRecruiterDailyPerIp: Number(process.env.AI_INTERVIEW_RECRUITER_DAILY_PER_IP || 25),
  maxOutputTokens: Number(process.env.AI_MAX_OUTPUT_TOKENS || 256),
  knowledgeMaxChars: Number(process.env.AI_KNOWLEDGE_MAX_CHARS || 800),
  publicSummaryCacheTtl: Number(process.env.AI_CACHE_TTL_PUBLIC_SUMMARY ?? process.env.AI_CACHE_TTL_CHAT ?? 2592000),
  jobFitDailyPerIp: Number(process.env.AI_JOB_FIT_DAILY_PER_IP || 3),
  debriefDailyPerIp: Number(process.env.AI_DEBRIEF_DAILY_PER_IP || 5),
  blogExplainDailyPerIp: Number(process.env.AI_BLOG_EXPLAIN_DAILY_PER_IP || 10),
  jobDescriptionMaxChars: boundedSetting(process.env.AI_JOB_DESCRIPTION_MAX_CHARS, 2000, 40, 16_000),
  // A debrief reads the latest 20 complete exchanges.
  debriefMinTurns: boundedSetting(process.env.AI_DEBRIEF_MIN_TURNS, 3, 1, 20),
  maxOutputTokensDetailed: Number(process.env.AI_MAX_OUTPUT_TOKENS_DETAILED || 512),
  maxHistoryTurns: Number(process.env.AI_MAX_HISTORY_TURNS || 4),
  maxProviderInputBytes: 16_000,
  maxProviderOutputTokens: 1024,
  providerTimeoutMs: 20_000,
  concurrentCalls: Number(process.env.AI_CONCURRENT_CALLS || 6),
  knowledgeCacheMs: Number(process.env.AI_KNOWLEDGE_CACHE_MS || 60000),
  model: process.env.AI_GEMINI_MODEL || 'gemini-3.5-flash-lite',
  streamingEnabled: process.env.AI_STREAMING_ENABLED !== 'false',
}
