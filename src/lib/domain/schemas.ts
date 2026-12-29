import { z } from "zod";

export const SupportedLangSchema = z.enum(["en", "te", "hi", "ta", "mr"]);
export const UnitSystemSchema = z.enum(["local", "metric"]);
export const AdvisoryToneSchema = z.enum(["concise", "detailed"]);
export const SoilTypeSchema = z.enum([
  "alluvial",
  "black_cotton",
  "red_loamy",
  "laterite",
  "sandy",
]);
export const IrrigationTypeSchema = z.enum([
  "canal",
  "borewell",
  "drip",
  "rainfed",
]);
export const SeasonSchema = z.enum(["Kharif", "Rabi", "Zaid"]);
export const CropStageSchema = z.enum([
  "land_prep",
  "germination",
  "vegetative",
  "flowering",
  "fruiting_grain_fill",
  "maturity_harvest",
]);
export const SymptomSchema = z.enum([
  "chlorosis",
  "leaf_spot",
  "wilting",
  "lodging",
  "pest_damage",
  "leaf_curl",
  "root_rot",
  "stunted_growth",
  "fruit_drop",
  "powdery_mildew",
]);
export const OutcomeStatusSchema = z.enum([
  "applied",
  "partial",
  "skipped",
  "issue",
]);

export const UploadedImageMetaSchema = z.object({
  id: z.string().min(1).max(120),
  url: z.string().min(1).max(500),
  filename: z.string().min(1).max(200),
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  originalBytes: z.number().int().positive().max(25_000_000),
  compressedBytes: z.number().int().positive().max(10_000_000),
  width: z.number().int().min(32).max(12000),
  height: z.number().int().min(32).max(12000),
  blurScore: z.number().min(0).max(1).optional(), // 0 = very blurry, 1 = sharp
  notes: z.string().max(400).optional(),
  dataUrlPreview: z.string().max(650_000).optional(),
});

export const AdvisoryRequestSchema = z.object({
  farmerName: z.string().trim().min(1).max(120).default("Demo Farmer"),
  phoneOrEmail: z.string().trim().min(3).max(140).default("farmer@krishisathi.local"),
  plotId: z.string().trim().max(80).optional(),
  plotLabel: z.string().trim().min(1).max(120).default("Main Field"),
  state: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  village: z.string().trim().max(100).optional().default(""),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  areaAcres: z.number().gt(0.05, "Area must be greater than 0.05 acres").max(5000),
  soilType: SoilTypeSchema,
  soilPh: z.number().min(3.5).max(10.5).optional(),
  irrigationType: IrrigationTypeSchema,
  season: SeasonSchema,
  cropName: z.string().trim().min(2, "Primary crop is required").max(80),
  intercropHistory: z.string().trim().max(300).optional().default(""),
  growthStage: CropStageSchema,
  symptoms: z.array(SymptomSchema).max(10).default([]),
  customNotes: z.string().trim().max(1200).optional().default(""),
  images: z.array(UploadedImageMetaSchema).max(4).default([]),
  preferredLang: SupportedLangSchema.default("en"),
  advisoryTone: AdvisoryToneSchema.default("concise"),
  unitSystem: UnitSystemSchema.default("local"),
  offlineCache: z.boolean().default(true),
  idempotencyKey: z.string().trim().min(4).max(120).optional(),
});

export type AdvisoryRequestInput = z.infer<typeof AdvisoryRequestSchema>;
export type UploadedImageMeta = z.infer<typeof UploadedImageMetaSchema>;

export const CreatePlotSchema = z.object({
  farmerId: z.string().trim().max(80).optional(),
  farmerName: z.string().trim().min(1).max(120).optional(),
  phoneOrEmail: z.string().trim().min(3).max(140).optional(),
  label: z.string().trim().min(2, "Plot label is required").max(120),
  state: z.string().trim().min(2).max(80),
  district: z.string().trim().min(2).max(80),
  village: z.string().trim().max(100).optional().default(""),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  areaAcres: z.number().gt(0.05).max(5000),
  soilType: SoilTypeSchema,
  soilPh: z.number().min(3.5).max(10.5).optional(),
  irrigationType: IrrigationTypeSchema,
});

export type CreatePlotInput = z.infer<typeof CreatePlotSchema>;

export const FeedbackRequestSchema = z.object({
  outcomeStatus: OutcomeStatusSchema,
  rating: z.number().int().min(1).max(5),
  notes: z.string().trim().max(1000).optional().default(""),
});

export type FeedbackRequestInput = z.infer<typeof FeedbackRequestSchema>;

// ─────────────────────────────────────────────────────────────────────────────
// Structured AI Advisory Output Contract
// ─────────────────────────────────────────────────────────────────────────────

export const DifferentialItemSchema = z.object({
  condition: z.string(),
  category: z.enum(["nutrient", "fungal", "bacterial", "viral", "pest", "abiotic", "water_stress", "unknown"]),
  likelihood: z.enum(["primary", "possible", "low"]),
  rationale: z.string(),
  fieldCheck: z.string(),
});

export const ScheduleStepSchema = z.object({
  horizon: z.enum(["immediate_24_72h", "short_term_7_14d", "season_long"]),
  title: z.string(),
  action: z.string(),
  priority: z.enum(["critical", "high", "medium"]),
});

