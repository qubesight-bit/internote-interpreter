import { type Domain } from "./predict";

export const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

export async function fetchRemoteSuggestion(opts: {
  apiKey: string; model: string; context: string; lang: "en" | "es"; domain: Domain; signal?: AbortSignal;
}): Promise<string> {
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    signal: opts.signal ?? null,
    headers: { Authorization: `Bearer ${opts.apiKey}`, "Content-Type": "application/json", "X-Title": "InterNote AI" },
    body: JSON.stringify({
      model: opts.model,
      max_tokens: 6,
      temperature: 0,
      messages: [
        { role: "system", content: `You are a typing autocomplete for an interpreter's ${opts.domain} notes in ${opts.lang === "es" ? "Spanish" : "English"}. The text ends with a partially typed word. Reply with ONLY the single complete word the user is most likely typing (it must start with those letters). No punctuation, no explanation. Never output numbers or negations. If unsure, reply with nothing.` },
        { role: "user", content: opts.context },
      ],
    }),
  });
  if (!res.ok) throw new Error(`Provider error ${res.status}`);
  const json = await res.json();
  const raw = String(json?.choices?.[0]?.message?.content ?? "").trim().split(/\s+/)[0] ?? "";
  return /\d/.test(raw) ? "" : raw;
}
