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
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite",
    "gemini-1.5-flash",
  ];
  let lastError: Error | null = null;
  let sawHighDemand = false;

  for (let i = 0; i < geminiModels.length; i++) {
    const model = geminiModels[i];
    const maxAttempts = i < 3 ? 2 : 1; // retry top 3 models once on transient high-demand spikes

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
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
          const errMsg = data?.error?.message || `Gemini API error (${res.status})`;
          const isNotFound = res.status === 404 || /not found|not supported/i.test(errMsg);
          const isTransient =
            res.status === 429 ||
            res.status >= 500 ||
            /high demand|overloaded|unavailable|rate limit|quota/i.test(errMsg);
          if (isTransient) sawHighDemand = true;

          lastError = new Error(`${model}: ${errMsg}`);
          if (isNotFound) break; // jump immediately to next model
          if (isTransient && attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, 2200 + Math.floor(Math.random() * 1000)));
            continue;
          }
          break; // try next fallback model
        }
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        return extractJson(raw);
      } catch (err: any) {
        const msg = String(err?.message || err || "");
        const isTimeout = err?.name === "TimeoutError" || /timeout|aborted/i.test(msg);
        if (isTimeout || /high demand|overloaded|unavailable/i.test(msg)) sawHighDemand = true;
        lastError = isTimeout
          ? new Error("The AI request timed out. Please try again in a few seconds.")
          : err instanceof Error
            ? err
            : new Error(msg);
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 1200 + Math.floor(Math.random() * 600)));
        }
      }
    }
  }

  // Optional automatic cross-provider failover if OpenAI key is configured in environment
  const fallbackOpenAiKey = process.env.OPENAI_API_KEY || import.meta.env.OPENAI_API_KEY || "";
  if (fallbackOpenAiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${fallbackOpenAiKey}`,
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
        signal: AbortSignal.timeout(45000),
      });
      const data = await res.json();
      if (res.ok) {
        const raw = data?.choices?.[0]?.message?.content || "";
        return extractJson(raw);
      }
    } catch {
      // Fall through to friendly error below
    }
  }

  if (sawHighDemand) {
    throw new Error(
      "Google Gemini is experiencing a temporary high-demand spike across all fallback models. Please retry in 15 to 30 seconds (or add an OpenAI key in Preferences -> AI Engine as backup)."
    );
  }
  throw lastError || new Error("Gemini API failed across all fallback models.");
}
