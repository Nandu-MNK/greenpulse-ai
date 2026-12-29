import { beforeEach, describe, expect, it } from "vitest";
import { retrieveAgronomyDocs } from "@/lib/rag/retriever";
import { runAdvisoryPipeline } from "@/lib/ai/pipeline";
import { AdvisoryRequestSchema, StructuredAdvisoryOutputSchema } from "@/lib/domain/schemas";
import {
  addFeedback,
  createAdvisoryRecord,
  createPlot,
  findSessionByIdempotencyKey,
  getSessionDetail,
  listPlots,
  resetLocalStoreForTests,
} from "@/lib/db/repository";
import { validateImageUpload } from "@/lib/security";

describe("RAG Retriever Relevance", () => {
  it("retrieves ANGRAU North Coastal paddy doc at rank 1 for Sontyam chlorosis", () => {
    const docs = retrieveAgronomyDocs({
      crop: "paddy",
      region: "Andhra Pradesh",
      season: "Kharif",
      soilType: "red_loamy",
      symptoms: ["chlorosis"],
      notes: "Visakhapatnam Sontyam paddy yellowing",
      topK: 4,
    });
    expect(docs.length).toBe(4);
    expect(docs[0].docId).toBe("doc-ap-paddy-zn-n");
    expect(docs[0].similarityScore).toBeGreaterThan(0.5);
  });

  it("retrieves Guntur chilli thrips guide for leaf curl", () => {
    const docs = retrieveAgronomyDocs({
      crop: "chilli",
      region: "Andhra Pradesh",
      symptoms: ["leaf_curl", "pest_damage"],
      topK: 3,
    });
    expect(docs[0].docId).toBe("doc-ap-chilli-thrips-curl");
  });
});

describe("End-to-End Pipeline, Persistence, Idempotency & Feedback", () => {
  beforeEach(() => {
    resetLocalStoreForTests();
  });

  it("runs full pipeline and passes strict StructuredAdvisoryOutput schema", async () => {
    const req = AdvisoryRequestSchema.parse({
      state: "Andhra Pradesh",
      district: "Visakhapatnam",
      village: "Sontyam",
      lat: 17.8781,
      lng: 83.2712,
      areaAcres: 2.5,
      soilType: "red_loamy",
      irrigationType: "canal",
      season: "Kharif",
      cropName: "paddy",
      growthStage: "vegetative",
      symptoms: ["chlorosis", "stunted_growth"],
      idempotencyKey: "idem_test_001",
    });

    const result = await runAdvisoryPipeline(req);
    const schemaCheck = StructuredAdvisoryOutputSchema.safeParse(result.advisory);
    expect(schemaCheck.success).toBe(true);
    expect(result.advisory.citations.length).toBeGreaterThan(0);

    const saved = await createAdvisoryRecord({
      requestId: "req_test_001",
      input: req,
      weather: result.weather,
      soil: result.soil,
      market: result.market,
      advisory: result.advisory,
      telemetry: result.telemetry,
    });

    // Idempotency replay
    const replayed = await findSessionByIdempotencyKey("idem_test_001");
    expect(replayed?.session.id).toBe(saved.session.id);

    // Feedback persistence
    const fb = await addFeedback(saved.session.id, {
      outcomeStatus: "applied",
      rating: 5,
      notes: "Good recovery after ZnSO4 spray",
    });
    expect(fb).not.toBeNull();

    const loaded = await getSessionDetail(saved.session.id);
    expect(loaded?.feedbacks.length).toBe(1);
    expect(loaded?.feedbacks[0].outcomeStatus).toBe("applied");
  });

  it("creates and lists farm plots", async () => {
    const before = await listPlots();
    const created = await createPlot({
      label: "North Borewell Cotton Block",
      state: "Maharashtra",
      district: "Nagpur",
      village: "Kalmeshwar",
      lat: 21.23,
      lng: 78.9,
      areaAcres: 3.5,
      soilType: "black_cotton",
      irrigationType: "borewell",
    });
    const after = await listPlots();
    expect(after.length).toBe(before.length + 1);
    expect(after.some((p) => p.id === created.id)).toBe(true);
  });

  it("rejects disallowed upload MIME types and oversized files", () => {
    expect(
      validateImageUpload({ mimeType: "application/x-sh", sizeBytes: 1000, filename: "bad.sh" }).ok
    ).toBe(false);
    expect(
      validateImageUpload({ mimeType: "image/jpeg", sizeBytes: 15_000_000, filename: "huge.jpg" }).ok
    ).toBe(false);
    expect(
      validateImageUpload({ mimeType: "image/webp", sizeBytes: 250_000, filename: "leaf.webp" }).ok
    ).toBe(true);
  });
});
