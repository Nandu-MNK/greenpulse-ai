"use client";

import React, { useEffect, useState } from "react";
import {
  Activity,
  BookOpen,
  History,
  Leaf,
  MapPin,
  ShieldCheck,
  Sparkles,
  Wifi,
  WifiOff,
} from "lucide-react";
import { getLocaleDir, getMessages } from "@/i18n";
import {
  decodeShareSnapshot,
  encodeShareSnapshot,
  loadDraft,
  loadLastAdvisory,
  saveDraft,
  saveLastAdvisory,
} from "@/lib/client-storage";
import { SCENARIO_PRESETS } from "@/lib/db/seed-data";
import type { SessionDetail, StoredPlot } from "@/lib/db/repository";
import { AdvisoryRequestSchema, type AdvisoryRequestInput } from "@/lib/domain/schemas";
import { SUPPORTED_LANGUAGES, type SupportedLang } from "@/lib/domain/types";
import { AdvisoryForm } from "./AdvisoryForm";
import { AdvisoryView } from "./AdvisoryView";
import { HealthPanel, HistoryPanel, KnowledgePanel, PlotsPanel } from "./SecondaryPanels";

type NavSection = "workspace" | "plots" | "history" | "kb" | "health";

const DEFAULT_FORM: AdvisoryRequestInput = {
  farmerName: "Lakshmi Narayana",
  phoneOrEmail: "lakshmi.sontyam@example.in",
  plotLabel: "East Tank Block (Sontyam)",
  state: "Andhra Pradesh",
  district: "Visakhapatnam",
  village: "Sontyam",
  lat: 17.8781,
  lng: 83.2712,
  areaAcres: 2.5,
  soilType: "red_loamy",
  soilPh: 6.4,
  irrigationType: "canal",
  season: "Kharif",
  cropName: "paddy",
  intercropHistory: "Black gram (Rabi 2025)",
  growthStage: "vegetative",
  symptoms: ["chlorosis", "stunted_growth"],
  customNotes: "",
  images: [],
  preferredLang: "en",
  advisoryTone: "concise",
  unitSystem: "local",
  offlineCache: true,
};

