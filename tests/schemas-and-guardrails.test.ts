import { describe, expect, it } from "vitest";
import { AdvisoryRequestSchema, CreatePlotSchema, FeedbackRequestSchema } from "@/lib/domain/schemas";
import { applyAgronomicGuardrails } from "@/lib/ai/guardrails";
import { synthesizeDeterministicAdvisory } from "@/lib/ai/synthesizer";
import { retrieveAgronomyDocs } from "@/lib/rag/retriever";
import type { MarketSnapshot, SoilNdviSnapshot, WeatherSnapshot } from "@/lib/domain/schemas";

const BASE_WEATHER: WeatherSnapshot = {
  source: "climatology-fallback",
  freshnessTimestamp: new Date().toISOString(),
  locationLabel: "Sontyam, Visakhapatnam, Andhra Pradesh",
  currentTempC: 29.0,
  humidityPct: 80,
  rainNext72hMm: 4.5,
  et0AvgMmDay: 3.9,
  sprayWindowAdvice: "Favorable morning spray window.",
  daily: [],
};

const BASE_SOIL: SoilNdviSnapshot = {
  source: "regional-baseline-fallback",
  freshnessTimestamp: new Date().toISOString(),
  soilType: "red_loamy",
  estimatedPh: 6.4,
  organicCarbonPct: 0.42,
  nitrogenStatus: "Low",
  phosphorusStatus: "Low",
  potassiumStatus: "Medium",
  zincStatus: "Deficient",
  ndviIndex: 0.52,
  ndviTrend: "declining",
  ndviComment: "Below baseline",
};

const BASE_MARKET: MarketSnapshot = {
  source: "regional-mandi-fallback",
  freshnessTimestamp: new Date().toISOString(),
  commodity: "Paddy",
  mandiName: "Visakhapatnam APMC",
  modalPriceInrPerQuintal: 2380,
  minPriceInrPerQuintal: 2200,
  maxPriceInrPerQuintal: 2520,
  mspInrPerQuintal: 2300,
  trend7dPct: 1.8,
};

function makeReq(overrides: Record<string, unknown> = {}) {
  return AdvisoryRequestSchema.parse({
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
    symptoms: ["chlorosis"],
    ...overrides,
  });
}

describe("Zod Schema Validation", () => {
  it("accepts a valid Sontyam paddy request", () => {
    const req = makeReq();
    expect(req.cropName).toBe("paddy");
    expect(req.areaAcres).toBe(2.5);
  });

  it("rejects missing crop name", () => {
    const res = AdvisoryRequestSchema.safeParse({
      state: "Andhra Pradesh",
      district: "Visakhapatnam",
      lat: 17.8,
      lng: 83.2,
      areaAcres: 2,
      soilType: "red_loamy",
      irrigationType: "canal",
      season: "Kharif",
      cropName: "",
      growthStage: "vegetative",
    });
    expect(res.success).toBe(false);
  });

  it("rejects invalid acreage and soil pH", () => {
    const res = CreatePlotSchema.safeParse({
      label: "Bad Plot",
      state: "AP",
      district: "Guntur",
      lat: 16.3,
      lng: 80.4,
      areaAcres: 0,
      soilType: "black_cotton",
      soilPh: 12.5,
      irrigationType: "drip",
    });
    expect(res.success).toBe(false);
  });

  it("rejects feedback rating outside 1..5", () => {
    const res = FeedbackRequestSchema.safeParse({
      outcomeStatus: "applied",
      rating: 7,
    });
    expect(res.success).toBe(false);
  });
});

