import crypto from "crypto";
import fs from "fs";
import path from "path";
import type {
  AdvisoryRequestInput,
  CreatePlotInput,
  FeedbackRequestInput,
  MarketSnapshot,
  SoilNdviSnapshot,
  StructuredAdvisoryOutput,
  WeatherSnapshot,
} from "@/lib/domain/schemas";
import type { GuardrailRuleHit } from "@/lib/ai/guardrails";
import { SEED_FARMERS, SEED_PLOTS } from "./seed-data";

export interface StoredFarmer {
  id: string;
  name: string;
  phoneOrEmail: string;
  preferredLang: string;
  unitSystem: string;
  createdAt: string;
}

export interface StoredPlot {
  id: string;
  farmerId: string;
  label: string;
  state: string;
  district: string;
  village: string;
  lat: number;
  lng: number;
  areaAcres: number;
  soilType: string;
  soilPh: number | null;
  irrigationType: string;
  createdAt: string;
}

export interface StoredRecommendation {
  id: string;
  sessionId: string;
  advisory: StructuredAdvisoryOutput;
  modelVersion: string;
  promptVersion: string;
  latencyMs: number;
  tokenUsage: { promptTokens: number; completionTokens: number; totalTokens: number };
  retrievalHitCount: number;
  createdAt: string;
}

export interface StoredFeedback {
  id: string;
  sessionId: string;
  outcomeStatus: "applied" | "partial" | "skipped" | "issue";
  rating: number;
  notes: string;
  createdAt: string;
}

export interface StoredAuditLog {
  id: string;
  requestId: string;
  sessionId: string | null;
  eventType: string;
  provider: string;
  modelVersion: string;
  promptVersion: string;
  latencyMs: number;
  tokenUsage: { promptTokens: number; completionTokens: number; totalTokens: number };
  retrievalHitCount: number;
  guardrailActions: GuardrailRuleHit[];
  createdAt: string;
}

export interface StoredSession {
  id: string;
  plotId: string;
  cropName: string;
  intercropHistory: string;
  growthStage: string;
  season: string;
  symptoms: string[];
  images: AdvisoryRequestInput["images"];
  weatherSnapshot: WeatherSnapshot;
  soilSnapshot: SoilNdviSnapshot;
  marketSnapshot: MarketSnapshot;
  requestConfig: AdvisoryRequestInput;
  idempotencyKey: string | null;
  status: "processing" | "completed" | "failed";
  createdAt: string;
}

export interface SessionDetail {
  session: StoredSession;
  plot: StoredPlot | null;
  recommendation: StoredRecommendation | null;
  feedbacks: StoredFeedback[];
}

interface LocalStoreData {
  farmers: StoredFarmer[];
  plots: StoredPlot[];
  sessions: StoredSession[];
  recommendations: StoredRecommendation[];
  feedbacks: StoredFeedback[];
  auditLogs: StoredAuditLog[];
}

const DATA_DIR = path.join(process.cwd(), "data");
const STORE_PATH = path.join(DATA_DIR, "krishisathi-store.json");

let memStore: LocalStoreData | null = null;
let lastDbMode: "postgres" | "local-fallback" = "local-fallback";

function createId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

function defaultSeedStore(): LocalStoreData {
  const now = new Date().toISOString();
  return {
    farmers: SEED_FARMERS.map((f) => ({ ...f, createdAt: now })),
    plots: SEED_PLOTS.map((p) => ({
      ...p,
      village: p.village ?? "",
      soilPh: p.soilPh ?? null,
      createdAt: now,
    })),
    sessions: [],
    recommendations: [],
    feedbacks: [],
    auditLogs: [],
  };
}

function loadLocalStore(): LocalStoreData {
  if (memStore) return memStore;
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, "utf-8");
      memStore = JSON.parse(raw) as LocalStoreData;
      return memStore;
    }
  } catch {
    // start fresh
  }
  memStore = defaultSeedStore();
  saveLocalStore(memStore);
  return memStore;
}

function saveLocalStore(store: LocalStoreData): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), "utf-8");
  } catch {
    // keep in memory if filesystem is read-only
  }
}

export function getDbStatus(): {
  mode: "postgres" | "local-fallback";
  configuredUrl: boolean;
  ready: boolean;
  counts: { farmers: number; plots: number; sessions: number; feedbacks: number; auditLogs: number };
} {
  const store = loadLocalStore();
  return {
    mode: lastDbMode,
    configuredUrl: Boolean(process.env.DATABASE_URL),
    ready: true,
    counts: {
      farmers: store.farmers.length,
      plots: store.plots.length,
      sessions: store.sessions.length,
      feedbacks: store.feedbacks.length,
      auditLogs: store.auditLogs.length,
    },
  };
}

