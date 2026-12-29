import {
  StructuredAdvisoryOutputSchema,
  type AdvisoryRequestInput,
  type MarketSnapshot,
  type SoilNdviSnapshot,
  type StructuredAdvisoryOutput,
  type WeatherSnapshot,
} from "@/lib/domain/schemas";
import type { RetrievedDoc } from "@/lib/rag/retriever";
import { synthesizeDeterministicAdvisory } from "./synthesizer";

export interface ProviderResult {
  advisory: StructuredAdvisoryOutput;
  provider: "openai" | "gemini" | "anthropic" | "deterministic";
  modelVersion: string;
  tokenUsage: { promptTokens: number; completionTokens: number; totalTokens: number };
}

export const PROMPT_VERSION = "v2.1.0";

function buildPrompt(params: {
  request: AdvisoryRequestInput;
  weather: WeatherSnapshot;
  soil: SoilNdviSnapshot;
  market: MarketSnapshot;
  retrievedDocs: RetrievedDoc[];
}): string {
  const { request, weather, soil, market, retrievedDocs } = params;
  const ragBlock = retrievedDocs
    .map(
      (d, i) =>
        `[${i + 1}] id=${d.docId} | ${d.sourceAgency} (${d.effectiveYear}) | ${d.title}\n${d.fullText}`
    )
    .join("\n\n");

  return `You are GreenPulse AI, a safety-first Indian agronomic decision-support assistant.
Respond ONLY with valid JSON matching the exact StructuredAdvisoryOutput schema (no markdown fences).
NEVER recommend banned/restricted chemicals (Endosulfan, DDT, Methyl Parathion, Phorate, Triazophos, Monocrotophos on vegetables).
Always prioritize cultural -> biological -> chemical (only above ETL, with active ingredient class, PHI days, and PPE).
If photo quality is blurry/missing, state uncertainty clearly.
Language preference: ${request.preferredLang}. Tone: ${request.advisoryTone}.

FARM CONTEXT:
- Location: ${request.village ? request.village + ", " : ""}${request.district}, ${request.state} (${request.lat}, ${request.lng})
- Area: ${request.areaAcres} acres | Soil: ${request.soilType} (est. pH ${soil.estimatedPh}) | Irrigation: ${request.irrigationType}
- Crop: ${request.cropName} | Stage: ${request.growthStage} | Season: ${request.season}
- Rotation/Intercrop: ${request.intercropHistory || "None specified"}
- Symptoms: ${request.symptoms.join(", ") || "None specified"}
- Farmer Notes: ${request.customNotes || "None"}
- Images attached: ${request.images.length}

WEATHER & NDVI & MARKET:
- 72h rain: ${weather.rainNext72hMm} mm | ET0 avg: ${weather.et0AvgMmDay} mm/day | Temp: ${weather.currentTempC}°C | RH: ${weather.humidityPct}%
- NDVI: ${soil.ndviIndex} (${soil.ndviTrend}) | N:${soil.nitrogenStatus} P:${soil.phosphorusStatus} K:${soil.potassiumStatus} Zn:${soil.zincStatus}
- Mandi (${market.mandiName}): ₹${market.modalPriceInrPerQuintal}/qtl

RETRIEVED EXTENSION GUIDELINES (cite docId in citations[]):
${ragBlock}`;
}

async function tryOpenAI(prompt: string): Promise<ProviderResult | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Return strictly valid JSON adhering to the GreenPulse StructuredAdvisoryOutput contract." },
        { role: "user", content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(18_000),
  });
  if (!res.ok) return null;
  const json = await res.json();
  const content = json?.choices?.[0]?.message?.content;
  if (!content) return null;
  const parsed = StructuredAdvisoryOutputSchema.safeParse(JSON.parse(content));
  if (!parsed.success) return null;
  return {
    advisory: parsed.data,
    provider: "openai",
    modelVersion: model,
    tokenUsage: {
      promptTokens: json?.usage?.prompt_tokens ?? 0,
      completionTokens: json?.usage?.completion_tokens ?? 0,
      totalTokens: json?.usage?.total_tokens ?? 0,
    },
  };
}

async function tryGemini(prompt: string): Promise<ProviderResult | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json",
      },
    }),
    signal: AbortSignal.timeout(18_000),
  });
  if (!res.ok) return null;
  const json = await res.json();
  const content = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!content) return null;
  const parsed = StructuredAdvisoryOutputSchema.safeParse(JSON.parse(content));
  if (!parsed.success) return null;
  const usage = json?.usageMetadata;
  return {
    advisory: parsed.data,
    provider: "gemini",
    modelVersion: model,
    tokenUsage: {
      promptTokens: usage?.promptTokenCount ?? 0,
      completionTokens: usage?.candidatesTokenCount ?? 0,
      totalTokens: usage?.totalTokenCount ?? 0,
    },
  };
}

export async function generateAdvisoryWithProvider(params: {
  request: AdvisoryRequestInput;
  weather: WeatherSnapshot;
  soil: SoilNdviSnapshot;
  market: MarketSnapshot;
  retrievedDocs: RetrievedDoc[];
}): Promise<ProviderResult> {
  const pref = (process.env.AI_PROVIDER || "auto").toLowerCase();
  const prompt = buildPrompt(params);

  try {
    if (pref === "openai" || (pref === "auto" && process.env.OPENAI_API_KEY)) {
      const result = await tryOpenAI(prompt);
      if (result) return result;
    }
    if (pref === "gemini" || (pref === "auto" && process.env.GEMINI_API_KEY)) {
      const result = await tryGemini(prompt);
      if (result) return result;
    }
  } catch {
    // Graceful fallback to deterministic RAG+Rule synthesizer
  }

  const advisory = synthesizeDeterministicAdvisory(params);
  return {
    advisory,
    provider: "deterministic",
    modelVersion: "krishi-rag-rule-2.1",
    tokenUsage: {
      promptTokens: Math.round(prompt.length / 4),
      completionTokens: Math.round(JSON.stringify(advisory).length / 4),
      totalTokens: Math.round((prompt.length + JSON.stringify(advisory).length) / 4),
    },
  };
}

export function getProviderReadiness(): {
  activeMode: string;
  configuredKeys: { openai: boolean; gemini: boolean; anthropic: boolean };
} {
  const openai = Boolean(process.env.OPENAI_API_KEY);
  const gemini = Boolean(process.env.GEMINI_API_KEY);
  const anthropic = Boolean(process.env.ANTHROPIC_API_KEY);
  const pref = (process.env.AI_PROVIDER || "auto").toLowerCase();
  let activeMode = "deterministic-rag-fallback";
  if (pref === "openai" && openai) activeMode = "openai";
  else if (pref === "gemini" && gemini) activeMode = "gemini";
  else if (pref === "anthropic" && anthropic) activeMode = "anthropic";
  else if (pref === "auto") {
    if (openai) activeMode = "openai";
    else if (gemini) activeMode = "gemini";
    else if (anthropic) activeMode = "anthropic";
  }
  return { activeMode, configuredKeys: { openai, gemini, anthropic } };
}
