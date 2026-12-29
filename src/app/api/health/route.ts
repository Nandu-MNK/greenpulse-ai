import { NextResponse } from "next/server";
import { getProviderReadiness } from "@/lib/ai/providers";
import { getCacheStatus } from "@/lib/cache";
import { getDbStatus, listAuditLogs, probeDatabase } from "@/lib/db/repository";
import { getEmbeddedCorpus } from "@/lib/rag/corpus";
import { BANNED_OR_RESTRICTED_ACTIVES } from "@/lib/ai/guardrails";
import { probeSupabaseConnection } from "@/lib/supabase/client";
import { makeRequestId } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const requestId = makeRequestId();
  const dbProbe = await probeDatabase();
  const supabase = await probeSupabaseConnection();
  const db = getDbStatus();
  const cache = getCacheStatus();
  const llm = getProviderReadiness();
  const corpus = getEmbeddedCorpus();
  const recentLogs = await listAuditLogs(8);

  return NextResponse.json(
    {
      status: dbProbe.ready ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      requestId,
      components: {
        database: {
          ready: dbProbe.ready || supabase.connected,
          mode: supabase.connected ? "supabase-connected" : dbProbe.mode,
          configuredPostgresUrl: db.configuredUrl,
          counts: db.counts,
        },
        supabase: {
          configured: supabase.configured,
          connected: supabase.connected,
          projectUrl: supabase.url,
          pgvectorReady: supabase.pgvectorReady,
          ragDocumentCount: supabase.documentCount,
          adminKeyConfigured: supabase.adminConfigured,
          ...(supabase.error ? { error: supabase.error } : {}),
        },
        ragVectorStore: {
          ready: corpus.length > 0 || supabase.pgvectorReady,
          source: supabase.connected ? "supabase-pgvector" : "local-memory",
          documentCount: supabase.connected ? supabase.documentCount : corpus.length,
          embeddingDim: corpus[0]?.embeddingVector.length ?? 0,
          guardrailRuleCount: BANNED_OR_RESTRICTED_ACTIVES.length + 7,
        },
        cache: {
          ready: true,
          ...cache,
        },
        llmProvider: {
          ready: true,
          ...llm,
        },
        externalAdapters: {
          liveEnabled: process.env.ENABLE_LIVE_EXTERNAL_APIS === "true",
          weather: process.env.ENABLE_LIVE_EXTERNAL_APIS === "true" ? "open-meteo-live" : "climatology-fallback",
          market: process.env.DATA_GOV_API_KEY ? "agmarknet-ready" : "regional-mandi-fallback",
          soilNdvi: "regional-baseline-fallback",
        },
      },
      recentAuditLogs: recentLogs.map((l) => ({
        id: l.id,
        sessionId: l.sessionId,
        provider: l.provider,
        modelVersion: l.modelVersion,
        promptVersion: l.promptVersion,
        latencyMs: l.latencyMs,
        retrievalHitCount: l.retrievalHitCount,
        guardrailCount: l.guardrailActions.length,
        createdAt: l.createdAt,
      })),
    },
    { headers: { "X-Request-Id": requestId } }
  );
}