export const IrrigationPlanSchema = z.object({
  status: z.string(),
  nextIrrigationWindow: z.string(),
  recommendedDepthMm: z.number().min(0).max(120),
  frequencyDays: z.number().min(0).max(30),
  methodNotes: z.string(),
  rainAdjustment: z.string(),
  drainageWarning: z.string().nullable(),
});

export const NutrientItemSchema = z.object({
  nutrient: z.string(),
  sourceMineral: z.string(),
  doseKgPerAcre: z.number().min(0).max(250),
  timing: z.string(),
  organicAlternative: z.string(),
  splitGuidance: z.string(),
  guardrailNote: z.string().nullable().optional(),
});

export const IpmStepSchema = z.object({
  tier: z.enum(["cultural", "biological", "chemical"]),
  intervention: z.string(),
  target: z.string(),
  activeIngredientClass: z.string().nullable(),
  dosageText: z.string(),
  phiDays: z.number().int().min(0).max(90).nullable(),
  ppeRequired: z.array(z.string()),
  timingWindow: z.string(),
  blockedByGuardrail: z.boolean().default(false),
});

export const RiskFlagSchema = z.object({
  code: z.string(),
  severity: z.enum(["info", "warning", "critical"]),
  message: z.string(),
  ruleSource: z.string(),
  actionTaken: z.string(),
});

export const CitationSchema = z.object({
  docId: z.string(),
  title: z.string(),
  sourceAgency: z.string(),
  effectiveYear: z.number().int(),
  region: z.string(),
  crop: z.string(),
  similarityScore: z.number().min(0).max(1),
  snippet: z.string(),
});

export const ChecklistItemSchema = z.object({
  id: z.string(),
  horizon: z.enum(["immediate_24_72h", "short_term_7_14d", "season_long"]),
  label: z.string(),
  detail: z.string(),
  done: z.boolean().default(false),
});

export const EconomicsSchema = z.object({
  estimatedInputCostInrPerAcre: z.number().min(0),
  estimatedYieldProtectionPct: z.string(),
  modalMarketPriceInrPerQuintal: z.number().min(0),
  mspInrPerQuintal: z.number().min(0).nullable(),
  tradeoffNote: z.string(),
});

export const EscalationSchema = z.object({
  requiresExpertVerification: z.boolean(),
  triggerReason: z.string(),
  localContact: z.string(),
  sampleCollectionTip: z.string(),
});

export const StructuredAdvisoryOutputSchema = z.object({
  summary: z.string(),
  confidenceScore: z.number().min(0.1).max(0.99),
  confidenceLevel: z.enum(["high", "medium", "low"]),
  uncertaintyNote: z.string().nullable(),
  diagnosis: z.object({
    primaryIssue: z.string(),
    imageQualityAssessment: z.string(),
    differentials: z.array(DifferentialItemSchema).min(1).max(5),
  }),
  schedule: z.array(ScheduleStepSchema).min(3).max(12),
  irrigationPlan: IrrigationPlanSchema,
  nutrientPlan: z.object({
    soilPhNote: z.string(),
    organicFoundation: z.string(),
    items: z.array(NutrientItemSchema).min(1).max(8),
  }),
  ipmPlan: z.object({
    principle: z.string(),
    steps: z.array(IpmStepSchema).min(2).max(10),
  }),
  economics: EconomicsSchema,
  riskFlags: z.array(RiskFlagSchema),
  citations: z.array(CitationSchema),
  checklist: z.array(ChecklistItemSchema).min(3).max(14),
  escalation: EscalationSchema,
});

export type StructuredAdvisoryOutput = z.infer<typeof StructuredAdvisoryOutputSchema>;
export type RiskFlag = z.infer<typeof RiskFlagSchema>;
export type Citation = z.infer<typeof CitationSchema>;
export type IpmStep = z.infer<typeof IpmStepSchema>;
export type NutrientItem = z.infer<typeof NutrientItemSchema>;

// Weather, Soil & Market snapshot types
export interface DailyWeatherPoint {
  date: string;
  label: string;
  tempMinC: number;
  tempMaxC: number;
  rainMm: number;
  humidityPct: number;
  et0Mm: number;
  windKph: number;
}

export interface WeatherSnapshot {
  source: "open-meteo-live" | "climatology-fallback";
  freshnessTimestamp: string;
  locationLabel: string;
  currentTempC: number;
  humidityPct: number;
  rainNext72hMm: number;
  et0AvgMmDay: number;
  sprayWindowAdvice: string;
  daily: DailyWeatherPoint[];
}

export interface SoilNdviSnapshot {
  source: "soil-health-card-api" | "regional-baseline-fallback";
  freshnessTimestamp: string;
  soilType: string;
  estimatedPh: number;
  organicCarbonPct: number;
  nitrogenStatus: "Low" | "Medium" | "High";
  phosphorusStatus: "Low" | "Medium" | "High";
  potassiumStatus: "Low" | "Medium" | "High";
  zincStatus: "Deficient" | "Borderline" | "Sufficient";
  ndviIndex: number;
  ndviTrend: "improving" | "stable" | "declining";
  ndviComment: string;
}

export interface MarketSnapshot {
  source: "agmarknet-live" | "regional-mandi-fallback";
  freshnessTimestamp: string;
  commodity: string;
  mandiName: string;
  modalPriceInrPerQuintal: number;
  minPriceInrPerQuintal: number;
  maxPriceInrPerQuintal: number;
  mspInrPerQuintal: number | null;
  trend7dPct: number;
}

// Structured API error envelope
export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId: string;
  };
}
