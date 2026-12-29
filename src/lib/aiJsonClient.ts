import { getAcademyAiCredentials } from "./academyDb";

function extractJson(text: string): any {
  const cleaned = text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  const slice = firstBrace >= 0 && lastBrace > firstBrace ? cleaned.slice(firstBrace, lastBrace + 1) : cleaned;
  return JSON.parse(slice);
}

export async function generateStructuredJson(systemPrompt: string, userPrompt: string): Promise<any> {
  const { provider, apiKey } = await getAcademyAiCredentials();
  if (!apiKey) {
    throw new Error("No AI API Key configured. Add your Gemini or OpenAI API key in Preferences -> Configuration -> AI Engine first.");
  }

  if (provider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.45,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || `OpenAI API error (${res.status})`);
    const raw = data?.choices?.[0]?.message?.content || "";
    return extractJson(raw);
  }

  const geminiModels = [
    "gemini-2.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-3.5-flash",
  ];
  let lastError: Error | null = null;
  for (let i = 0; i < geminiModels.length; i++) {
    const model = geminiModels[i];
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
          generationConfig: {
            temperature: 0.45,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(45000),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(`${model}: ${data?.error?.message || `Gemini API error (${res.status})`}`);
      }
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      return extractJson(raw);
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (i < geminiModels.length - 1) {
        await new Promise((r) => setTimeout(r, 800 * (i + 1)));
      }
    }
  }
  throw lastError || new Error("Gemini API failed across all fallback models.");
}
