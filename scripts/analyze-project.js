import { renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

const reportUrl = new URL('../public/complexity.json', import.meta.url);
const explanationFields = ['explanation', 'explanationFr'];

// Only publish prose about this specific operation. The reviewed bounds and
// the definition of N are independent of the wording returned by the model.
const ranking = {
  operation: 'Rank the comparison results in the LQFT browser demo.',
  input: 'N is the number of structures in the comparison table, after measurements finish.',
  steps: 'Combine measured and modeled rows. Sort by the sum of insert, hit and miss throughput. Copy each row with its rank.',
  timeWithoutConstant: 'O(N log N)',
  memoryWithoutConstant: 'O(N)',
};

export async function generateReport(models, model) {
  const response = await models.generateContent({
    model,
    contents: JSON.stringify(ranking),
    config: {
      systemInstruction: 'Explain this ranking step in plain English (explanation) and Canadian French (explanationFr). Define N. Describe the typical comparison sort cost and the storage for the ranked rows. Keep each explanation under 70 words. Use plain text. Avoid estimates for the entire website.',
      maxOutputTokens: 768,
      automaticContinuation: false,
      responseMimeType: 'application/json',
      responseJsonSchema: {
        type: 'object',
        properties: { explanation: { type: 'string' }, explanationFr: { type: 'string' } },
        required: explanationFields,
        additionalProperties: false,
      },
      abortSignal: AbortSignal.timeout(60_000),
      httpOptions: { timeout: 60_000, retryOptions: { attempts: 1 } },
    },
  });
  if (response.candidates?.[0]?.finishReason !== 'STOP') throw new Error('Incomplete response');
  const data = JSON.parse(response.text);
  const report = { timeWithoutConstant: ranking.timeWithoutConstant, memoryWithoutConstant: ranking.memoryWithoutConstant };
  for (const field of explanationFields) {
    const value = data?.[field];
    if (typeof value !== 'string' || !value.trim() || value.length > 800) throw new Error('Invalid explanation');
    report[field] = value.trim();
  }
  return report;
}

async function analyzeProject() {
  dotenv.config({ path: fileURLToPath(new URL('../server/.env', import.meta.url)) });
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.log('No API key configured. Keeping the saved complexity report.');
    return;
  }
  const { aiConfig } = await import('../server/src/config/ai.js');
  const { models } = new GoogleGenAI({ apiKey });
  const report = await generateReport(models, aiConfig.model);
  const temporary = new URL(`./complexity-${process.pid}.tmp`, reportUrl);
  try {
    writeFileSync(temporary, JSON.stringify(report, null, 2) + '\n');
    renameSync(temporary, reportUrl);
  } catch (error) {
    try { unlinkSync(temporary); } catch { /* No temporary file to remove. */ }
    throw error;
  }
  console.log('Updated public/complexity.json.');
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  analyzeProject().catch(() => {
    console.error('Could not refresh the complexity report. The saved report is unchanged.');
    process.exitCode = 1;
  });
}
