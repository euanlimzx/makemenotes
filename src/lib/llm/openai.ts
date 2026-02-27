import OpenAI from "openai";
import type { LLMProvider, LLMResponse } from "@/types/llm";

let _openai: OpenAI | null = null;
function getClient(): OpenAI {
  if (!_openai) {
    _openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });
  }
  return _openai;
}

export const openaiProvider: LLMProvider = {
  name: "openai",

  async generateText(prompt: string, systemPrompt?: string): Promise<LLMResponse> {
    const messages: OpenAI.ChatCompletionMessageParam[] = [];
    if (systemPrompt) messages.push({ role: "system", content: systemPrompt });
    messages.push({ role: "user", content: prompt });

    const response = await getClient().chat.completions.create({
      model: "gpt-4o",
      messages,
    });
    return { text: response.choices[0]?.message?.content ?? "" };
  },

  async generateJSON<T>(prompt: string, systemPrompt?: string): Promise<T> {
    const messages: OpenAI.ChatCompletionMessageParam[] = [];
    if (systemPrompt) messages.push({ role: "system", content: systemPrompt });
    messages.push({ role: "user", content: prompt });

    const response = await getClient().chat.completions.create({
      model: "gpt-4o",
      messages,
      response_format: { type: "json_object" },
    });
    return JSON.parse(response.choices[0]?.message?.content ?? "{}") as T;
  },
};