export async function probeDatabase(): Promise<{ mode: "postgres" | "local-fallback"; ready: boolean }> {
  // Always keep local-fallback ready if DATABASE_URL isn't running
  if (!process.env.DATABASE_URL) {
    lastDbMode = "local-fallback";
    return { mode: "local-fallback", ready: true };
  }
  try {
    const { PrismaClient } = await import("@prisma/client");
    const prisma = new PrismaClient();
    await prisma.$queryRaw`SELECT 1`;
    await prisma.$disconnect();
    lastDbMode = "postgres";
    return { mode: "postgres", ready: true };
  } catch {
    lastDbMode = "local-fallback";
    return { mode: "local-fallback", ready: true };
  }
}

export async function listPlots(): Promise<StoredPlot[]> {
  const store = loadLocalStore();
  return [...store.plots].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createPlot(input: CreatePlotInput): Promise<StoredPlot> {
  const store = loadLocalStore();
  const phoneOrEmail = input.phoneOrEmail || "farmer@krishisathi.local";
  let farmer =
    (input.farmerId && store.farmers.find((f) => f.id === input.farmerId)) ||
    store.farmers.find((f) => f.phoneOrEmail === phoneOrEmail);

  if (!farmer) {
    farmer = {
      id: createId("frm"),
      name: input.farmerName || "Demo Farmer",
      phoneOrEmail,
      preferredLang: "en",
      unitSystem: "local",
      createdAt: new Date().toISOString(),
    };
    store.farmers.push(farmer);
  }

  const plot: StoredPlot = {
    id: createId("plt"),
    farmerId: farmer.id,
    label: input.label,
    state: input.state,
    district: input.district,
    village: input.village || "",
    lat: input.lat,
    lng: input.lng,
    areaAcres: input.areaAcres,
    soilType: input.soilType,
    soilPh: input.soilPh ?? null,
    irrigationType: input.irrigationType,
    createdAt: new Date().toISOString(),
  };
  store.plots.unshift(plot);
  saveLocalStore(store);
  return plot;
}

export async function findSessionByIdempotencyKey(key: string): Promise<SessionDetail | null> {
  const store = loadLocalStore();
  const session = store.sessions.find((s) => s.idempotencyKey === key);
  if (!session) return null;
  return getSessionDetail(session.id);
}

export async function createAdvisoryRecord(params: {
  requestId: string;
  input: AdvisoryRequestInput;
  weather: WeatherSnapshot;
  soil: SoilNdviSnapshot;
  market: MarketSnapshot;
  advisory: StructuredAdvisoryOutput;
  telemetry: {
    provider: string;
    modelVersion: string;
    promptVersion: string;
    latencyMs: number;
    tokenUsage: { promptTokens: number; completionTokens: number; totalTokens: number };
    retrievalHitCount: number;
    guardrailInterventions: GuardrailRuleHit[];
  };
}): Promise<SessionDetail> {
  const store = loadLocalStore();
  const now = new Date().toISOString();

  // Upsert farmer
  let farmer = store.farmers.find((f) => f.phoneOrEmail === params.input.phoneOrEmail);
  if (!farmer) {
    farmer = {
      id: createId("frm"),
      name: params.input.farmerName,
      phoneOrEmail: params.input.phoneOrEmail,
      preferredLang: params.input.preferredLang,
      unitSystem: params.input.unitSystem,
      createdAt: now,
    };
    store.farmers.push(farmer);
  }

  // Resolve or create plot
  let plot = params.input.plotId
    ? store.plots.find((p) => p.id === params.input.plotId)
    : store.plots.find(
        (p) =>
          p.farmerId === farmer!.id &&
          p.label.toLowerCase() === params.input.plotLabel.toLowerCase()
      );

  if (!plot) {
    plot = {
      id: createId("plt"),
      farmerId: farmer.id,
      label: params.input.plotLabel,
      state: params.input.state,
      district: params.input.district,
      village: params.input.village || "",
      lat: params.input.lat,
      lng: params.input.lng,
      areaAcres: params.input.areaAcres,
      soilType: params.input.soilType,
      soilPh: params.input.soilPh ?? null,
      irrigationType: params.input.irrigationType,
      createdAt: now,
    };
    store.plots.unshift(plot);
  }

  // Avoid storing large base64 previews inside persistent JSON store
  const sanitizedImages = params.input.images.map(({ dataUrlPreview: _p, ...rest }) => rest);

  const session: StoredSession = {
    id: createId("adv"),
    plotId: plot.id,
    cropName: params.input.cropName,
    intercropHistory: params.input.intercropHistory || "",
    growthStage: params.input.growthStage,
    season: params.input.season,
    symptoms: params.input.symptoms,
    images: sanitizedImages,
    weatherSnapshot: params.weather,
    soilSnapshot: params.soil,
    marketSnapshot: params.market,
    requestConfig: { ...params.input, images: sanitizedImages },
    idempotencyKey: params.input.idempotencyKey ?? null,
    status: "completed",
    createdAt: now,
  };
  store.sessions.unshift(session);

  const recommendation: StoredRecommendation = {
    id: createId("rec"),
    sessionId: session.id,
    advisory: params.advisory,
    modelVersion: params.telemetry.modelVersion,
    promptVersion: params.telemetry.promptVersion,
    latencyMs: params.telemetry.latencyMs,
    tokenUsage: params.telemetry.tokenUsage,
    retrievalHitCount: params.telemetry.retrievalHitCount,
    createdAt: now,
  };
  store.recommendations.unshift(recommendation);

  const auditLog: StoredAuditLog = {
    id: createId("aud"),
    requestId: params.requestId,
    sessionId: session.id,
    eventType: "advisory.generated",
    provider: params.telemetry.provider,
    modelVersion: params.telemetry.modelVersion,
    promptVersion: params.telemetry.promptVersion,
    latencyMs: params.telemetry.latencyMs,
    tokenUsage: params.telemetry.tokenUsage,
    retrievalHitCount: params.telemetry.retrievalHitCount,
    guardrailActions: params.telemetry.guardrailInterventions,
    createdAt: now,
  };
  store.auditLogs.unshift(auditLog);

  // Keep bounded history
  if (store.sessions.length > 200) store.sessions = store.sessions.slice(0, 200);
  if (store.auditLogs.length > 500) store.auditLogs = store.auditLogs.slice(0, 500);

  saveLocalStore(store);

  return {
    session,
    plot,
    recommendation,
    feedbacks: [],
  };
}

export async function getSessionDetail(id: string): Promise<SessionDetail | null> {
  const store = loadLocalStore();
  const session = store.sessions.find((s) => s.id === id);
  if (!session) return null;
  const plot = store.plots.find((p) => p.id === session.plotId) ?? null;
  const recommendation = store.recommendations.find((r) => r.sessionId === id) ?? null;
  const feedbacks = store.feedbacks
    .filter((f) => f.sessionId === id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { session, plot, recommendation, feedbacks };
}

export async function listSessions(limit = 25): Promise<
  {
    id: string;
    cropName: string;
    season: string;
    growthStage: string;
    district: string;
    state: string;
    plotLabel: string;
    confidenceScore: number;
    confidenceLevel: string;
    primaryIssue: string;
    riskFlagCount: number;
    createdAt: string;
  }[]
> {
  const store = loadLocalStore();
  return store.sessions.slice(0, limit).map((s) => {
    const plot = store.plots.find((p) => p.id === s.plotId);
    const rec = store.recommendations.find((r) => r.sessionId === s.id);
    return {
      id: s.id,
      cropName: s.cropName,
      season: s.season,
      growthStage: s.growthStage,
      district: plot?.district ?? s.requestConfig.district,
      state: plot?.state ?? s.requestConfig.state,
      plotLabel: plot?.label ?? s.requestConfig.plotLabel,
      confidenceScore: rec?.advisory.confidenceScore ?? 0,
      confidenceLevel: rec?.advisory.confidenceLevel ?? "medium",
      primaryIssue: rec?.advisory.diagnosis.primaryIssue ?? "Pending",
      riskFlagCount: rec?.advisory.riskFlags.length ?? 0,
      createdAt: s.createdAt,
    };
  });
}

export async function addFeedback(
  sessionId: string,
  input: FeedbackRequestInput
): Promise<StoredFeedback | null> {
  const store = loadLocalStore();
  const session = store.sessions.find((s) => s.id === sessionId);
  if (!session) return null;

  const feedback: StoredFeedback = {
    id: createId("fbk"),
    sessionId,
    outcomeStatus: input.outcomeStatus,
    rating: input.rating,
    notes: input.notes ?? "",
    createdAt: new Date().toISOString(),
  };
  store.feedbacks.unshift(feedback);
  saveLocalStore(store);
  return feedback;
}

export async function listAuditLogs(limit = 40): Promise<StoredAuditLog[]> {
  const store = loadLocalStore();
  return store.auditLogs.slice(0, limit);
}

/**
 * Reset store hook for isolated integration tests.
 */
export function resetLocalStoreForTests(): void {
  memStore = defaultSeedStore();
}
