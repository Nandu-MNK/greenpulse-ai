import { PrismaClient } from "@prisma/client";
import { getEmbeddedCorpus } from "../src/lib/rag/corpus";
import { SEED_FARMERS, SEED_PLOTS } from "../src/lib/db/seed-data";
import { runAdvisoryPipeline } from "../src/lib/ai/pipeline";
import { AdvisoryRequestSchema } from "../src/lib/domain/schemas";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding GreenPulse AI PostgreSQL database...");

  // 1. Seed Farmers
  for (const f of SEED_FARMERS) {
    await prisma.farmerProfile.upsert({
      where: { phoneOrEmail: f.phoneOrEmail },
      update: { name: f.name, preferredLang: f.preferredLang, unitSystem: f.unitSystem },
      create: f,
    });
  }

  // 2. Seed Farm Plots
  for (const p of SEED_PLOTS) {
    await prisma.farmPlot.upsert({
      where: { id: p.id },
      update: {},
      create: p,
    });
  }

  // 3. Seed RAG Agronomy Documents with embeddings
  const corpus = getEmbeddedCorpus();
  for (const doc of corpus) {
    await prisma.agronomyDocument.upsert({
      where: { id: doc.id },
      update: {
        title: doc.title,
        region: doc.region,
        crop: doc.crop,
        season: doc.season,
        sourceAgency: doc.sourceAgency,
        effectiveYear: doc.effectiveYear,
        chunkText: doc.chunkText,
        tagsJson: doc.tags,
        embeddingVector: doc.embeddingVector,
      },
      create: {
        id: doc.id,
        title: doc.title,
        region: doc.region,
        crop: doc.crop,
        season: doc.season,
        sourceAgency: doc.sourceAgency,
        effectiveYear: doc.effectiveYear,
        chunkText: doc.chunkText,
        tagsJson: doc.tags,
        embeddingVector: doc.embeddingVector,
      },
    });
  }

  // 4. Seed one sample Sontyam paddy advisory session if none exist
  const existingSessions = await prisma.advisorySession.count();
  if (existingSessions === 0) {
    const sampleInput = AdvisoryRequestSchema.parse({
      farmerName: "Lakshmi Narayana",
      phoneOrEmail: "lakshmi.sontyam@example.in",
      plotId: "plot-sontyam-1",
      plotLabel: "East Tank Block (Sontyam)",
      state: "Andhra Pradesh",
      district: "Visakhapatnam",
      village: "Sontyam",
      lat: 17.8781,
      lng: 83.2712,
      areaAcres: 2.5,
      soilType: "red_loamy",
      soilPh: 6.4,
      irrigationType: "canal",
      season: "Kharif",
      cropName: "paddy",
      growthStage: "vegetative",
      symptoms: ["chlorosis", "stunted_growth"],
      customNotes: "Pale yellowing in young leaves 25 DAT.",
    });
    const result = await runAdvisoryPipeline(sampleInput);
    const session = await prisma.advisorySession.create({
      data: {
        plotId: "plot-sontyam-1",
        cropName: sampleInput.cropName,
        growthStage: sampleInput.growthStage,
        season: sampleInput.season,
        symptomsJson: sampleInput.symptoms,
        imageUrlsJson: [],
        weatherSnapshotJson: result.weather as object,
        soilSnapshotJson: result.soil as object,
        marketSnapshotJson: result.market as object,
        requestConfigJson: sampleInput as object,
        status: "completed",
      },
    });
    await prisma.advisoryRecommendation.create({
      data: {
        sessionId: session.id,
        summary: result.advisory.summary,
        confidenceScore: result.advisory.confidenceScore,
        confidenceLevel: result.advisory.confidenceLevel,
        diagnosisJson: result.advisory.diagnosis as object,
        scheduleJson: result.advisory.schedule as object,
        irrigationPlanJson: result.advisory.irrigationPlan as object,
        nutrientPlanJson: result.advisory.nutrientPlan as object,
        ipmPlanJson: result.advisory.ipmPlan as object,
        economicsJson: result.advisory.economics as object,
        riskFlagsJson: result.advisory.riskFlags as object,
        citationsJson: result.advisory.citations as object,
        checklistJson: result.advisory.checklist as object,
        escalationJson: result.advisory.escalation as object,
        modelVersion: result.telemetry.modelVersion,
        promptVersion: result.telemetry.promptVersion,
        latencyMs: result.telemetry.latencyMs,
        tokenUsageJson: result.telemetry.tokenUsage as object,
        retrievalHitCount: result.telemetry.retrievalHitCount,
      },
    });
    await prisma.fieldFeedback.create({
      data: {
        sessionId: session.id,
        outcomeStatus: "applied",
        rating: 5,
        notes: "Applied zinc sulphate foliar spray as guided; new leaves turned green in 6 days.",
      },
    });
  }

  console.log(`Seed complete: ${SEED_FARMERS.length} farmers, ${SEED_PLOTS.length} plots, ${corpus.length} RAG docs.`);
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
