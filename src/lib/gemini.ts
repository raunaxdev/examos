import { GoogleGenAI } from "@google/genai";

export const GEMINI_MODEL = "gemini-2.5-flash";
export const GEMINI_MODEL_CHAIN = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"] as const;

export function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error("GEMINI_API_KEY is not configured");
  console.info("ExamOS Gemini client initialized", { model: GEMINI_MODEL, keyPrefix: apiKey.slice(0, 3) });
  return new GoogleGenAI({ apiKey });
}

export function stripJsonFences(text: string) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return (fenced?.[1] ?? trimmed).trim();
}

export function parseJsonResponse<T>(text: string, fallback: T): T {
  const cleaned = stripJsonFences(text);
  try {
    return JSON.parse(cleaned) as T;
  } catch (startError) {
    const objectStart = cleaned.indexOf("{");
    const arrayStart = cleaned.indexOf("[");
    const start = objectStart >= 0 && (arrayStart < 0 || objectStart < arrayStart) ? objectStart : arrayStart;
    if (start >= 0) {
      for (let end = cleaned.length; end > start; end -= 1) {
        if (cleaned[end - 1] !== "}" && cleaned[end - 1] !== "]") continue;
        try {
          return JSON.parse(cleaned.slice(start, end)) as T;
        } catch {
          continue;
        }
      }
    }
    console.error("ExamOS Gemini returned invalid JSON", { error: startError instanceof Error ? startError.message : "Parse failed", preview: cleaned.slice(0, 300) });
    return fallback;
  }
}

export async function generateJson<T>(prompt: string, fallback: T): Promise<T> {
  const result = await generateWithFallback([{ text: prompt }], undefined, fallback);
  return parseJsonResponse<T>(typeof result === "string" ? result : JSON.stringify(result), fallback);
}

export async function generateWithFallback<T>(
  contents: unknown,
  config?: Record<string, unknown>,
  deterministicFallback?: T,
): Promise<string | T> {
  const ai = createGeminiClient();
  let lastError: unknown;

  for (const model of GEMINI_MODEL_CHAIN) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: contents as never,
        config: config as never,
      });
      if (response.text) return response.text;
    } catch (error) {
      lastError = error;
      console.warn(`ExamOS Gemini model unavailable: ${model}`, error);
    }
  }

  console.error("ExamOS Gemini model chain exhausted", lastError);
  return deterministicFallback as T;
}
