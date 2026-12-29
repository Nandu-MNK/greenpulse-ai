import type { UnitSystem } from "./types";

const ACRES_PER_HECTARE = 2.47105;
const KG_PER_ACRE_TO_KG_PER_HA = 2.47105;

export function formatArea(areaAcres: number, unitSystem: UnitSystem): string {
  if (unitSystem === "metric") {
    const ha = areaAcres / ACRES_PER_HECTARE;
    return `${ha.toFixed(2)} ha`;
  }
  return `${areaAcres.toFixed(2)} ac`;
}

export function formatDose(doseKgPerAcre: number, unitSystem: UnitSystem): string {
  if (doseKgPerAcre === 0) return "0 kg";
  if (unitSystem === "metric") {
    const perHa = doseKgPerAcre * KG_PER_ACRE_TO_KG_PER_HA;
    return `${perHa.toFixed(1)} kg/ha`;
  }
  return `${doseKgPerAcre.toFixed(1)} kg/ac`;
}

export function formatTotalDose(
  doseKgPerAcre: number,
  areaAcres: number,
  unitSystem: UnitSystem
): string {
  const totalKg = doseKgPerAcre * areaAcres;
  if (unitSystem === "metric" && totalKg >= 1000) {
    return `${(totalKg / 1000).toFixed(2)} t total`;
  }
  return `${totalKg.toFixed(1)} kg total`;
}

export function formatCurrencyInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatCostPerArea(inrPerAcre: number, unitSystem: UnitSystem): string {
  const val = unitSystem === "metric" ? inrPerAcre * ACRES_PER_HECTARE : inrPerAcre;
  return `${formatCurrencyInr(val)}/${unitSystem === "metric" ? "ha" : "ac"}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatRelativeFreshness(iso: string): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "Unknown";
  const diffMin = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.round(diffHr / 24);
  return `${diffDays}d ago`;
}
