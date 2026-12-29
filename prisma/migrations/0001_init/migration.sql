-- KrishiSathi AI — Initial PostgreSQL Migration
-- Optional pgvector extension (gracefully skipped if not installed)
-- CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS "FarmerProfile" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "phoneOrEmail" TEXT NOT NULL,
  "preferredLang" TEXT NOT NULL DEFAULT 'en',
  "unitSystem" TEXT NOT NULL DEFAULT 'local',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FarmerProfile_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "FarmerProfile_phoneOrEmail_key" ON "FarmerProfile"("phoneOrEmail");
CREATE INDEX IF NOT EXISTS "FarmerProfile_phoneOrEmail_idx" ON "FarmerProfile"("phoneOrEmail");

CREATE TABLE IF NOT EXISTS "FarmPlot" (
  "id" TEXT NOT NULL,
  "farmerId" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "state" TEXT NOT NULL,
  "district" TEXT NOT NULL,
  "village" TEXT,
  "lat" DOUBLE PRECISION NOT NULL,
  "lng" DOUBLE PRECISION NOT NULL,
  "areaAcres" DOUBLE PRECISION NOT NULL,
  "soilType" TEXT NOT NULL,
  "soilPh" DOUBLE PRECISION,
  "irrigationType" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FarmPlot_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "FarmPlot_farmerId_fkey" FOREIGN KEY ("farmerId") REFERENCES "FarmerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "FarmPlot_farmerId_idx" ON "FarmPlot"("farmerId");
CREATE INDEX IF NOT EXISTS "FarmPlot_state_district_idx" ON "FarmPlot"("state", "district");

CREATE TABLE IF NOT EXISTS "AdvisorySession" (
  "id" TEXT NOT NULL,
  "plotId" TEXT NOT NULL,
  "cropName" TEXT NOT NULL,
  "intercropHistory" TEXT,
  "growthStage" TEXT NOT NULL,
  "season" TEXT NOT NULL,
  "symptomsJson" JSONB NOT NULL,
  "imageUrlsJson" JSONB NOT NULL,
  "weatherSnapshotJson" JSONB NOT NULL,
  "soilSnapshotJson" JSONB,
  "marketSnapshotJson" JSONB,
  "requestConfigJson" JSONB,
  "idempotencyKey" TEXT,
  "status" TEXT NOT NULL DEFAULT 'processing',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AdvisorySession_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AdvisorySession_plotId_fkey" FOREIGN KEY ("plotId") REFERENCES "FarmPlot"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "AdvisorySession_idempotencyKey_key" ON "AdvisorySession"("idempotencyKey");
CREATE INDEX IF NOT EXISTS "AdvisorySession_plotId_createdAt_idx" ON "AdvisorySession"("plotId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS "AdvisorySession_cropName_season_idx" ON "AdvisorySession"("cropName", "season");

CREATE TABLE IF NOT EXISTS "AdvisoryRecommendation" (
  "id" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "confidenceScore" DOUBLE PRECISION NOT NULL,
  "confidenceLevel" TEXT NOT NULL,
  "diagnosisJson" JSONB NOT NULL,
  "scheduleJson" JSONB NOT NULL,
  "irrigationPlanJson" JSONB NOT NULL,
  "nutrientPlanJson" JSONB NOT NULL,
  "ipmPlanJson" JSONB NOT NULL,
  "economicsJson" JSONB,
  "riskFlagsJson" JSONB NOT NULL,
  "citationsJson" JSONB NOT NULL,
  "checklistJson" JSONB NOT NULL,
  "escalationJson" JSONB,
  "modelVersion" TEXT NOT NULL,
  "promptVersion" TEXT NOT NULL DEFAULT 'v2.1.0',
  "latencyMs" INTEGER NOT NULL DEFAULT 0,
  "tokenUsageJson" JSONB,
  "retrievalHitCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AdvisoryRecommendation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AdvisoryRecommendation_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AdvisorySession"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "AdvisoryRecommendation_sessionId_key" ON "AdvisoryRecommendation"("sessionId");

CREATE TABLE IF NOT EXISTS "FieldFeedback" (
  "id" TEXT NOT NULL,
  "sessionId" TEXT NOT NULL,
  "outcomeStatus" TEXT NOT NULL,
  "rating" INTEGER NOT NULL,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FieldFeedback_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "FieldFeedback_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AdvisorySession"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "FieldFeedback_sessionId_createdAt_idx" ON "FieldFeedback"("sessionId", "createdAt" DESC);

CREATE TABLE IF NOT EXISTS "AgronomyDocument" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "region" TEXT NOT NULL,
  "crop" TEXT NOT NULL,
  "season" TEXT,
  "sourceAgency" TEXT NOT NULL,
  "effectiveYear" INTEGER NOT NULL,
  "chunkText" TEXT NOT NULL,
  "tagsJson" JSONB,
  "embeddingVector" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AgronomyDocument_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "AgronomyDocument_crop_region_idx" ON "AgronomyDocument"("crop", "region");
CREATE INDEX IF NOT EXISTS "AgronomyDocument_effectiveYear_idx" ON "AgronomyDocument"("effectiveYear");

CREATE TABLE IF NOT EXISTS "AuditLog" (
  "id" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "sessionId" TEXT,
  "eventType" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "modelVersion" TEXT NOT NULL,
  "promptVersion" TEXT NOT NULL,
  "latencyMs" INTEGER NOT NULL,
  "tokenUsageJson" JSONB,
  "retrievalHitCount" INTEGER NOT NULL DEFAULT 0,
  "guardrailActionsJson" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AuditLog_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AdvisorySession"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "AuditLog_sessionId_idx" ON "AuditLog"("sessionId");
CREATE INDEX IF NOT EXISTS "AuditLog_eventType_createdAt_idx" ON "AuditLog"("eventType", "createdAt" DESC);
