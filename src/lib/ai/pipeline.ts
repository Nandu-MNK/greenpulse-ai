import type {
  AdvisoryRequestInput,
  MarketSnapshot,
  SoilNdviSnapshot,
  StructuredAdvisoryOutput,
  WeatherSnapshot,
} from "@/lib/domain/schemas";
import { fetchMarketSnapshot } from "@/lib/adapters/market";
import { fetchSoilNdviSnapshot } from "@/lib/adapters/soil-ndvi";
import { fetchWeatherSnapshot } from "@/lib/adapters/weather";
import { retrieveAgronomyDocsHybrid } from "@/lib/rag/retriever";
import { applyAgronomicGuardrails, type GuardrailRuleHit } from "./guardrails";
import { generateAdvisoryWithProvider, PROMPT_VERSION } from "./providers";

export interface PipelineResult {
  advisory: StructuredAdvisoryOutput;
  weather: WeatherSnapshot;
  soil: SoilNdviSnapshot;
  market: MarketSnapshot;
  telemetry: {
    provider: string;
    modelVersion: string;
    promptVersion: string;
    latencyMs: number;
    tokenUsage: { promptTokens: number; completionTokens: number; totalTokens: number };
    retrievalHitCount: number;
    ragSource: "supabase-pgvector" | "local-memory";
    guardrailInterventions: GuardrailRuleHit[];
  };
}

export async function runAdvisoryPipeline(
  request: AdvisoryRequestInput
): Promise<PipelineResult> {
  const start = Date.now();
  const locationLabel = `${request.village ? request.village + ", " : ""}${request.district}, ${request.state}`;

  // Stage 1: Ingest & Normalize external context in parallel (with cached adapters)
  const [weather, soil, market] = await Promise.all([
    fetchWeatherSnapshot({
      lat: request.lat,
      lng: request.lng,
      locationLabel,
      season: request.season,
    }),
    fetchSoilNdviSnapshot({
      district: request.district,
      soilType: request.soilType,
      soilPh: request.soilPh,
      growthStage: request.growthStage,
      symptoms: request.symptoms,
    }),
    fetchMarketSnapshot({
      cropName: request.cropName,
      state: request.state,
      district: request.district,
    }),
  ]);

  // Stage 2: Retrieve top-K RAG extension documents (Supabase pgvector with local fallback)
  const { docs: retrievedDocs, source: ragSource } = await retrieveAgronomyDocsHybrid({
    crop: request.cropName,
    region: request.state,
    season: request.season,
    soilType: request.soilType,
    symptoms: request.symptoms,
    notes: request.customNotes,
    topK: 5,
  });

  // Stage 3: Synthesize structured advisory via multimodal provider or deterministic RAG engine
  const generated = await generateAdvisoryWithProvider({
    request,
    weather,
    soil,
    market,
    retrievedDocs,
  });

  // Stage 4: Verify & enforce deterministic agronomic safety guardrails POST-synthesis
  const { advisory, interventions } = applyAgronomicGuardrails({
    advisory: generated.advisory,
    request,
    weather,
    soil,
    retrievedDocs,
  });

  const latencyMs = Math.max(1, Date.now() - start);

  // Stage 5: Return advisory + observability telemetry
  return {
    advisory,
    weather,
    soil,
    market,
    telemetry: {
      provider: generated.provider,
      modelVersion: generated.modelVersion,
      promptVersion: PROMPT_VERSION,
      latencyMs,
      tokenUsage: generated.tokenUsage,
      retrievalHitCount: retrievedDocs.length,
      ragSource,
      guardrailInterventions: interventions,
    },
  };
}
