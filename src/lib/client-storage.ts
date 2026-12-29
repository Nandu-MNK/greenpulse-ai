import type { AdvisoryRequestInput } from "@/lib/domain/schemas";

const DRAFT_KEY = "krishisathi_draft_v1";
const LAST_ADVISORY_KEY = "krishisathi_last_advisory_v1";
const CHECKLIST_KEY_PREFIX = "krishisathi_chk_";

const IDB_NAME = "krishisathi_offline_db";
const IDB_STORE = "snapshots";

function openIdb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(key: string, value: unknown): Promise<void> {
  const db = await openIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openIdb();
  if (!db) return null;
  return new Promise<T | null>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveDraft(draft: Partial<AdvisoryRequestInput>, offlineEnabled = true): Promise<void> {
  if (typeof window === "undefined") return;
  const slim = {
    ...draft,
    // Strip large previews from localStorage; keep metadata
    images: (draft.images ?? []).map(({ dataUrlPreview: _p, ...rest }) => rest),
    _savedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(slim));
  } catch {
    // ignore quota errors
  }
  if (offlineEnabled) {
    await idbPut(DRAFT_KEY, slim);
  }
}

export async function loadDraft(): Promise<(Partial<AdvisoryRequestInput> & { _savedAt?: string }) | null> {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // fall through to IndexedDB
  }
  return idbGet<Partial<AdvisoryRequestInput> & { _savedAt?: string }>(DRAFT_KEY);
}

export async function clearDraft(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // ignore
  }
  await idbPut(DRAFT_KEY, null);
}

export async function saveLastAdvisory(payload: unknown): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LAST_ADVISORY_KEY, JSON.stringify(payload));
  } catch {
    // ignore quota
  }
  await idbPut(LAST_ADVISORY_KEY, payload);
}

export async function loadLastAdvisory<T>(): Promise<T | null> {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LAST_ADVISORY_KEY);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // fall through
  }
  return idbGet<T>(LAST_ADVISORY_KEY);
}

export function loadChecklistState(sessionId: string): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(`${CHECKLIST_KEY_PREFIX}${sessionId}`);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function saveChecklistState(sessionId: string, state: Record<string, boolean>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${CHECKLIST_KEY_PREFIX}${sessionId}`, JSON.stringify(state));
  } catch {
    // ignore
  }
}

/** Encode a shareable snapshot of core advisory fields into a compact URL-safe query param */
export function encodeShareSnapshot(input: Partial<AdvisoryRequestInput>): string {
  const compact = {
    s: input.state,
    d: input.district,
    v: input.village,
    la: input.lat,
    ln: input.lng,
    a: input.areaAcres,
    so: input.soilType,
    ph: input.soilPh,
    ir: input.irrigationType,
    se: input.season,
    c: input.cropName,
    st: input.growthStage,
    sy: input.symptoms,
    l: input.preferredLang,
    t: input.advisoryTone,
    u: input.unitSystem,
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeShareSnapshot(token: string): Partial<AdvisoryRequestInput> | null {
  try {
    const padded = token.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const raw = JSON.parse(new TextDecoder().decode(bytes));
    return {
      state: raw.s,
      district: raw.d,
      village: raw.v,
      lat: raw.la,
      lng: raw.ln,
      areaAcres: raw.a,
      soilType: raw.so,
      soilPh: raw.ph,
      irrigationType: raw.ir,
      season: raw.se,
      cropName: raw.c,
      growthStage: raw.st,
      symptoms: raw.sy,
      preferredLang: raw.l,
      advisoryTone: raw.t,
      unitSystem: raw.u,
    };
  } catch {
    return null;
  }
}
