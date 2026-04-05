import { ChatCompletionResponse, Model } from './types';

const BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'https://api.openai.com/v1';
const API_KEY = process.env.EXPO_PUBLIC_API_KEY || '';

const headers = {
  'Content-Type': 'application/json',
  Authorization: `Bearer ${API_KEY}`,
};

export async function fetchModels(): Promise<Model[]> {
  const res = await fetch(`${BASE_URL}/models`, { headers });
  if (!res.ok) throw new Error(`Failed to fetch models: ${res.status}`);
  const data = await res.json();
  return data.data ?? data;
}

export async function sendChatMessage(
  model: string,
  messages: { role: string; content: string }[],
  onChunk: (text: string) => void,
  signal?: AbortSignal
): Promise<string> {
  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify({
      model,
      messages,
      stream: false,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`API error ${res.status}: ${errText}`);
  }

  const data: ChatCompletionResponse = await res.json();
  const content = data.choices?.[0]?.message?.content ?? '';
  onChunk(content);
  return content;
}
