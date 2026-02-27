import { geminiProvider } from "./gemini";
import { openaiProvider } from "./openai";
import type { LLMProvider } from "@/types/llm";
import { PROMPTS } from "./prompts";

const providers: LLMProvider[] = [geminiProvider, openaiProvider];

const RETRY_STATUS_CODES = [429, 500, 502, 503];
const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(error: unknown): boolean {
  if (error instanceof Error) {
    const msg = error.message;
    // Check for HTTP status codes in error messages
    for (const code of RETRY_STATUS_CODES) {
      if (msg.includes(String(code))) return true;
    }
    // Network errors
    if (
      msg.includes("ECONNRESET") ||
      msg.includes("ETIMEDOUT") ||
      msg.includes("timeout") ||
      msg.includes("fetch failed")
    ) {
      return true;
    }
  }
  // Check for status property on error objects
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as { status: number }).status;
    if (RETRY_STATUS_CODES.includes(status)) return true;
  }
  return false;
}

async function callWithBackoff<T>(
  provider: LLMProvider,
  fn: (p: LLMProvider) => Promise<T>
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await fn(provider);
    } catch (error) {
      lastError = error;
      if (!isRetryableError(error) || attempt === MAX_RETRIES) {
        throw error;
      }
      const delay = BASE_DELAY_MS * Math.pow(2, attempt) + Math.random() * 500;
      console.warn(
        `[LLM] ${provider.name} attempt ${attempt + 1} failed, retrying in ${Math.round(delay)}ms...`
      );
      await sleep(delay);
    }
  }
  throw lastError;
}

export async function generateWithFallback<T = unknown>(
  promptKey: string,
  variables: Record<string, string>
): Promise<T> {
  const promptBuilder = PROMPTS[promptKey];
  if (!promptBuilder) {
    throw new Error(`Unknown prompt key: "${promptKey}"`);
  }
  const { system, user } = promptBuilder(variables);

  for (let i = 0; i < providers.length; i++) {
    try {
      const result = await callWithBackoff(providers[i], (p) =>
        p.generateJSON<T>(user, system)
      );
      return result;
    } catch (error) {
      console.error(
        `[LLM] Provider ${providers[i].name} failed for "${promptKey}":`,
        error instanceof Error ? error.message : error
      );
      if (i === providers.length - 1) {
        throw new Error(
          `All LLM providers failed for prompt "${promptKey}": ${error instanceof Error ? error.message : String(error)}`
        );
      }
      // Fall through to next provider
    }
  }
  // Should never reach here, but TypeScript needs it
  throw new Error("No LLM providers available");
}

export async function generateTextWithFallback(
  promptKey: string,
  variables: Record<string, string>
): Promise<string> {
  const promptBuilder = PROMPTS[promptKey];
  if (!promptBuilder) {
    throw new Error(`Unknown prompt key: "${promptKey}"`);
  }
  const { system, user } = promptBuilder(variables);

  for (let i = 0; i < providers.length; i++) {
    try {
      const result = await callWithBackoff(providers[i], (p) =>
        p.generateText(user, system)
      );
      return result.text;
    } catch (error) {
      console.error(
        `[LLM] Provider ${providers[i].name} failed for "${promptKey}":`,
        error instanceof Error ? error.message : error
      );
      if (i === providers.length - 1) {
        throw new Error(
          `All LLM providers failed for prompt "${promptKey}": ${error instanceof Error ? error.message : String(error)}`
        );
      }
    }
  }
  throw new Error("No LLM providers available");
}
