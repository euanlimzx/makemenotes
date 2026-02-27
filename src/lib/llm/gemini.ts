import { GoogleGenAI } from "@google/genai";
import type { LLMProvider, LLMResponse } from "@/types/llm";

let _ai: GoogleGenAI | null = null;
function getClient(): GoogleGenAI {
  if (!_ai) {
    _ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  }
  return _ai;
}

export const geminiProvider: LLMProvider = {
  name: "gemini",

  async generateText(prompt: string, systemPrompt?: string): Promise<LLMResponse> {
    const response = await getClient().models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        systemInstruction: systemPrompt,
      },
    });
    return { text: response.text ?? "" };
  },

  async generateJSON<T>(prompt: string, systemPrompt?: string): Promise<T> {
    const response = await getClient().models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
      },
    });
    return JSON.parse(response.text ?? "{}") as T;
  },
};
