// Shared LLM API caller with timeout, retry, and error handling
const axios = require('axios');

const MAX_RETRIES = 3;
const TIMEOUT_MS = 120000; // 2 minutes per request
const RETRY_CODES = [429, 500, 502, 503, 504];

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function llmCall({ url, apiKey, model, messages, maxTokens, temperature }) {
  let lastError;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const response = await axios.post(
        url,
        {
          model,
          messages,
          max_tokens: maxTokens,
          temperature
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: `Bearer ${apiKey}`
          },
          timeout: TIMEOUT_MS
        }
      );

      const raw = response.data.choices[0].message.content.trim();
      const cleaned = raw.replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '');
      return JSON.parse(cleaned);

    } catch (err) {
      lastError = err;
      const status = err.response?.status;
      const isRetryable = !status || RETRY_CODES.includes(status) || err.code === 'ECONNABORTED';

      if (isRetryable && attempt < MAX_RETRIES) {
        const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000); // 1s, 2s, 4s... max 10s
        const reason = status ? `HTTP ${status}` : (err.code || err.message);
        console.log(`  [Retry] Attempt ${attempt}/${MAX_RETRIES} failed (${reason}), retrying in ${delay / 1000}s...`);
        await sleep(delay);
        continue;
      }

      // Not retryable or out of retries
      break;
    }
  }

  // Build a clear error message
  const status = lastError.response?.status;
  const body = lastError.response?.data;

  if (status === 401) throw new Error(`[${model}] Invalid API key (401 Unauthorized)`);
  if (status === 429) throw new Error(`[${model}] Rate limited (429) — tried ${MAX_RETRIES} times`);
  if (status === 402) throw new Error(`[${model}] Insufficient credits (402 Payment Required)`);
  if (status >= 500) throw new Error(`[${model}] API server error (${status}) — tried ${MAX_RETRIES} times`);
  if (lastError.code === 'ECONNABORTED') throw new Error(`[${model}] Request timed out after ${TIMEOUT_MS / 1000}s`);
  if (lastError instanceof SyntaxError) throw new Error(`[${model}] Invalid JSON response — model returned unparseable output`);

  const detail = body?.error?.message || lastError.message;
  throw new Error(`[${model}] API call failed: ${detail}`);
}

module.exports = { llmCall };
