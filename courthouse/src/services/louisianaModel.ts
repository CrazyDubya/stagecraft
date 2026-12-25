import { OLLAMA_URL } from '../config/modelEndpoint';
import { OllamaProvider } from './llm/LLMProvider';

const MODEL = import.meta.env.VITE_OLLAMA_MODEL || 'qwen2.5:3b';
const TIMEOUT_MS = 30000;

/** One model call for the Louisiana trial. There is deliberately no scripted fallback. */
export async function askModel(
  system: string,
  prompt: string,
  options: { temperature: number; maxTokens: number },
): Promise<string> {
  const provider = new OllamaProvider({ provider: 'ollama', model: MODEL, endpoint: OLLAMA_URL, ...options });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const response = await Promise.race([
      provider.generateResponse([{ role: 'system', content: system }, { role: 'user', content: prompt }]),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Model call timed out')), TIMEOUT_MS);
      }),
    ]);
    const text = response.content.trim();
    if (!text) throw new Error('Model returned no text');
    return text;
  } finally {
    clearTimeout(timer);
  }
}
