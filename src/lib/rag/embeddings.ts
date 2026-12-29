/**
 * Deterministic lightweight text embedding generator (128-dim L2-normalized vector)
 * suitable for offline/local RAG and pgvector storage when no external embedding API
 * is configured. Combines word unigrams, bigrams, and character trigrams with domain
 * synonym boosting so agronomic queries match extension guidelines reliably.
 */

const VECTOR_DIM = 128;

const DOMAIN_SYNONYMS: Record<string, string[]> = {
  chlorosis: ["yellowing", "iron", "zinc", "nitrogen", "deficiency", "pale"],
  leaf_spot: ["blight", "blast", "brown", "spot", "fungal", "cercospora", "lesion"],
  wilting: ["wilt", "fusarium", "bacterial", "water", "moisture", "droop"],
  lodging: ["stem", "fall", "potassium", "wind", "silicon"],
  pest_damage: ["borer", "armyworm", "chewing", "caterpillar", "bollworm", "larva", "insect"],
  leaf_curl: ["thrips", "mite", "virus", "curl", "whitefly", "sucking"],
  root_rot: ["rot", "collar", "pythium", "phytophthora", "drainage", "waterlog"],
  stunted_growth: ["stunted", "dwarf", "nematode", "phosphorus", "zinc", "root"],
  fruit_drop: ["flower", "drop", "boron", "calcium", "shedding", "pollination"],
  powdery_mildew: ["powdery", "mildew", "white", "fungus", "sulphur"],
  paddy: ["rice", "oryza", "khari", "kharif", "panicle", "tiller"],
  chilli: ["pepper", "capsicum", "mirchi", "thrips", "anthracnose"],
  cotton: ["bollworm", "bt", "gossypium", "square", "kapas"],
  maize: ["corn", "fall", "armyworm", "zea", "cob"],
  black_cotton: ["vertisol", "clay", "alkaline", "deep", "regur"],
  red_loamy: ["red", "loam", "sontyam", "visakhapatnam", "coastal"],
};

function fnv1aHash(str: string): number {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function tokenize(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9_\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return [];
  const rawTokens = cleaned.split(" ").filter((t) => t.length >= 2);
  const expanded: string[] = [];
  for (const tok of rawTokens) {
    expanded.push(tok);
    const syns = DOMAIN_SYNONYMS[tok];
    if (syns) {
      for (const s of syns) expanded.push(s);
    }
  }
  return expanded;
}

export function embedText(text: string): number[] {
  const vec = new Float64Array(VECTOR_DIM);
  const tokens = tokenize(text);
  if (tokens.length === 0) return Array.from(vec);

  // Unigrams (weight 1.0)
  for (const t of tokens) {
    const h = fnv1aHash(`u:${t}`);
    const idx = h % VECTOR_DIM;
    const sign = (h & 1) === 0 ? 1 : -1;
    vec[idx] += sign * 1.0;

    // Char trigrams for morphological matching (weight 0.35)
    if (t.length >= 4) {
      for (let i = 0; i <= t.length - 3; i++) {
        const tri = t.slice(i, i + 3);
        const th = fnv1aHash(`c:${tri}`);
        vec[th % VECTOR_DIM] += ((th & 1) === 0 ? 1 : -1) * 0.25;
      }
    }
  }

  // Bigrams (weight 0.7)
  for (let i = 0; i < Math.min(tokens.length - 1, 60); i++) {
    const bi = `${tokens[i]}_${tokens[i + 1]}`;
    const h = fnv1aHash(`b:${bi}`);
    vec[h % VECTOR_DIM] += ((h & 1) === 0 ? 1 : -1) * 0.5;
  }

  // L2 normalize
  let normSq = 0;
  for (let i = 0; i < VECTOR_DIM; i++) normSq += vec[i] * vec[i];
  const norm = Math.sqrt(normSq);
  if (norm > 0) {
    for (let i = 0; i < VECTOR_DIM; i++) vec[i] /= norm;
  }
  return Array.from(vec, (v) => Number(v.toFixed(6)));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  if (denom === 0) return 0;
  return Math.max(0, Math.min(1, dot / denom));
}
