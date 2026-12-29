import type { DailyWeatherPoint, WeatherSnapshot } from "@/lib/domain/schemas";
import type { SeasonType } from "@/lib/domain/types";
import { cacheGet, cacheSet } from "@/lib/cache";

function formatDayLabel(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric" });
}

function buildSprayAdvice(rain72h: number, maxWind: number, maxTemp: number): string {
  if (rain72h >= 20) {
    return "Hold foliar spraying for 48–72h — heavy rain forecast risks wash-off and runoff.";
  }
  if (maxWind >= 18) {
    return "Moderate-high wind forecast. Spray only during calm early morning (6:00–8:30 AM) to limit drift.";
  }
  if (maxTemp >= 36) {
    return "Avoid midday spraying (>35°C) to prevent leaf scorch; use late afternoon (4:30–6:00 PM) window.";
  }
  return "Favorable spray window: early morning (6:00–9:30 AM) with low wind and mild humidity.";
}

function buildFallbackWeather(
  lat: number,
  lng: number,
  locationLabel: string,
  season: SeasonType
): WeatherSnapshot {
  const seed = Math.abs(Math.sin(lat * 12.9898 + lng * 78.233));
  const isCoastal = lng > 80.5 && lat < 20.5;
  const baseTemp =
    season === "Kharif" ? 28.5 + seed * 3 : season === "Rabi" ? 22.0 + seed * 5 : 33.0 + seed * 4;
  const baseHumidity = season === "Kharif" ? (isCoastal ? 82 : 71) : season === "Rabi" ? 58 : 44;
  const baseEt0 = season === "Kharif" ? 3.8 : season === "Rabi" ? 3.1 : 5.4;

  const daily: DailyWeatherPoint[] = [];
  const today = new Date();
  for (let i = 0; i < 7; i++) {
    const dt = new Date(today.getTime() + i * 86400_000);
    const iso = dt.toISOString().slice(0, 10);
    const wave = Math.sin((i + seed * 6) * 0.9);
    const rainMm =
      season === "Kharif"
        ? Number(Math.max(0, (isCoastal ? 6.5 : 4.0) + wave * 7.5).toFixed(1))
        : season === "Rabi"
        ? Number(Math.max(0, wave * 2.2).toFixed(1))
        : Number(Math.max(0, (wave - 0.5) * 3.0).toFixed(1));
    const tempMaxC = Number((baseTemp + 3.8 + wave * 1.4).toFixed(1));
    const tempMinC = Number((baseTemp - 4.2 + wave * 0.8).toFixed(1));
    const humidityPct = Math.round(Math.min(94, Math.max(28, baseHumidity + wave * 9)));
    const et0Mm = Number(Math.max(1.8, baseEt0 - rainMm * 0.08 + wave * 0.45).toFixed(1));
    const windKph = Math.round(Math.max(5, (isCoastal ? 14 : 10) + wave * 4));
    daily.push({
      date: iso,
      label: formatDayLabel(iso),
      tempMinC,
      tempMaxC,
      rainMm,
      humidityPct,
      et0Mm,
      windKph,
    });
  }

  const rainNext72hMm = Number(
    (daily[0].rainMm + daily[1].rainMm + daily[2].rainMm).toFixed(1)
  );
  const et0AvgMmDay = Number(
    (daily.reduce((s, d) => s + d.et0Mm, 0) / daily.length).toFixed(1)
  );
  const maxWind = Math.max(...daily.slice(0, 3).map((d) => d.windKph));
  const maxTemp = Math.max(...daily.slice(0, 3).map((d) => d.tempMaxC));

  return {
    source: "climatology-fallback",
    freshnessTimestamp: new Date().toISOString(),
    locationLabel,
    currentTempC: Number(((daily[0].tempMaxC + daily[0].tempMinC) / 2).toFixed(1)),
    humidityPct: daily[0].humidityPct,
    rainNext72hMm,
    et0AvgMmDay,
    sprayWindowAdvice: buildSprayAdvice(rainNext72hMm, maxWind, maxTemp),
    daily,
  };
}

export async function fetchWeatherSnapshot(params: {
  lat: number;
  lng: number;
  locationLabel: string;
  season: SeasonType;
}): Promise<WeatherSnapshot> {
  const cacheKey = `weather:${params.lat.toFixed(2)}:${params.lng.toFixed(2)}:${params.season}`;
  const cached = await cacheGet<WeatherSnapshot>(cacheKey);
  if (cached) return cached;

  if (process.env.ENABLE_LIVE_EXTERNAL_APIS === "true") {
    try {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${params.lat}&longitude=${params.lng}` +
        `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,et0_fao_evapotranspiration,wind_speed_10m_max,relative_humidity_2m_mean` +
        `&forecast_days=7&timezone=auto`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        const json = await res.json();
        const d = json.daily;
        if (d && Array.isArray(d.time) && d.time.length >= 3) {
          const daily: DailyWeatherPoint[] = d.time.map((dateStr: string, idx: number) => ({
            date: dateStr,
            label: formatDayLabel(dateStr),
            tempMinC: Number((d.temperature_2m_min?.[idx] ?? 22).toFixed(1)),
            tempMaxC: Number((d.temperature_2m_max?.[idx] ?? 32).toFixed(1)),
            rainMm: Number((d.precipitation_sum?.[idx] ?? 0).toFixed(1)),
            humidityPct: Math.round(d.relative_humidity_2m_mean?.[idx] ?? 65),
            et0Mm: Number((d.et0_fao_evapotranspiration?.[idx] ?? 3.8).toFixed(1)),
            windKph: Math.round(d.wind_speed_10m_max?.[idx] ?? 10),
          }));
          const rainNext72hMm = Number(
            (daily[0].rainMm + daily[1].rainMm + daily[2].rainMm).toFixed(1)
          );
          const et0AvgMmDay = Number(
            (daily.reduce((s, pt) => s + pt.et0Mm, 0) / daily.length).toFixed(1)
          );
          const snapshot: WeatherSnapshot = {
            source: "open-meteo-live",
            freshnessTimestamp: new Date().toISOString(),
            locationLabel: params.locationLabel,
            currentTempC: Number(((daily[0].tempMaxC + daily[0].tempMinC) / 2).toFixed(1)),
            humidityPct: daily[0].humidityPct,
            rainNext72hMm,
            et0AvgMmDay,
            sprayWindowAdvice: buildSprayAdvice(
              rainNext72hMm,
              Math.max(...daily.slice(0, 3).map((x) => x.windKph)),
              Math.max(...daily.slice(0, 3).map((x) => x.tempMaxC))
            ),
            daily,
          };
          await cacheSet(cacheKey, snapshot, 1800);
          return snapshot;
        }
      }
    } catch {
      // fall through cleanly to regional climatology adapter
    }
  }

  const fallback = buildFallbackWeather(
    params.lat,
    params.lng,
    params.locationLabel,
    params.season
  );
  await cacheSet(cacheKey, fallback, 900);
  return fallback;
}
