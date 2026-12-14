import {
  GoogleGenAI,
  ThinkingLevel,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from '@google/genai';

let cachedClient: GoogleGenAI | null = null;
let primaryCooldownUntil = 0;

export function isGeminiConfigured(): boolean {
  const key = process.env['GEMINI_API_KEY'];
  return Boolean(key && key.trim().length > 0 && key !== 'MY_GEMINI_API_KEY');
}

export function getGeminiClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    throw new Error(
      'AI analysis is currently unavailable because GEMINI_API_KEY is not configured on the server.',
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey: process.env['GEMINI_API_KEY'],
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

export const PRIMARY_AGENT_MODEL = 'gemini-4-hydrogen';
export const FALLBACK_AGENT_MODEL = 'gemini-3.5-flash-lite';

function extractErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as {
      error?: { message?: string; code?: number; status?: string };
    };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // not raw JSON
  }
  return raw;
}

export function isQuotaExceededError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();
  return (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota exceeded') ||
    lower.includes('rate-limit')
  );
}

export function isTransientUnavailableError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();
  return (
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('econnreset') ||
    lower.includes('etimedout') ||
    lower.includes('fetch failed')
  );
}

export function isRecoverableModelError(error: unknown): boolean {
  return isQuotaExceededError(error) || isTransientUnavailableError(error);
}

export function formatGeminiError(error: unknown): string {
  const msg = extractErrorMessage(error);
  if (isQuotaExceededError(error)) {
    return 'Free-tier API quota exceeded (429). Please try again later or select a billing-enabled API key in Settings > Secrets.';
  }
  if (isTransientUnavailableError(error)) {
    return 'The AI model is temporarily experiencing high demand (503). Please retry in a few seconds.';
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    return 'AI request was rejected due to an invalid or unauthorized API key. Please check Settings > Secrets.';
  }
  return msg;
}

export async function withRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 4,
  baseDelayMs = 900,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error: unknown) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      // Never waste retries on auth errors, bad schemas, or daily quota exhaustion
      if (
        message.includes('API_KEY_INVALID') ||
        message.includes('PERMISSION_DENIED') ||
        message.includes('not configured') ||
        isQuotaExceededError(error) ||
        (message.includes('400') && !isTransientUnavailableError(error))
      ) {
        throw error;
      }
      if (attempt < maxAttempts) {
        const expDelay = baseDelayMs * Math.pow(2, attempt - 1);
        const jitter = Math.floor(Math.random() * 400);
        await new Promise((resolve) => setTimeout(resolve, expDelay + jitter));
      }
    }
  }
  throw lastError;
}

export async function generateContentResilient(
  params: Omit<GenerateContentParameters, 'model'> & { model?: string },
): Promise<GenerateContentResponse> {
  const ai = getGeminiClient();
  const requestedPrimary = params.model || PRIMARY_AGENT_MODEL;
  const skipPrimary =
    requestedPrimary === PRIMARY_AGENT_MODEL && Date.now() < primaryCooldownUntil;

  if (!skipPrimary) {
    const primaryConfig = {
      ...params.config,
      thinkingConfig:
        params.config?.thinkingConfig ??
        (requestedPrimary === PRIMARY_AGENT_MODEL
          ? { thinkingLevel: ThinkingLevel.LOW }
          : undefined),
    };

    try {
      return await withRetry(
        () =>
          ai.models.generateContent({
            ...params,
            model: requestedPrimary,
            config: primaryConfig,
          }),
        2,
        800,
      );
    } catch (primaryErr) {
      if (isRecoverableModelError(primaryErr) && requestedPrimary !== FALLBACK_AGENT_MODEL) {
        if (isQuotaExceededError(primaryErr)) {
          // Put primary model on 5-minute cooldown so subsequent agents go straight to fast fallback
          primaryCooldownUntil = Date.now() + 5 * 60 * 1000;
        }
        console.warn(
          `Primary model ${requestedPrimary} unavailable (${extractErrorMessage(primaryErr).slice(0, 120)}). Switching to ${FALLBACK_AGENT_MODEL}.`,
        );
      } else {
        throw new Error(formatGeminiError(primaryErr), { cause: primaryErr });
      }
    }
  }

  // Fallback model execution (no thinkingConfig needed for gemini-3.5-flash-lite)
  const fallbackConfig = { ...params.config };
  delete fallbackConfig.thinkingConfig;
  try {
    return await withRetry(
      () =>
        ai.models.generateContent({
          ...params,
          model: FALLBACK_AGENT_MODEL,
          config: fallbackConfig,
        }),
      4,
      900,
    );
  } catch (fallbackErr) {
    throw new Error(formatGeminiError(fallbackErr), { cause: fallbackErr });
  }
}

export function safeJsonParse<T>(rawText: string | undefined, contextLabel: string): T {
  if (!rawText || !rawText.trim()) {
    throw new Error(`${contextLabel} returned an empty response.`);
  }
  let cleaned = rawText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  try {
    return JSON.parse(cleaned) as T;
  } catch (error) {
    console.error(`JSON parse failed for ${contextLabel}:`, cleaned.slice(0, 400));
    throw new Error(`${contextLabel} produced invalid structured JSON.`, { cause: error });
  }
}
