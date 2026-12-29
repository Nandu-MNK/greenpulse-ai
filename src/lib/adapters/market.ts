import type { MarketSnapshot } from "@/lib/domain/schemas";
import { cacheGet, cacheSet } from "@/lib/cache";

interface BaselinePrice {
  commodity: string;
  modal: number;
  msp: number | null;
  trend7d: number;
}

const COMMODITY_BASELINES: Record<string, BaselinePrice> = {
  paddy: { commodity: "Paddy (Common)", modal: 2380, msp: 2300, trend7d: 1.8 },
  chilli: { commodity: "Dry Red Chilli (Teja/Guntur)", modal: 16400, msp: null, trend7d: 3.4 },
  cotton: { commodity: "Cotton (Medium Staple)", modal: 7280, msp: 7121, trend7d: -0.9 },
  maize: { commodity: "Maize", modal: 2290, msp: 2225, trend7d: 2.1 },
  groundnut: { commodity: "Groundnut (Pod)", modal: 6640, msp: 6783, trend7d: 0.6 },
  turmeric: { commodity: "Turmeric (Finger)", modal: 13800, msp: null, trend7d: 4.2 },
  sugarcane: { commodity: "Sugarcane (FRP eq.)", modal: 345, msp: 340, trend7d: 0.0 },
  wheat: { commodity: "Wheat", modal: 2480, msp: 2425, trend7d: 1.1 },
  tomato: { commodity: "Tomato", modal: 2150, msp: null, trend7d: -4.6 },
  pigeon_pea: { commodity: "Red Gram (Tur/Arhar)", modal: 9120, msp: 7550, trend7d: 2.5 },
};

export async function fetchMarketSnapshot(params: {
  cropName: string;
  state: string;
  district: string;
}): Promise<MarketSnapshot> {
  const key = params.cropName.toLowerCase();
  const cacheKey = `market:${key}:${params.district.toLowerCase()}`;
  const cached = await cacheGet<MarketSnapshot>(cacheKey);
  if (cached) return cached;

  const base = COMMODITY_BASELINES[key] ?? {
    commodity: params.cropName,
    modal: 3200,
    msp: null,
    trend7d: 0.5,
  };

  if (
    process.env.ENABLE_LIVE_EXTERNAL_APIS === "true" &&
    process.env.DATA_GOV_API_KEY
  ) {
    try {
      const resourceId =
        process.env.AGMARKNET_RESOURCE_ID || "9ef84268-d588-465a-a308-a864a43d0070";
      const url =
        `https://api.data.gov.in/resource/${encodeURIComponent(resourceId)}` +
        `?api-key=${encodeURIComponent(process.env.DATA_GOV_API_KEY)}` +
        `&format=json&limit=1&filters[state]=${encodeURIComponent(params.state)}` +
        `&filters[district]=${encodeURIComponent(params.district)}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        const json = await res.json();
        const rec = json?.records?.[0];
        if (rec && Number(rec.modal_price) > 0) {
          const modal = Number(rec.modal_price);
          const liveSnapshot: MarketSnapshot = {
            source: "agmarknet-live",
            freshnessTimestamp: new Date().toISOString(),
            commodity: rec.commodity || base.commodity,
            mandiName: `${rec.market || params.district} APMC`,
            modalPriceInrPerQuintal: modal,
            minPriceInrPerQuintal: Number(rec.min_price) || Math.round(modal * 0.92),
            maxPriceInrPerQuintal: Number(rec.max_price) || Math.round(modal * 1.07),
            mspInrPerQuintal: base.msp,
            trend7dPct: base.trend7d,
          };
          await cacheSet(cacheKey, liveSnapshot, 3600);
          return liveSnapshot;
        }
      }
    } catch {
      // fall back cleanly
    }
  }

  const regionalJitter = ((params.district.length % 5) - 2) * 0.015;
  const modal = Math.round(base.modal * (1 + regionalJitter));
  const fallback: MarketSnapshot = {
    source: "regional-mandi-fallback",
    freshnessTimestamp: new Date().toISOString(),
    commodity: base.commodity,
    mandiName: `${params.district} APMC Mandi (Ref)`,
    modalPriceInrPerQuintal: modal,
    minPriceInrPerQuintal: Math.round(modal * 0.91),
    maxPriceInrPerQuintal: Math.round(modal * 1.08),
    mspInrPerQuintal: base.msp,
    trend7dPct: base.trend7d,
  };
  await cacheSet(cacheKey, fallback, 1800);
  return fallback;
}
