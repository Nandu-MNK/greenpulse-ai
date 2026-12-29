import { NextResponse, type NextRequest } from "next/server";
import { BANNED_OR_RESTRICTED_ACTIVES } from "@/lib/ai/guardrails";
import { getEmbeddedCorpus } from "@/lib/rag/corpus";
import { getSupabasePublicClient } from "@/lib/supabase/client";
import { makeRequestId } from "@/lib/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const requestId = makeRequestId();
  const cropFilter = req.nextUrl.searchParams.get("crop")?.toLowerCase();

  let source: "supabase" | "local-memory" = "local-memory";
  let documents: Array<{
    id: string;
    title: string;
    region: string;
    crop: string;
    season: string | null;
    sourceAgency: string;
    effectiveYear: number;
    chunkText: string;
    tags?: string[];
  }> = [];

  const sb = getSupabasePublicClient();
  if (sb) {
    try {
      const { data, error } = await sb
        .from("AgronomyDocument")
        .select("id, title, region, crop, season, sourceAgency, effectiveYear, chunkText, tagsJson")
        .order("effectiveYear", { ascending: false });

      if (!error && Array.isArray(data) && data.length > 0) {
        source = "supabase";
        documents = data
          .filter((d) => !cropFilter || String(d.crop).toLowerCase() === cropFilter || d.crop === "all")
          .map((d) => ({
            id: String(d.id),
            title: String(d.title),
            region: String(d.region),
            crop: String(d.crop),
            season: d.season ? String(d.season) : null,
            sourceAgency: String(d.sourceAgency),
            effectiveYear: Number(d.effectiveYear),
            chunkText: String(d.chunkText),
            tags: Array.isArray(d.tagsJson) ? (d.tagsJson as string[]) : [],
          }));
      }
    } catch {
      // fall through cleanly to embedded corpus
    }
  }

  if (documents.length === 0) {
    documents = getEmbeddedCorpus()
      .filter((d) => !cropFilter || d.crop.toLowerCase() === cropFilter || d.crop === "all")
      .map(({ embeddingVector: _v, ...rest }) => rest);
  }

  return NextResponse.json(
    {
      source,
      documents,
      count: documents.length,
      restrictedChemicals: BANNED_OR_RESTRICTED_ACTIVES.map((b) => ({
        label: b.label,
        reason: b.reason,
        vegetableOnly: Boolean(b.vegetableOnly),
      })),
      requestId,
    },
    { headers: { "X-Request-Id": requestId } }
  );
}
