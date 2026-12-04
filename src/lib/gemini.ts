interface GeminiCandidatePart {
  text?: string;
  thought?: boolean;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: GeminiCandidatePart[];
    };
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

export async function callGeminiText(params: {
  apiKey: string;
  model: string;
  prompt: string;
  jsonMode?: boolean;
}): Promise<string> {
  const modelId = params.model.replace(/^models\//, '').trim() || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    modelId,
  )}:generateContent?key=${encodeURIComponent(params.apiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: params.prompt }] }],
      generationConfig: params.jsonMode ? { responseMimeType: 'application/json' } : undefined,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as GeminiResponse;

  if (res.status === 429) {
    throw new Error(
      'Gemini API rate limit (429): Free tier allows ~5 requests/min. Wait 60 seconds and run once, or switch to a Flash-Lite model.',
    );
  }

  if (!res.ok) {
    throw new Error(data.error?.message || `Gemini API failed with HTTP ${res.status}`);
  }

  const cand = data.candidates?.[0];
  const parts = cand?.content?.parts || [];
  const text = parts
    .filter((p) => p.text && !p.thought)
    .map((p) => p.text)
    .join('');

  if (!text) {
    throw new Error('Gemini returned an empty response.');
  }

  return text;
}
