import { GoogleGenAI, type Schema } from '@google/genai';

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && key.trim() !== '' && key !== 'your_gemini_api_key_here');
}

export async function runGeminiStructured<T>(params: {
  systemInstruction: string;
  prompt: string;
  schema: Schema;
  image?: { mimeType: string; data: string } | null;
}): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const ai = new GoogleGenAI({ apiKey });
  const contents: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [
    { text: params.prompt },
  ];

  if (params.image) {
    contents.push({
      inlineData: {
        mimeType: params.image.mimeType,
        data: params.image.data,
      },
    });
  }

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents,
    config: {
      systemInstruction: params.systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: params.schema,
      temperature: 0.15,
    },
  });

  if (!response.text) {
    throw new Error('Empty response from Gemini');
  }

  return JSON.parse(response.text) as T;
}
