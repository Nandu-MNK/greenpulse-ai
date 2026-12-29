"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertOctagon,
  BookOpen,
  CheckCircle2,
  Clock,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import type { StoredPlot } from "@/lib/db/repository";
import { IRRIGATION_TYPES, SOIL_TYPES, type UnitSystem } from "@/lib/domain/types";
import { formatArea, formatRelativeFreshness } from "@/lib/domain/units";

/* ───────────────────────── PLOTS PANEL ───────────────────────── */
export function PlotsPanel({
  unitSystem,
  onSelectPlot,
}: {
  unitSystem: UnitSystem;
  onSelectPlot: (plot: StoredPlot) => void;
}) {
  const [plots, setPlots] = useState<StoredPlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [label, setLabel] = useState("");
  const [state, setState] = useState("Andhra Pradesh");
  const [district, setDistrict] = useState("Visakhapatnam");
  const [village, setVillage] = useState("Sontyam");
  const [areaAcres, setAreaAcres] = useState("2.0");
  const [soilType, setSoilType] = useState("red_loamy");
  const [irrigationType, setIrrigationType] = useState("canal");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/plots");
      const json = await res.json();
      setPlots(json.plots ?? []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/plots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label,
          state,
          district,
          village,
          lat: 17.8781,
          lng: 83.2712,
          areaAcres: parseFloat(areaAcres) || 1.0,
          soilType,
          irrigationType,
        }),
      });
      if (res.ok) {
        setLabel("");
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-3">
        <h2 className="font-display text-xl font-semibold text-ink">Registered Farm Plots</h2>
        {loading ? (
          <p className="text-sm text-ink-muted">Loading plots…</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {plots.map((plot) => (
              <div key={plot.id} className="rounded-2xl border border-line bg-surface p-4 shadow-card flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-ink">{plot.label}</h3>
                    <span className="rounded-full bg-forest-50 px-2 py-0.5 text-[11px] font-semibold text-forest-700">
                      {formatArea(plot.areaAcres, unitSystem)}
                    </span>
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-xs text-ink-secondary">
                    <MapPin className="h-3.5 w-3.5" />
                    {plot.village ? `${plot.village}, ` : ""}{plot.district}, {plot.state}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-ink-muted">
                    <span className="rounded-md bg-canvas px-2 py-0.5 border border-line">{plot.soilType.replace("_", " ")}</span>
                    <span className="rounded-md bg-canvas px-2 py-0.5 border border-line">{plot.irrigationType}</span>
                    {plot.soilPh && <span className="rounded-md bg-canvas px-2 py-0.5 border border-line">pH {plot.soilPh}</span>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPlot(plot)}
                  className="touch-target rounded-xl border border-forest-200 bg-forest-50 px-3 py-2 text-xs font-semibold text-forest-800 hover:bg-forest-100 transition"
                >
                  Load into Advisory Workspace →
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={handleCreate} className="rounded-2xl border border-line bg-surface p-5 shadow-card space-y-3 h-fit">
        <h3 className="flex items-center gap-1.5 font-display text-base font-semibold text-ink">
          <Plus className="h-4 w-4 text-forest-700" /> Add New Farm Plot
        </h3>
        <input
          type="text"
          required
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Plot name (e.g. West Canal Paddy)"
          className="w-full touch-target rounded-xl border border-line bg-canvas px-3 text-sm"
        />
        <div className="grid grid-cols-2 gap-2">
          <input value={state} onChange={(e) => setState(e.target.value)} placeholder="State" className="touch-target rounded-xl border border-line bg-canvas px-3 text-xs" />
          <input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="District" className="touch-target rounded-xl border border-line bg-canvas px-3 text-xs" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input value={village} onChange={(e) => setVillage(e.target.value)} placeholder="Village" className="touch-target rounded-xl border border-line bg-canvas px-3 text-xs" />
          <input type="number" step="0.1" value={areaAcres} onChange={(e) => setAreaAcres(e.target.value)} placeholder="Acres" className="touch-target rounded-xl border border-line bg-canvas px-3 text-xs" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select value={soilType} onChange={(e) => setSoilType(e.target.value)} className="touch-target rounded-xl border border-line bg-canvas px-2 text-xs">
            {SOIL_TYPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <select value={irrigationType} onChange={(e) => setIrrigationType(e.target.value)} className="touch-target rounded-xl border border-line bg-canvas px-2 text-xs">
            {IRRIGATION_TYPES.map((ir) => <option key={ir.value} value={ir.value}>{ir.label}</option>)}
          </select>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="w-full touch-target rounded-xl bg-forest-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-800 disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save Plot"}
        </button>
      </form>
    </div>
  );
}

/* ───────────────────────── HISTORY PANEL ───────────────────────── */
interface HistoryItem {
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
}

export function HistoryPanel({ onOpenSession }: { onOpenSession: (id: string) => void }) {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/advisories")
      .then((r) => r.json())
      .then((j) => setItems(j.items ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <h2 className="font-display text-xl font-semibold text-ink">Advisory Run History</h2>
      {loading ? (
        <p className="text-sm text-ink-muted">Loading history…</p>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center text-sm text-ink-secondary">
          No advisory sessions generated yet. Create one in the Workspace tab!
        </div>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onOpenSession(item.id)}
              className="w-full rounded-2xl border border-line bg-surface p-4 text-left shadow-card hover:border-forest-400 transition flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">
                  {item.cropName} · {item.season} · {item.plotLabel}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-ink">{item.primaryIssue}</p>
                <p className="mt-0.5 text-xs text-ink-secondary flex items-center gap-2">
                  <span>{item.district}, {item.state}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> {formatRelativeFreshness(item.createdAt)}</span>
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="rounded-full bg-forest-50 px-2.5 py-1 font-semibold text-forest-800 border border-forest-100">
                  {Math.round(item.confidenceScore * 100)}%
                </span>
                {item.riskFlagCount > 0 && (
                  <span className="rounded-full bg-harvest-50 px-2.5 py-1 font-semibold text-harvest-700 border border-harvest-200">
                    {item.riskFlagCount} flags
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── KB & SAFETY PANEL ───────────────────────── */
interface KbDoc {
  id: string;
  title: string;
  region: string;
  crop: string;
  sourceAgency: string;
  effectiveYear: number;
  chunkText: string;
}

interface RestrictedChem {
  label: string;
  reason: string;
  vegetableOnly: boolean;
}

export function KnowledgePanel() {
  const [docs, setDocs] = useState<KbDoc[]>([]);
  const [restricted, setRestricted] = useState<RestrictedChem[]>([]);
  const [query, setQuery] = useState("");

  useEffect(() => {
    fetch("/api/kb")
      .then((r) => r.json())
      .then((j) => {
        setDocs(j.documents ?? []);
        setRestricted(j.restrictedChemicals ?? []);
      });
  }, []);

  const filtered = docs.filter(
    (d) =>
      !query.trim() ||
      `${d.title} ${d.crop} ${d.region} ${d.sourceAgency} ${d.chunkText}`
        .toLowerCase()
        .includes(query.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">Agronomic RAG Corpus & Safety Matrix</h2>
          <p className="text-xs text-ink-secondary">{docs.length} curated extension guidelines indexed with 128-dim cosine vectors.</p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-3 h-4 w-4 text-ink-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by crop, pest, region…"
            className="w-full touch-target rounded-xl border border-line bg-surface pl-9 pr-3 text-sm"
          />
        </div>
      </div>

      {/* Banned / Restricted matrix */}
      <div className="rounded-2xl border border-terracotta-500/30 bg-terracotta-50/70 p-4 space-y-2.5">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-terracotta-700">
          <AlertOctagon className="h-4 w-4" /> Enforced Restricted / Banned Chemical Guardrails (CIBRC India)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {restricted.map((c) => (
            <div key={c.label} className="rounded-xl border border-terracotta-500/20 bg-surface p-2.5 text-xs">
              <p className="font-semibold text-terracotta-700">{c.label}</p>
              <p className="mt-0.5 text-ink-secondary">{c.reason}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Docs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filtered.map((d) => (
          <div key={d.id} className="rounded-2xl border border-line bg-surface p-4 shadow-card space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-forest-600" />
                {d.title}
              </h4>
            </div>
            <p className="text-[11px] font-medium text-forest-700">
              {d.sourceAgency} · {d.effectiveYear} · {d.crop.toUpperCase()} · {d.region}
            </p>
            <p className="text-xs text-ink-secondary leading-relaxed">{d.chunkText}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ───────────────────────── SYSTEM HEALTH PANEL ───────────────────────── */
export function HealthPanel() {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/health");
      setData(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refresh();
  }, []);

  const comps = (data?.components ?? {}) as Record<string, Record<string, unknown>>;
  const logs = ((data?.recentAuditLogs ?? []) as Array<Record<string, unknown>>);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">System Readiness & Observability</h2>
          <p className="text-xs text-ink-secondary">Live diagnostics for database, RAG store, TTL cache, LLM provider, and audit trail.</p>
        </div>
        <button
          type="button"
          onClick={refresh}
          className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-forest-700 hover:bg-forest-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            { name: "Supabase", detail: comps.supabase?.connected ? "connected (pgvector)" : comps.supabase?.configured ? "configured (offline)" : "not configured", ok: Boolean(comps.supabase?.connected) },
            { name: "Database", detail: String(comps.database?.mode ?? "unknown"), ok: Boolean(comps.database?.ready) },
            { name: "RAG Vector Store", detail: `${comps.ragVectorStore?.documentCount ?? 0} docs · ${String(comps.ragVectorStore?.source ?? "local")}`, ok: Boolean(comps.ragVectorStore?.ready) },
            { name: "TTL Cache", detail: String(comps.cache?.mode ?? "memory"), ok: Boolean(comps.cache?.ready) },
            { name: "LLM Provider", detail: String(comps.llmProvider?.activeMode ?? "deterministic"), ok: Boolean(comps.llmProvider?.ready) },
          ].map((c) => (
            <div key={c.name} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-ink-muted">{c.name}</span>
                {c.ok ? <CheckCircle2 className="h-4 w-4 text-forest-600" /> : <Activity className="h-4 w-4 text-terracotta-500" />}
              </div>
              <p className="mt-1.5 font-mono text-sm font-semibold text-ink">{c.detail}</p>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-2xl border border-line bg-surface p-5 shadow-card overflow-x-auto">
        <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest-700">
          <ShieldCheck className="h-4 w-4" /> Recent Advisory Audit Logs
        </h3>
        {logs.length === 0 ? (
          <p className="text-xs text-ink-muted">No pipeline executions logged yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line text-ink-muted">
              <tr>
                <th className="py-2 pr-3">Session</th>
                <th className="py-2 pr-3">Provider / Model</th>
                <th className="py-2 pr-3">Prompt</th>
                <th className="py-2 pr-3">Latency</th>
                <th className="py-2 pr-3">RAG Hits</th>
                <th className="py-2 pr-3">Guardrails</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {logs.map((l) => (
                <tr key={String(l.id)}>
                  <td className="py-2 pr-3 font-mono text-forest-700">{String(l.sessionId ?? "-")}</td>
                  <td className="py-2 pr-3 font-mono">{String(l.provider)} / {String(l.modelVersion)}</td>
                  <td className="py-2 pr-3">{String(l.promptVersion)}</td>
                  <td className="py-2 pr-3">{String(l.latencyMs)} ms</td>
                  <td className="py-2 pr-3">{String(l.retrievalHitCount)}</td>
                  <td className="py-2 pr-3">{String(l.guardrailCount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