describe("Deterministic Agronomic Guardrails", () => {
  it("blocks banned chemicals (Endosulfan / Monocrotophos) from IPM output", () => {
    const req = makeReq({
      cropName: "chilli",
      customNotes: "Dealer suggested Monocrotophos or Endosulfan spray",
    });
    const docs = retrieveAgronomyDocs({
      crop: "chilli",
      region: "Andhra Pradesh",
      symptoms: ["leaf_curl"],
    });
    const adv = synthesizeDeterministicAdvisory({
      request: req,
      weather: BASE_WEATHER,
      soil: BASE_SOIL,
      market: BASE_MARKET,
      retrievedDocs: docs,
    });
    // Simulate hallucinated banned chemical inside LLM output
    adv.ipmPlan.steps.push({
      tier: "chemical",
      intervention: "Spray Endosulfan 35% EC",
      target: "Thrips",
      activeIngredientClass: "Organochlorine",
      dosageText: "2 mL/L",
      phiDays: 14,
      ppeRequired: [],
      timingWindow: "Morning",
      blockedByGuardrail: false,
    });

    const guarded = applyAgronomicGuardrails({
      advisory: adv,
      request: req,
      weather: BASE_WEATHER,
      soil: BASE_SOIL,
      retrievedDocs: docs,
    });

    const blockedStep = guarded.advisory.ipmPlan.steps.find((s) => s.blockedByGuardrail);
    expect(blockedStep).toBeDefined();
    expect(guarded.advisory.riskFlags.some((f) => f.code.includes("ENDOSULFAN"))).toBe(true);
    expect(guarded.advisory.riskFlags.some((f) => f.code.includes("MONOCROTOPHOS"))).toBe(true);
    expect(guarded.advisory.escalation.requiresExpertVerification).toBe(true);
  });

  it("caps extreme nitrogen/urea dosages exceeding agronomic ceiling", () => {
    const req = makeReq();
    const docs = retrieveAgronomyDocs({
      crop: "paddy",
      region: "Andhra Pradesh",
      symptoms: ["chlorosis"],
    });
    const adv = synthesizeDeterministicAdvisory({
      request: req,
      weather: BASE_WEATHER,
      soil: BASE_SOIL,
      market: BASE_MARKET,
      retrievedDocs: docs,
    });
    adv.nutrientPlan.items[0].doseKgPerAcre = 420; // Extreme overdose

    const guarded = applyAgronomicGuardrails({
      advisory: adv,
      request: req,
      weather: BASE_WEATHER,
      soil: BASE_SOIL,
      retrievedDocs: docs,
    });

    expect(guarded.advisory.nutrientPlan.items[0].doseKgPerAcre).toBeLessThanOrEqual(65);
    expect(guarded.advisory.riskFlags.some((f) => f.code === "EXTREME_DOSAGE_CAPPED")).toBe(true);
  });

  it("flags PHI conflict at maturity_harvest stage", () => {
    const req = makeReq({
      cropName: "chilli",
      growthStage: "maturity_harvest",
      symptoms: ["leaf_spot"],
    });
    const docs = retrieveAgronomyDocs({
      crop: "chilli",
      region: "Andhra Pradesh",
      symptoms: ["leaf_spot"],
    });
    const adv = synthesizeDeterministicAdvisory({
      request: req,
      weather: BASE_WEATHER,
      soil: BASE_SOIL,
      market: BASE_MARKET,
      retrievedDocs: docs,
    });

    const guarded = applyAgronomicGuardrails({
      advisory: adv,
      request: req,
      weather: BASE_WEATHER,
      soil: BASE_SOIL,
      retrievedDocs: docs,
    });

    expect(guarded.advisory.riskFlags.some((f) => f.code === "PHI_HARVEST_CONFLICT")).toBe(true);
    expect(guarded.advisory.escalation.requiresExpertVerification).toBe(true);
  });

  it("downgrades confidence and notes uncertainty on blurry crop image", () => {
    const req = makeReq({
      images: [
        {
          id: "img_blur",
          url: "/uploads/blur.jpg",
          filename: "blurry.jpg",
          mimeType: "image/jpeg",
          originalBytes: 240000,
          compressedBytes: 62000,
          width: 640,
          height: 480,
          blurScore: 0.14,
        },
      ],
    });
    const docs = retrieveAgronomyDocs({
      crop: "paddy",
      region: "Andhra Pradesh",
      symptoms: ["chlorosis"],
    });
    const adv = synthesizeDeterministicAdvisory({
      request: req,
      weather: BASE_WEATHER,
      soil: BASE_SOIL,
      market: BASE_MARKET,
      retrievedDocs: docs,
    });

    const guarded = applyAgronomicGuardrails({
      advisory: adv,
      request: req,
      weather: BASE_WEATHER,
      soil: BASE_SOIL,
      retrievedDocs: docs,
    });

    expect(guarded.advisory.confidenceScore).toBeLessThanOrEqual(0.52);
    expect(guarded.advisory.confidenceLevel).toBe("low");
    expect(guarded.advisory.riskFlags.some((f) => f.code === "LOW_IMAGE_QUALITY_UNCERTAINTY")).toBe(true);
  });

  it("emits alkaline soil pH compatibility warning for vertisol pH 8.2", () => {
    const req = makeReq({ soilType: "black_cotton", soilPh: 8.2 });
    const docs = retrieveAgronomyDocs({ crop: "paddy", region: "Andhra Pradesh", symptoms: ["chlorosis"] });
    const adv = synthesizeDeterministicAdvisory({
      request: req,
      weather: BASE_WEATHER,
      soil: { ...BASE_SOIL, estimatedPh: 8.2 },
      market: BASE_MARKET,
      retrievedDocs: docs,
    });

    const guarded = applyAgronomicGuardrails({
      advisory: adv,
      request: req,
      weather: BASE_WEATHER,
      soil: { ...BASE_SOIL, estimatedPh: 8.2 },
      retrievedDocs: docs,
    });

    expect(guarded.advisory.riskFlags.some((f) => f.code === "SOIL_PH_ALKALINE")).toBe(true);
  });
});
