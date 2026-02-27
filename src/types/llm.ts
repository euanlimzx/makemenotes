export interface LLMResponse {
  text: string;
}

export interface LLMProvider {
  name: string;
  generateText(prompt: string, systemPrompt?: string): Promise<LLMResponse>;
  generateJSON<T>(prompt: string, systemPrompt?: string): Promise<T>;
}

export interface PromptTemplate {
  system: string;
  user: string;
}

export type PromptBuilder = (vars: Record<string, string>) => PromptTemplate;
