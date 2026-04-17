/**
 * AI API Integration (Groq — free, OpenAI-compatible)
 * ────────────────────────────────────────────────────
 * Uses api.groq.com with llama-3.3-70b-versatile model.
 * API key is stored in chrome.storage.local so the user
 * can configure it once via the sidebar settings.
 *
 * To get a free key:  https://console.groq.com → API Keys → Create
 */

const API_BASE = 'https://api.groq.com/openai/v1'
const MODEL = 'llama-3.3-70b-versatile'
const MAX_TOKENS = 800
const MAX_RETRIES = 3
const DEFAULT_KEY = '' // Removed for GitHub push, set this via the UI's AI Settings!

/* ── API Key Management ── */
let cachedApiKey: string | null = null

async function getApiKey(): Promise<string> {
  if (cachedApiKey) return cachedApiKey
  try {
    const result = await chrome.storage.local.get(['uxe_groq_api_key'])
    cachedApiKey = result.uxe_groq_api_key || DEFAULT_KEY
    return cachedApiKey
  } catch {
    return DEFAULT_KEY
  }
}

export async function setApiKey(key: string): Promise<void> {
  cachedApiKey = key.trim()
  await chrome.storage.local.set({ uxe_groq_api_key: cachedApiKey })
}

export async function getStoredApiKey(): Promise<string> {
  return getApiKey()
}

/* ── Types ── */
interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

interface ChatResponse {
  choices: Array<{
    message: {
      content: string
    }
  }>
  error?: {
    message: string
  }
}

/**
 * Core AI caller with retry + exponential backoff.
 * Retries on 500/502/503/504 and network errors up to MAX_RETRIES times.
 */
async function callAI(messages: ChatMessage[]): Promise<string> {
  const apiKey = await getApiKey()
  if (!apiKey) {
    throw new Error(
      'No API key configured. Go to sidebar → AI Settings and paste your free Groq API key.\n' +
      'Get one at: https://console.groq.com'
    )
  }

  let lastError: Error | null = null

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    // Exponential backoff on retries (0ms, 1500ms, 3000ms)
    if (attempt > 0) {
      const delay = 1500 * attempt
      console.warn(`[UXE] AI retry ${attempt}/${MAX_RETRIES - 1}, waiting ${delay}ms...`)
      await new Promise((r) => setTimeout(r, delay))
    }

    try {
      const response = await fetch(`${API_BASE}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: MODEL,
          messages,
          max_tokens: MAX_TOKENS,
          temperature: 0.4,
        }),
      })

      // Auth error — don't retry, key is wrong
      if (response.status === 401) {
        throw new Error('Invalid API key. Check your Groq API key in sidebar → AI Settings.')
      }

      // Rate limit — retry after delay
      if (response.status === 429) {
        lastError = new Error('Rate limit reached. Retrying...')
        console.warn(`[UXE] Rate limited, attempt ${attempt + 1}/${MAX_RETRIES}`)
        await new Promise((r) => setTimeout(r, 3000))
        continue
      }

      // Retryable server errors
      if (response.status >= 500 && response.status < 600) {
        const errorText = await response.text().catch(() => '')
        lastError = new Error(
          `AI service temporarily unavailable (${response.status}). ${errorText || 'Server error.'}`
        )
        console.warn(`[UXE] AI attempt ${attempt + 1}/${MAX_RETRIES} → ${response.status}`)
        continue // retry
      }

      // Non-retryable client errors
      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error')
        throw new Error(`AI API error (${response.status}): ${errorText}`)
      }

      const data: ChatResponse = await response.json()

      if (data.error) {
        throw new Error(data.error.message)
      }

      const content = data.choices?.[0]?.message?.content
      if (!content) {
        throw new Error('AI returned an empty response.')
      }

      return content
    } catch (e) {
      lastError = e instanceof Error ? e : new Error(String(e))

      // Don't retry auth/config errors
      if (lastError.message.includes('API key') || lastError.message.includes('Invalid')) {
        throw lastError
      }

      // Only retry on network / server errors
      const msg = lastError.message.toLowerCase()
      const isRetryable =
        msg.includes('temporarily') ||
        msg.includes('rate limit') ||
        msg.includes('failed to fetch') ||
        msg.includes('networkerror') ||
        msg.includes('network') ||
        msg.includes('timeout') ||
        msg.includes('aborted')

      if (!isRetryable) {
        throw lastError
      }

      console.warn(`[UXE] AI attempt ${attempt + 1}/${MAX_RETRIES} error:`, lastError.message)
    }
  }

  // All retries exhausted
  throw new Error(
    lastError?.message || 'AI service temporarily unavailable. Please try again later.'
  )
}

/**
 * Summarize page content as bullet points
 */
export async function summarizeContent(content: string): Promise<string> {
  const trimmed = content.slice(0, 6000)

  return callAI([
    {
      role: 'system',
      content:
        'You are a helpful assistant. Summarize content as clear, concise bullet points. ' +
        'Use "•" for bullet points. Keep each point to 1-2 sentences max. ' +
        'Focus on the most important information. Max 8 bullet points.',
    },
    {
      role: 'user',
      content: `Summarize the following page content:\n\n${trimmed}`,
    },
  ])
}

/**
 * Explain selected text
 */
export async function explainText(text: string): Promise<string> {
  const trimmed = text.slice(0, 3000)

  return callAI([
    {
      role: 'system',
      content:
        'You are a knowledgeable tutor. Explain the given text clearly and concisely. ' +
        'Use simple language. If it contains technical terms, define them. ' +
        'Structure your explanation with a brief overview followed by key details.',
    },
    {
      role: 'user',
      content: `Explain this:\n\n${trimmed}`,
    },
  ])
}