export function KrishiSathiApp() {
  const [nav, setNav] = useState<NavSection>("workspace");
  const [form, setForm] = useState<AdvisoryRequestInput>(DEFAULT_FORM);
  const [detail, setDetail] = useState<SessionDetail | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  const messages = getMessages(form.preferredLang);

  // Register PWA service worker & online/offline indicator
  useEffect(() => {
    setIsOnline(navigator.onLine);
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Ignore SW errors in restricted environments
      });
    }

    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  // Hydrate URL share snapshot OR autosaved draft + last viewed advisory
  useEffect(() => {
    let active = true;
    (async () => {
      const params = new URLSearchParams(window.location.search);
      const snap = params.get("snap");
      const sessionIdParam = params.get("session");

      if (snap) {
        const decoded = decodeShareSnapshot(snap);
        if (decoded && active) {
          setForm((prev) => ({
            ...prev,
            ...Object.fromEntries(Object.entries(decoded).filter(([, v]) => v !== undefined)),
          }));
        }
      } else {
        const savedDraft = await loadDraft();
        if (savedDraft && active) {
          const { _savedAt, ...fields } = savedDraft;
          setForm((prev) => ({ ...prev, ...fields }));
          if (_savedAt) setDraftSavedAt(_savedAt);
        }
      }

      if (sessionIdParam) {
        try {
          const res = await fetch(`/api/advisories/${encodeURIComponent(sessionIdParam)}`);
          if (res.ok && active) {
            const json = await res.json();
            setDetail({
              session: json.session,
              plot: json.plot,
              recommendation: json.recommendation,
              feedbacks: json.feedbacks ?? [],
            });
            return;
          }
        } catch {
          // fall back to cached
        }
      }

      const last = await loadLastAdvisory<SessionDetail>();
      if (last && active) {
        setDetail(last);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Debounced autosave draft to localStorage + IndexedDB
  useEffect(() => {
    if (!form.offlineCache) return;
    const timer = setTimeout(() => {
      saveDraft(form, form.offlineCache).then(() => {
        setDraftSavedAt(new Date().toISOString());
      });
    }, 650);
    return () => clearTimeout(timer);
  }, [form]);

  const handleSubmit = async () => {
    setApiError(null);
    const parsed = AdvisoryRequestSchema.safeParse(form);
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const k = issue.path[0];
        if (k) fieldErrors[String(k)] = issue.message;
      }
      setValidationErrors(fieldErrors);
      return;
    }
    setValidationErrors({});
    setIsSubmitting(true);

    try {
      const idempotencyKey = `web_${Date.now()}_${form.cropName}_${form.district.toLowerCase().replace(/\s+/g, "")}`;
      const res = await fetch("/api/advisories", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify(parsed.data),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || "Failed to generate crop advisory.");
      }
      const nextDetail: SessionDetail = json.detail;
      setDetail(nextDetail);
      if (form.offlineCache) {
        await saveLastAdvisory(nextDetail);
      }
      // Update URL cleanly without reload for bookmark/share
      const url = new URL(window.location.href);
      url.searchParams.set("session", nextDetail.session.id);
      window.history.replaceState({}, "", url.toString());
    } catch (err) {
      setApiError((err as Error).message || "Network or server error.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const applyPreset = (presetId: string) => {
    const preset = SCENARIO_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setForm((prev) => ({
      ...prev,
      ...preset.payload,
      images: [],
    }));
    setNav("workspace");
    setValidationErrors({});
    setApiError(null);
  };

  const handleSelectPlot = (plot: StoredPlot) => {
    setForm((prev) => ({
      ...prev,
      plotId: plot.id,
      plotLabel: plot.label,
      state: plot.state,
      district: plot.district,
      village: plot.village,
      lat: plot.lat,
      lng: plot.lng,
      areaAcres: plot.areaAcres,
      soilType: plot.soilType as AdvisoryRequestInput["soilType"],
      soilPh: plot.soilPh ?? undefined,
      irrigationType: plot.irrigationType as AdvisoryRequestInput["irrigationType"],
    }));
    setNav("workspace");
  };

  const handleOpenSession = async (id: string) => {
    const res = await fetch(`/api/advisories/${encodeURIComponent(id)}`);
    if (res.ok) {
      const json = await res.json();
      setDetail({
        session: json.session,
        plot: json.plot,
        recommendation: json.recommendation,
        feedbacks: json.feedbacks ?? [],
      });
      setNav("workspace");
    }
  };

  const handleShareLink = () => {
    const token = encodeShareSnapshot(form);
    const url = new URL(window.location.origin + window.location.pathname);
    url.searchParams.set("snap", token);
    if (detail?.session.id) url.searchParams.set("session", detail.session.id);
    navigator.clipboard?.writeText(url.toString()).catch(() => {});
    setShareCopied(true);
    setTimeout(() => setShareCopied(false), 2500);
  };

  const navItems: { id: NavSection; label: string; icon: React.ReactNode }[] = [
    { id: "workspace", label: messages.nav.workspace, icon: <Sparkles className="h-3.5 w-3.5" /> },
    { id: "plots", label: messages.nav.plots, icon: <MapPin className="h-3.5 w-3.5" /> },
    { id: "history", label: messages.nav.history, icon: <History className="h-3.5 w-3.5" /> },
    { id: "kb", label: messages.nav.kb, icon: <BookOpen className="h-3.5 w-3.5" /> },
    { id: "health", label: messages.nav.health, icon: <Activity className="h-3.5 w-3.5" /> },
  ];

  return (
    <div dir={getLocaleDir(form.preferredLang)} className="min-h-screen flex flex-col bg-canvas">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-md no-print">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            {/* Brand */}
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-800 text-harvest-200 shadow-sm">
                <Leaf className="h-5 w-5" />
              </div>
              <div>
                <h1 className="font-display text-lg font-bold leading-tight text-forest-900">
                  {messages.appName}
                </h1>
                <p className="hidden sm:block text-[11px] text-ink-secondary">{messages.tagline}</p>
              </div>
            </div>

            {/* Right controls */}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium border ${
                  isOnline
                    ? "bg-forest-50 text-forest-700 border-forest-100"
                    : "bg-harvest-50 text-harvest-700 border-harvest-200"
                }`}
              >
                {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                {isOnline ? "Online" : "Offline Cache"}
              </span>

              <select
                aria-label="Language selector"
                value={form.preferredLang}
                onChange={(e) => setForm({ ...form, preferredLang: e.target.value as SupportedLang })}
                className="rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.nativeLabel}</option>
                ))}
              </select>

              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    unitSystem: form.unitSystem === "local" ? "metric" : "local",
                  })
                }
                className="rounded-lg border border-line bg-canvas px-2.5 py-1.5 text-xs font-semibold text-forest-800 hover:bg-forest-50"
              >
                {form.unitSystem === "local" ? "Acres" : "Hectares"}
              </button>
            </div>
          </div>

          {/* Sub-navigation */}
          <nav className="flex overflow-x-auto gap-1 -mb-px" aria-label="Main navigation">
            {navItems.map((item) => {
              const active = nav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setNav(item.id)}
                  className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-semibold transition ${
                    active
                      ? "border-forest-700 text-forest-800"
                      : "border-transparent text-ink-secondary hover:text-ink"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 py-5 space-y-5">
        {nav === "workspace" && (
          <>
            {/* Quick-start Scenario Strip */}
            <section className="no-print" aria-label="Sample farm scenarios">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  Quick Field Scenarios
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {SCENARIO_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className="group rounded-xl border border-line bg-surface p-3 text-left shadow-card hover:border-forest-400 hover:bg-forest-50/40 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-forest-700">
                        {preset.badge}
                      </span>
                      <span className="text-[10px] text-ink-muted">{preset.location}</span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-ink group-hover:text-forest-800">
                      {preset.title}
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-ink-secondary">
                      {preset.description}
                    </p>
                  </button>
                ))}
              </div>
            </section>

            {apiError && (
              <div className="rounded-xl border border-terracotta-500/30 bg-terracotta-50 px-4 py-3 text-xs font-medium text-terracotta-700">
                {apiError}
              </div>
            )}

            {/* Split / Stacked Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5">
                <AdvisoryForm
                  value={form}
                  onChange={setForm}
                  onSubmit={handleSubmit}
                  onReset={() => {
                    setForm(DEFAULT_FORM);
                    setValidationErrors({});
                  }}
                  isSubmitting={isSubmitting}
                  validationErrors={validationErrors}
                  draftSavedAt={draftSavedAt}
                  messages={messages}
                />
              </div>

              <div className="lg:col-span-7">
                <AdvisoryView
                  detail={detail}
                  unitSystem={form.unitSystem}
                  onShareLink={handleShareLink}
                  shareCopied={shareCopied}
                  messages={messages}
                />
              </div>
            </div>
          </>
        )}

        {nav === "plots" && (
          <PlotsPanel unitSystem={form.unitSystem} onSelectPlot={handleSelectPlot} />
        )}
        {nav === "history" && <HistoryPanel onOpenSession={handleOpenSession} />}
        {nav === "kb" && <KnowledgePanel />}
        {nav === "health" && <HealthPanel />}
      </main>

      {/* Non-liability Agronomic Disclaimer Footer */}
      <footer className="mt-8 border-t border-line bg-surface-muted/70 px-4 py-4">
        <div className="mx-auto max-w-[1440px] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px] text-ink-secondary">
          <div className="flex items-start gap-2 max-w-4xl">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest-700" />
            <p>{messages.disclaimer}</p>
          </div>
          <span className="shrink-0 font-mono text-[10px] text-ink-muted">
            GreenPulse AI v1.0 · Guardrails v2.1
          </span>
        </div>
      </footer>
    </div>
  );
}
