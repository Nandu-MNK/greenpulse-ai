import type { Citation } from "@/lib/domain/schemas";
import { getSupabasePublicClient } from "@/lib/supabase/client";
import { getEmbeddedCorpus, type EmbeddedAgronomyDoc } from "./corpus";
import { cosineSimilarity, embedText } from "./embeddings";

export interface RetrievalQuery {
  crop: string;
  region: string;
  season?: string;
  soilType?: string;
  symptoms: string[];
  notes?: string;
  topK?: number;
}

export interface RetrievedDoc extends Citation {
  fullText: string;
  tags: string[];
}

export function retrieveAgronomyDocs(
  query: RetrievalQuery,
  externalCorpus?: EmbeddedAgronomyDoc[]
): RetrievedDoc[] {
  const docs = externalCorpus && externalCorpus.length > 0 ? externalCorpus : getEmbeddedCorpus();
  const topK = query.topK ?? 5;

  const queryText = [
    query.crop,
    query.region,
    query.season ?? "",
    query.soilType ?? "",
    query.symptoms.join(" "),
    query.notes ?? "",
  ]
    .filter(Boolean)
    .join(" ");

  const queryVec = embedText(queryText);
  const cropLower = query.crop.toLowerCase();
  const regionLower = query.region.toLowerCase();

  const scored = docs.map((doc) => {
    const baseSim = cosineSimilarity(queryVec, doc.embeddingVector);
    let boost = 0;

    // Crop affinity boost
    if (doc.crop.toLowerCase() === cropLower) boost += 0.34;
    else if (doc.crop.toLowerCase() === "all") boost += 0.14;

    // Regional relevance boost
    if (regionLower.includes(doc.region.toLowerCase()) || doc.region.toLowerCase().includes(regionLower)) {
      boost += 0.16;
    } else if (doc.region === "All India") {
      boost += 0.08;
    }

    // Season boost
    if (query.season && doc.season && doc.season.toLowerCase() === query.season.toLowerCase()) {
      boost += 0.05;
    }

    // Exact symptom/tag overlap boost
    const docTags = doc.tags ?? [];
    for (const sym of query.symptoms) {
      if (docTags.includes(sym.toLowerCase())) boost += 0.08;
    }
    if (query.soilType && docTags.includes(query.soilType.toLowerCase())) {
      boost += 0.06;
    }

    const finalScore = Math.max(0.05, Math.min(0.99, Number((baseSim * 0.6 + boost).toFixed(3))));
    return { doc, score: finalScore };
  });

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, topK).map(({ doc, score }) => ({
    docId: doc.id,
    title: doc.title,
    sourceAgency: doc.sourceAgency,
    effectiveYear: doc.effectiveYear,
    region: doc.region,
    crop: doc.crop,
    similarityScore: score,
    snippet: doc.chunkText.slice(0, 260) + (doc.chunkText.length > 260 ? "…" : ""),
    fullText: doc.chunkText,
    tags: doc.tags,
  }));
}

/**
 * Live Supabase pgvector retrieval via `public.match_agronomy_docs` RPC,
 * with transparent fallback to the embedded in-memory cosine index.
 */
export async function retrieveAgronomyDocsHybrid(
  query: RetrievalQuery
): Promise<{ docs: RetrievedDoc[]; source: "supabase-pgvector" | "local-memory" }> {
  const client = getSupabasePublicClient();
  if (!client) {
    return { docs: retrieveAgronomyDocs(query), source: "local-memory" };
  }

  try {
    const queryText = [
      query.crop,
      query.region,
      query.season ?? "",
      query.soilType ?? "",
      query.symptoms.join(" "),
      query.notes ?? "",
    ]
      .filter(Boolean)
      .join(" ");

    const queryVec = embedText(queryText);
    const { data, error } = await client.rpc("match_agronomy_docs", {
      query_embedding: JSON.stringify(queryVec),
      match_count: query.topK ?? 5,
      filter_crop: query.crop || null,
    });

    if (error || !Array.isArray(data) || data.length === 0) {
      return { docs: retrieveAgronomyDocs(query), source: "local-memory" };
    }

    const regionLower = query.region.toLowerCase();
    const mapped: RetrievedDoc[] = data.map((row: Record<string, unknown>) => {
      const baseSim = Number(row.similarity ?? 0.5);
      const crop = String(row.crop ?? "all");
      const region = String(row.region ?? "All India");
      const tags = Array.isArray(row.tags_json) ? (row.tags_json as string[]) : [];
      let boost = 0;
      if (crop.toLowerCase() === query.crop.toLowerCase()) boost += 0.28;
      if (regionLower.includes(region.toLowerCase()) || region.toLowerCase().includes(regionLower)) {
        boost += 0.14;
      }
      for (const sym of query.symptoms) {
        if (tags.includes(sym.toLowerCase())) boost += 0.06;
      }
      const chunkText = String(row.chunk_text ?? "");
      return {
        docId: String(row.id),
        title: String(row.title),
        sourceAgency: String(row.source_agency),
        effectiveYear: Number(row.effective_year ?? 2025),
        region,
        crop,
        similarityScore: Math.max(0.05, Math.min(0.99, Number((baseSim * 0.65 + boost).toFixed(3)))),
        snippet: chunkText.slice(0, 260) + (chunkText.length > 260 ? "…" : ""),
        fullText: chunkText,
        tags,
      };
    });

    mapped.sort((a, b) => b.similarityScore - a.similarityScore);
    return { docs: mapped, source: "supabase-pgvector" };
  } catch {
    return { docs: retrieveAgronomyDocs(query), source: "local-memory" };
  }
}
