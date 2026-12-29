# GreenPulse AI — Agriculture Crop Advisory Assistant

A production-grade, offline-first, citation-grounded **AI-Powered Agriculture Crop Advisory Assistant** built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **PostgreSQL + Prisma (pgvector-ready)**, **Redis**, **RAG**, and **deterministic post-synthesis agronomic safety guardrails**.

---

## Key Capabilities

- **Localized Farm Intake & Configuration**: Supports English, Telugu (`తెలుగు`), Hindi (`हिन्दी`), Tamil (`தமிழ்`), and Marathi (`मराठी`) via extensible JSON bundles (`src/i18n/messages/`), metric/local unit toggle (`ha/kg` ↔ `acres/kg`), concise vs. detailed rationale modes, and quick presets including **Sontyam / Visakhapatnam Paddy**.
- **Interactive Offline Pin-Drop Map**: Click-to-pin SVG map of India with regional hub presets and browser GPS support — works cleanly with zero external tile failures.
- **Client-Side Image Compression & Blur Gate**: Compresses leaf/soil photos via HTML5 Canvas before upload, computes a sharpness/blur score, and validates MIME/size via `/api/uploads/presign`.
- **5-Stage AI Advisory Pipeline & Safety Guardrails**:
  1. **Ingest & Normalize**: Fetches Weather/ET₀, Soil Health Card/NDVI, and Mandi price snapshots through cached adapters (graceful offline fallbacks).
  2. **Retrieve (RAG)**: Top-K cosine similarity retrieval over 18 curated ICAR, ANGRAU, RARS Lam, CICR, TNAU, PJTSAU, and CIBRC extension guidelines (`128-dim` vectors, pgvector-ready).
  3. **Synthesize**: Multimodal provider abstraction (OpenAI / Gemini / deterministic RAG+Rule offline fallback) outputting strict Zod-validated JSON.
  4. **Verify & Guardrail (Post-Synthesis)**: Blocks banned/restricted Indian pesticides (Endosulfan, DDT, Methyl Parathion, Phorate, Triazophos, Monocrotophos on vegetables), enforces PHI harvest-stage conflicts, caps extreme dosages, applies soil pH compatibility checks, enforces PPE reminders, downgrades confidence on blurry photos, and flags `requires_expert_verification`.
  5. **Observe**: Persists `AuditLog` entries with prompt version, model version, latency, token usage, RAG hit count, and guardrail interventions.
- **Offline-First PWA**: Autosaves form drafts to `localStorage` + `IndexedDB`, caches app shell and last-viewed advisory via `public/sw.js`, and encodes shareable snapshot URLs (`?snap=...&session=...`).
- **Print / PDF & JSON Export**: Includes a clean `@media print` agronomist summary stylesheet, JSON download, and interactive field action checklists.

---

## Quick Start (Local Development)

```bash
# 1. Install dependencies
npm install

# 2. Configure environment (optional — offline RAG+fallback mode works out of the box)
cp .env.example .env.local

# 3. Generate Prisma client (requires schema only)
npm run db:generate

# 4. Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

> **Note on Database Mode:** When `DATABASE_URL` points to a running PostgreSQL instance, Prisma handles full relational persistence (`npm run db:migrate && npm run db:seed`). In offline local dev without Docker/Postgres running, the repository transparently uses a persistent file-backed store (`data/krishisathi-store.json`) and surfaces the active mode in `GET /api/health` and the **System Status** tab.

---

## Docker Compose (PostgreSQL + pgvector + Redis + App)

```bash
docker compose up --build -d
docker compose exec app npx prisma migrate deploy
docker compose exec app npx tsx prisma/seed.ts
```

---

## API Contracts

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/advisories` | `POST` | Validate input (Zod), support `Idempotency-Key`, run 5-stage pipeline, persist session + audit log |
| `/api/advisories` | `GET` | List recent advisory runs |
| `/api/advisories/:id` | `GET` | Fetch full advisory, weather/soil/market snapshot, citations, risk flags, and feedback |
| `/api/advisories/:id/feedback` | `POST` | Record farmer field outcome (`applied`, `partial`, `skipped`, `issue`), rating (1–5), notes |
| `/api/plots` | `GET` / `POST` | List and create farm plots |
| `/api/uploads/presign` | `POST` | Validate MIME allowlist & size limit; issue presigned upload ticket or accept multipart |
| `/api/kb` | `GET` | Inspect RAG extension corpus and CIBRC restricted chemical matrix |
| `/api/health` | `GET` | DB, RAG store, cache, LLM provider readiness, and recent audit logs |

---

## Testing, Typecheck & Golden-Set Evaluation

```bash
npm run typecheck   # TypeScript strict check
npm run lint        # ESLint Next.js rules
npm test            # Vitest unit & integration suite
npm run eval        # 8-scenario golden-set eval harness
npm run build       # Production Next.js build
```

---

## External API Keys for Live Production Traffic

The application runs end-to-end with zero keys required (deterministic RAG+Rule engine + regional climatology/mandi fallbacks). For live production traffic, configure these server-side environment variables in `.env.local` (never prefix with `NEXT_PUBLIC_`):

- `DATABASE_URL` — PostgreSQL 16 (with `pgvector` recommended)
- `REDIS_URL` — Optional Redis 7 for shared TTL weather/market caching
- `OPENAI_API_KEY` or `GEMINI_API_KEY` — Live multimodal LLM synthesis & vision analysis
- `ENABLE_LIVE_EXTERNAL_APIS=true` — Enables live Open-Meteo ET₀/weather forecasts (free, no key needed)
- `DATA_GOV_API_KEY` — Live AGMARKNET mandi modal prices via data.gov.in

---

## Agronomic Disclaimer

GreenPulse AI is a decision-support tool only and does not substitute for certified agronomists, KVK extension officers, or laboratory soil/pathology diagnostics. Always verify CIBRC chemical approvals, product labels, and pre-harvest intervals (PHI) before any field application.
