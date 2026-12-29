import type { SoilNdviSnapshot } from "@/lib/domain/schemas";
import type { CropStage, SoilType, SymptomKey } from "@/lib/domain/types";
import { cacheGet, cacheSet } from "@/lib/cache";

const SOIL_BASELINES: Record<
  SoilType,
  {
    ph: number;
    oc: number;
    n: "Low" | "Medium" | "High";
    p: "Low" | "Medium" | "High";
    k: "Low" | "Medium" | "High";
    zn: "Deficient" | "Borderline" | "Sufficient";
  }
> = {
  alluvial: { ph: 7.2, oc: 0.56, n: "Medium", p: "Medium", k: "High", zn: "Borderline" },
  black_cotton: { ph: 8.1, oc: 0.48, n: "Low", p: "Medium", k: "High", zn: "Deficient" },
  red_loamy: { ph: 6.3, oc: 0.42, n: "Low", p: "Low", k: "Medium", zn: "Deficient" },
  laterite: { ph: 5.3, oc: 0.62, n: "Medium", p: "Low", k: "Low", zn: "Borderline" },
  sandy: { ph: 6.8, oc: 0.28, n: "Low", p: "Low", k: "Low", zn: "Deficient" },
};

const STAGE_NDVI_BASE: Record<CropStage, number> = {
  land_prep: 0.21,
  germination: 0.31,
  vegetative: 0.61,
  flowering: 0.74,
  fruiting_grain_fill: 0.68,
  maturity_harvest: 0.44,
};

export async function fetchSoilNdviSnapshot(params: {
  district: string;
  soilType: SoilType;
  soilPh?: number;
  growthStage: CropStage;
  symptoms: SymptomKey[];
}): Promise<SoilNdviSnapshot> {
  const cacheKey = `soil:${params.district.toLowerCase()}:${params.soilType}:${params.growthStage}:${params.symptoms.join(",")}`;
  const cached = await cacheGet<SoilNdviSnapshot>(cacheKey);
  if (cached) return cached;

  const base = SOIL_BASELINES[params.soilType];
  const stressPenalty = Math.min(0.24, params.symptoms.length * 0.055);
  const ndviIndex = Number(
    Math.max(0.18, Math.min(0.88, STAGE_NDVI_BASE[params.growthStage] - stressPenalty)).toFixed(2)
  );
  const ndviTrend: "improving" | "stable" | "declining" =
    params.symptoms.length >= 2
      ? "declining"
      : params.symptoms.length === 1
      ? "stable"
      : "improving";

  const ndviComment =
    ndviTrend === "declining"
      ? `Canopy vigor (NDVI ${ndviIndex}) trails stage baseline — consistent with active stress symptoms.`
      : ndviTrend === "stable"
      ? `Canopy vigor (NDVI ${ndviIndex}) is moderate; targeted nutrition/IPM should recover uniformity.`
      : `Healthy canopy reflectance (NDVI ${ndviIndex}) for the ${params.growthStage.replace("_", " ")} stage.`;

  const snapshot: SoilNdviSnapshot = {
    source: "regional-baseline-fallback",
    freshnessTimestamp: new Date().toISOString(),
    soilType: params.soilType,
    estimatedPh: params.soilPh ?? base.ph,
    organicCarbonPct: base.oc,
    nitrogenStatus: params.symptoms.includes("chlorosis") ? "Low" : base.n,
    phosphorusStatus: params.symptoms.includes("stunted_growth") ? "Low" : base.p,
    potassiumStatus: params.symptoms.includes("lodging") ? "Low" : base.k,
    zincStatus:
      params.symptoms.includes("chlorosis") || params.symptoms.includes("stunted_growth")
        ? "Deficient"
        : base.zn,
    ndviIndex,
    ndviTrend,
    ndviComment,
  };

  await cacheSet(cacheKey, snapshot, 1800);
  return snapshot;
}
