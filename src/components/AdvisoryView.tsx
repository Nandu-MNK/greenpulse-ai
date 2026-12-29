"use client";

import React, { useEffect, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Droplets,
  FlaskConical,
  Leaf,
  PhoneCall,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  Star,
  TrendingUp,
} from "lucide-react";
import type { SessionDetail } from "@/lib/db/repository";
import type { OutcomeStatus, UnitSystem } from "@/lib/domain/types";
import {
  formatArea,
  formatCostPerArea,
  formatCurrencyInr,
  formatDose,
  formatRelativeFreshness,
  formatTotalDose,
} from "@/lib/domain/units";
import { loadChecklistState, saveChecklistState } from "@/lib/client-storage";
import type { Messages } from "@/i18n";
import { WeatherEtChart } from "./WeatherEtChart";

type OutputTab = "diagnosis" | "schedule" | "irrigation" | "nutrients" | "ipm" | "sources";

interface AdvisoryViewProps {
  detail: SessionDetail | null;
  unitSystem: UnitSystem;
  onShareLink: () => void;
  shareCopied: boolean;
  messages: Messages;
}

export function AdvisoryView({
  detail,
  unitSystem,
  onShareLink,
  shareCopied,
  messages,
}: AdvisoryViewProps) {
  const [activeTab, setActiveTab] = useState<OutputTab>("diagnosis");
  const [checklistState, setChecklistState] = useState<Record<string, boolean>>({});
  const [openCitationId, setOpenCitationId] = useState<string | null>(null);

  // Feedback state
  const [outcomeStatus, setOutcomeStatus] = useState<OutcomeStatus>("applied");
  const [rating, setRating] = useState(5);
  const [notes, setNotes] = useState("");
  const [feedbackSaving, setFeedbackSaving] = useState(false);
  const [feedbackDone, setFeedbackDone] = useState(false);
  const [feedbackErr, setFeedbackErr] = useState<string | null>(null);

  useEffect(() => {
    if (detail?.session.id) {
      setChecklistState(loadChecklistState(detail.session.id));
      setFeedbackDone(false);
      setFeedbackErr(null);
      setNotes("");
    }
  }, [detail?.session.id]);

  if (!detail || !detail.recommendation) {
    return (
      <div className="flex min-h-[420px] flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface/70 p-8 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-50 text-forest-700">
          <Sprout className="h-7 w-7" />
        </div>
        <h3 className="font-display text-xl font-semibold text-ink">{messages.output.emptyTitle}</h3>
        <p className="mt-2 max-w-md text-sm text-ink-secondary">{messages.output.emptyBody}</p>
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left text-xs max-w-lg w-full">
          <div className="rounded-xl border border-line bg-canvas p-3">
            <ShieldCheck className="mb-1 h-4 w-4 text-forest-600" />
            <p className="font-semibold text-ink">CIBRC Safety Gate</p>
            <p className="text-ink-secondary">Blocks banned actives & PHI violations automatically.</p>
          </div>
          <div className="rounded-xl border border-line bg-canvas p-3">
            <BookOpen className="mb-1 h-4 w-4 text-forest-600" />
            <p className="font-semibold text-ink">RAG Grounding</p>
            <p className="text-ink-secondary">Cites ANGRAU, ICAR, CICR, TNAU extension notes.</p>
          </div>
          <div className="rounded-xl border border-line bg-canvas p-3">
            <Droplets className="mb-1 h-4 w-4 text-forest-600" />
            <p className="font-semibold text-ink">ET₀ Water Sync</p>
            <p className="text-ink-secondary">Adjusts irrigation & spray windows to 72h rain.</p>
          </div>
        </div>
      </div>
    );
  }

  const { session, plot, recommendation } = detail;
  const adv = recommendation.advisory;
  const areaAcres = plot?.areaAcres ?? session.requestConfig.areaAcres ?? 1;

  const toggleChecklist = (id: string) => {
    const next = { ...checklistState, [id]: !checklistState[id] };
    setChecklistState(next);
    saveChecklistState(session.id, next);
  };

  const completedCount = adv.checklist.filter((c) => checklistState[c.id]).length;
  const progressPct = Math.round((completedCount / Math.max(1, adv.checklist.length)) * 100);

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(detail, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `greenpulse-${session.cropName}-${session.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedbackSaving(true);
    setFeedbackErr(null);
    try {
      const res = await fetch(`/api/advisories/${session.id}/feedback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ outcomeStatus, rating, notes }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err?.error?.message || "Could not save feedback.");
      }
      setFeedbackDone(true);
    } catch (err) {
      setFeedbackErr((err as Error).message);
    } finally {
      setFeedbackSaving(false);
    }
  };

  const confidenceBadgeClass =
    adv.confidenceLevel === "high"
      ? "bg-forest-100 text-forest-800 border-forest-200"
      : adv.confidenceLevel === "medium"
      ? "bg-harvest-100 text-harvest-700 border-harvest-200"
      : "bg-terracotta-100 text-terracotta-700 border-terracotta-500/30";

  const criticalFlags = adv.riskFlags.filter((f) => f.severity === "critical");
  const warningFlags = adv.riskFlags.filter((f) => f.severity === "warning");

  const tabs: { id: OutputTab; label: string; icon: React.ReactNode }[] = [
    { id: "diagnosis", label: messages.tabs.diagnosis, icon: <Leaf className="h-3.5 w-3.5" /> },
    { id: "schedule", label: messages.tabs.schedule, icon: <Clock className="h-3.5 w-3.5" /> },
    { id: "irrigation", label: messages.tabs.irrigation, icon: <Droplets className="h-3.5 w-3.5" /> },
    { id: "nutrients", label: messages.tabs.nutrients, icon: <FlaskConical className="h-3.5 w-3.5" /> },
    { id: "ipm", label: messages.tabs.ipm, icon: <ShieldAlert className="h-3.5 w-3.5" /> },
    { id: "sources", label: messages.tabs.sources, icon: <BookOpen className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="space-y-4">
      {/* Executive Summary & Export Header */}
      <div className="rounded-2xl border border-line bg-surface shadow-card overflow-hidden print-card">
        <div className="border-b border-line bg-gradient-to-br from-forest-800 to-forest-700 px-5 py-4 text-white">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-forest-100">
                <span className="uppercase tracking-wider">{session.cropName}</span>
                <span>·</span>
                <span>{session.season}</span>
                <span>·</span>
                <span>{plot?.village ? `${plot.village}, ` : ""}{plot?.district ?? session.requestConfig.district}</span>
                <span>·</span>
                <span>{formatArea(areaAcres, unitSystem)}</span>
              </div>
              <h2 className="mt-1 font-display text-xl font-semibold leading-snug">
                {adv.diagnosis.primaryIssue}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${confidenceBadgeClass}`}>
                {messages.output.confidence}: {Math.round(adv.confidenceScore * 100)}% ({adv.confidenceLevel})
              </span>
            </div>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-forest-50">{adv.summary}</p>

          {/* Export / Action Bar */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3 no-print">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-forest-100">
              <span>Model: <code className="font-mono">{recommendation.modelVersion}</code></span>
              <span>·</span>
              <span>Weather: {formatRelativeFreshness(session.weatherSnapshot.freshnessTimestamp)}</span>
              <span>·</span>
              <span>RAG hits: {recommendation.retrievalHitCount}</span>
              <span>·</span>
              <span>{recommendation.latencyMs} ms</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={onShareLink}
                className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/25 transition"
              >
                <Copy className="h-3.5 w-3.5" />
                {shareCopied ? messages.output.shareCopied : messages.output.copyShare}
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/25 transition"
              >
                <Download className="h-3.5 w-3.5" />
                {messages.output.jsonExport}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 rounded-lg bg-harvest-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-harvest-600 transition"
              >
                <Printer className="h-3.5 w-3.5" />
                {messages.output.printExport}
              </button>
            </div>
          </div>
        </div>

        {/* Uncertainty / Expert Verification / Guardrail Alerts */}
        {(adv.uncertaintyNote || adv.escalation.requiresExpertVerification || criticalFlags.length > 0 || warningFlags.length > 0) && (
          <div className="divide-y divide-line bg-canvas/60">
            {criticalFlags.map((flag) => (
              <div key={flag.code} className="flex items-start gap-2.5 bg-terracotta-50 px-5 py-3 text-xs text-terracotta-700">
                <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-600" />
                <div>
                  <span className="font-semibold">{messages.output.guardrailActive}: </span>
                  {flag.message} <span className="font-medium text-terracotta-600">→ {flag.actionTaken}</span>
                </div>
              </div>
            ))}
            {adv.escalation.requiresExpertVerification && (
              <div className="flex items-start gap-2.5 bg-harvest-50 px-5 py-3 text-xs text-harvest-700">
                <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-harvest-600" />
                <div>
                  <span className="font-semibold">{messages.output.expertRequired}: </span>
                  {adv.escalation.localContact}
                </div>
              </div>
            )}
            {adv.uncertaintyNote && (
              <div className="flex items-start gap-2.5 px-5 py-2.5 text-xs text-ink-secondary">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-harvest-600" />
                <span>{adv.uncertaintyNote}</span>
              </div>
            )}
          </div>
        )}

        {/* Quick Context Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-line border-t border-line bg-surface">
          <div className="p-3.5">
            <p className="text-[11px] font-medium text-ink-muted">72h Rain / ET₀</p>
            <p className="mt-0.5 text-sm font-semibold text-ink">
              {session.weatherSnapshot.rainNext72hMm} mm / {session.weatherSnapshot.et0AvgMmDay} mm/d
            </p>
            <p className="text-[10px] text-ink-muted">{session.weatherSnapshot.source}</p>
          </div>
          <div className="p-3.5">
            <p className="text-[11px] font-medium text-ink-muted">NDVI / Soil pH</p>
            <p className="mt-0.5 text-sm font-semibold text-ink">
              {session.soilSnapshot.ndviIndex} ({session.soilSnapshot.ndviTrend}) · pH {session.soilSnapshot.estimatedPh.toFixed(1)}
            </p>
            <p className="text-[10px] text-ink-muted">Zn: {session.soilSnapshot.zincStatus}</p>
          </div>
          <div className="p-3.5">
            <p className="text-[11px] font-medium text-ink-muted">Mandi Modal Price</p>
            <p className="mt-0.5 text-sm font-semibold text-ink">
              {formatCurrencyInr(session.marketSnapshot.modalPriceInrPerQuintal)}/qtl
            </p>
            <p className="text-[10px] text-ink-muted">{session.marketSnapshot.mandiName}</p>
          </div>
          <div className="p-3.5">
            <p className="text-[11px] font-medium text-ink-muted">Est. Input Cost</p>
            <p className="mt-0.5 text-sm font-semibold text-ink">
              {formatCostPerArea(adv.economics.estimatedInputCostInrPerAcre, unitSystem)}
            </p>
            <p className="text-[10px] text-ink-muted">
              Total ≈ {formatCurrencyInr(adv.economics.estimatedInputCostInrPerAcre * areaAcres)}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex overflow-x-auto border-t border-line bg-surface-muted/60 px-2 no-print" role="tablist">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-3 text-xs font-semibold transition touch-target ${
                  active
                    ? "border-forest-700 text-forest-800 bg-surface"
                    : "border-transparent text-ink-secondary hover:text-ink hover:bg-surface/60"
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Content Panels */}
        <div className="p-5">
          {/* DIAGNOSIS TAB */}
          {activeTab === "diagnosis" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-line bg-canvas p-3.5 text-xs text-ink-secondary">
                <strong className="text-ink">Image & Input Quality: </strong>
                {adv.diagnosis.imageQualityAssessment}
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-forest-700">
                  Differential Assessment
                </h3>
                {adv.diagnosis.differentials.map((diff, idx) => (
                  <div key={idx} className="rounded-xl border border-line bg-surface p-3.5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">{diff.condition}</p>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-medium uppercase text-ink-secondary">
                          {diff.category.replace("_", " ")}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            diff.likelihood === "primary"
                              ? "bg-forest-100 text-forest-800"
                              : diff.likelihood === "possible"
                              ? "bg-harvest-100 text-harvest-700"
                              : "bg-surface-muted text-ink-muted"
                          }`}
                        >
                          {diff.likelihood}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-ink-secondary leading-relaxed">{diff.rationale}</p>
                    <p className="rounded-lg bg-forest-50/70 px-2.5 py-1.5 text-xs text-forest-800">
                      <strong>Field Check: </strong>
                      {diff.fieldCheck}
                    </p>
                  </div>
                ))}
              </div>

              {warningFlags.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-harvest-700">
                    Active Safety & Agronomic Flags ({warningFlags.length})
                  </h3>
                  {warningFlags.map((flag) => (
                    <div key={flag.code} className="rounded-xl border border-harvest-200 bg-harvest-50/70 p-3 text-xs text-harvest-700">
                      <p className="font-semibold">{flag.message}</p>
                      <p className="mt-0.5 text-ink-secondary">Rule: {flag.ruleSource} · {flag.actionTaken}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ACTION PLAN & CHECKLIST TAB */}
          {activeTab === "schedule" && (
            <div className="space-y-5">
              {/* Interactive Checklist Progress */}
              <div className="rounded-xl border border-line bg-canvas p-4">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="font-semibold text-ink">{messages.output.checklistProgress}</span>
                  <span className="font-semibold text-forest-700">{completedCount}/{adv.checklist.length} ({progressPct}%)</span>
                </div>
                <div className="h-2 w-full rounded-full bg-line overflow-hidden">
                  <div
                    className="h-full rounded-full bg-forest-600 transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="mt-3 space-y-2">
                  {adv.checklist.map((item) => {
                    const done = Boolean(checklistState[item.id]);
                    return (
                      <label
                        key={item.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition touch-target ${
                          done
                            ? "border-forest-200 bg-forest-50/70"
                            : "border-line bg-surface hover:bg-surface-muted/40"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => toggleChecklist(item.id)}
                          className="mt-0.5 h-4 w-4 rounded border-line text-forest-700"
                        />
                        <div className="min-w-0 flex-1">
                          <p className={`text-xs font-semibold ${done ? "line-through text-forest-700" : "text-ink"}`}>
                            {item.label}
                          </p>
                          <p className="mt-0.5 text-[11px] text-ink-secondary">{item.detail}</p>
                        </div>
                        <span className="shrink-0 rounded-full bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-ink-secondary">
                          {item.horizon === "immediate_24_72h"
                            ? "24–72h"
                            : item.horizon === "short_term_7_14d"
                            ? "7–14d"
                            : "Season"}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Phased Schedule Cards */}
              <div className="space-y-2.5">
                {adv.schedule.map((step, i) => (
                  <div key={i} className="flex items-start gap-3 rounded-xl border border-line bg-surface p-3.5">
                    <span
                      className={`mt-0.5 shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                        step.horizon === "immediate_24_72h"
                          ? "bg-terracotta-100 text-terracotta-700"
                          : step.horizon === "short_term_7_14d"
                          ? "bg-harvest-100 text-harvest-700"
                          : "bg-forest-100 text-forest-800"
                      }`}
                    >
                      {step.horizon === "immediate_24_72h"
                        ? "24–72h"
                        : step.horizon === "short_term_7_14d"
                        ? "7–14d"
                        : "Season"}
                    </span>
                    <div>
                      <p className="text-xs font-semibold text-ink">{step.title}</p>
                      <p className="mt-0.5 text-xs text-ink-secondary leading-relaxed">{step.action}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* IRRIGATION & ET0 TAB */}
          {activeTab === "irrigation" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="rounded-xl border border-line bg-canvas p-3.5">
                  <p className="text-[11px] text-ink-muted">Status</p>
                  <p className="mt-1 text-sm font-semibold text-forest-800">{adv.irrigationPlan.status}</p>
                </div>
                <div className="rounded-xl border border-line bg-canvas p-3.5">
                  <p className="text-[11px] text-ink-muted">Recommended Depth</p>
                  <p className="mt-1 text-sm font-semibold text-ink">{adv.irrigationPlan.recommendedDepthMm} mm / event</p>
                </div>
                <div className="rounded-xl border border-line bg-canvas p-3.5">
                  <p className="text-[11px] text-ink-muted">Interval</p>
                  <p className="mt-1 text-sm font-semibold text-ink">Every {adv.irrigationPlan.frequencyDays} days</p>
                </div>
              </div>

              <WeatherEtChart weather={session.weatherSnapshot} />

              <div className="rounded-xl border border-line bg-surface p-4 space-y-2 text-xs text-ink-secondary">
                <p><strong className="text-ink">Next Window: </strong>{adv.irrigationPlan.nextIrrigationWindow}</p>
                <p><strong className="text-ink">Spray Window: </strong>{session.weatherSnapshot.sprayWindowAdvice}</p>
                <p><strong className="text-ink">Method Guidance: </strong>{adv.irrigationPlan.methodNotes}</p>
                <p><strong className="text-ink">Rain Adjustment: </strong>{adv.irrigationPlan.rainAdjustment}</p>
                {adv.irrigationPlan.drainageWarning && (
                  <p className="rounded-lg bg-harvest-50 p-2.5 font-medium text-harvest-700">
                    ⚠ {adv.irrigationPlan.drainageWarning}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* NUTRIENTS TAB */}
          {activeTab === "nutrients" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-forest-100 bg-forest-50/70 p-3.5 text-xs text-forest-800 space-y-1">
                <p><strong>Soil Baseline: </strong>{adv.nutrientPlan.soilPhNote}</p>
                <p><strong>Organic Foundation: </strong>{adv.nutrientPlan.organicFoundation}</p>
              </div>

              <div className="space-y-2.5">
                {adv.nutrientPlan.items.map((n, idx) => (
                  <div key={idx} className="rounded-xl border border-line bg-surface p-3.5 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-ink">{n.nutrient}</p>
                        <p className="text-[11px] text-ink-muted">{n.sourceMineral}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-forest-700">{formatDose(n.doseKgPerAcre, unitSystem)}</p>
                        <p className="text-[10px] text-ink-muted">{formatTotalDose(n.doseKgPerAcre, areaAcres, unitSystem)}</p>
                      </div>
                    </div>
                    <p className="text-xs text-ink-secondary"><strong className="text-ink">Timing: </strong>{n.timing}</p>
                    <p className="text-xs text-ink-secondary"><strong className="text-ink">Organic Alternative: </strong>{n.organicAlternative}</p>
                    <p className="text-xs text-ink-secondary"><strong className="text-ink">Split Note: </strong>{n.splitGuidance}</p>
                    {n.guardrailNote && (
                      <p className="rounded-lg bg-harvest-50 px-2.5 py-1 text-[11px] font-medium text-harvest-700">
                        Guardrail: {n.guardrailNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* IPM & SAFETY TAB */}
          {activeTab === "ipm" && (
            <div className="space-y-4">
              <div className="rounded-xl border border-line bg-canvas p-3 text-xs text-ink-secondary">
                <strong className="text-ink">IPM Hierarchy: </strong>{adv.ipmPlan.principle}
              </div>

              <div className="space-y-3">
                {adv.ipmPlan.steps.map((step, i) => (
                  <div
                    key={i}
                    className={`rounded-xl border p-4 space-y-2 ${
                      step.blockedByGuardrail
                        ? "border-terracotta-500 bg-terracotta-50"
                        : step.tier === "cultural"
                        ? "border-forest-200 bg-forest-50/40"
                        : step.tier === "biological"
                        ? "border-harvest-200 bg-harvest-50/40"
                        : "border-line bg-surface"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-surface px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider border border-line text-ink">
                        {i + 1}. {step.tier}
                      </span>
                      {step.phiDays !== null && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            step.phiDays === 0
                              ? "bg-forest-100 text-forest-800"
                              : "bg-terracotta-100 text-terracotta-700"
                          }`}
                        >
                          PHI: {step.phiDays} days
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-semibold text-ink">{step.intervention}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-ink-secondary">
                      <p><strong className="text-ink">Target: </strong>{step.target}</p>
                      <p><strong className="text-ink">Dosage: </strong>{step.dosageText}</p>
                      {step.activeIngredientClass && (
                        <p><strong className="text-ink">AI Class: </strong>{step.activeIngredientClass}</p>
                      )}
                      <p><strong className="text-ink">Window: </strong>{step.timingWindow}</p>
                    </div>
                    {step.ppeRequired.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[10px] font-semibold uppercase text-ink-muted">PPE:</span>
                        {step.ppeRequired.map((p) => (
                          <span key={p} className="rounded-md bg-surface px-2 py-0.5 text-[10px] border border-line text-ink-secondary">
                            {p}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SOURCES, ECONOMICS & ESCALATION TAB */}
          {activeTab === "sources" && (
            <div className="space-y-4">
              {/* Economics Card */}
              <div className="rounded-xl border border-line bg-canvas p-4 space-y-2">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-forest-700">
                  <TrendingUp className="h-3.5 w-3.5" /> Cost / Benefit & Market Context
                </h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <p className="text-ink-muted">Est. Input Cost</p>
                    <p className="font-semibold text-ink">{formatCostPerArea(adv.economics.estimatedInputCostInrPerAcre, unitSystem)}</p>
                  </div>
                  <div>
                    <p className="text-ink-muted">Yield Protection</p>
                    <p className="font-semibold text-forest-700">{adv.economics.estimatedYieldProtectionPct}</p>
                  </div>
                </div>
                <p className="text-xs text-ink-secondary leading-relaxed">{adv.economics.tradeoffNote}</p>
              </div>

              {/* Expandable RAG Citations Drawer */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-forest-700">
                  Grounded Agronomic Citations ({adv.citations.length})
                </h3>
                {adv.citations.map((c) => {
                  const open = openCitationId === c.docId;
                  return (
                    <div key={c.docId} className="rounded-xl border border-line bg-surface overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setOpenCitationId(open ? null : c.docId)}
                        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-canvas transition"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-ink">{c.title}</p>
                          <p className="text-[11px] text-ink-muted">
                            {c.sourceAgency} · {c.effectiveYear} · Match {Math.round(c.similarityScore * 100)}%
                          </p>
                        </div>
                        {open ? <ChevronUp className="h-4 w-4 shrink-0 text-ink-muted" /> : <ChevronDown className="h-4 w-4 shrink-0 text-ink-muted" />}
                      </button>
                      {open && (
                        <div className="border-t border-line bg-canvas px-4 py-3 text-xs text-ink-secondary leading-relaxed">
                          <p>{c.snippet}</p>
                          <p className="mt-2 font-mono text-[10px] text-ink-muted">docId: {c.docId} · crop: {c.crop} · region: {c.region}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Local Extension Escalation Card */}
              <div className="rounded-xl border border-harvest-200 bg-harvest-50/70 p-4 text-xs space-y-1">
                <p className="font-semibold text-harvest-700 flex items-center gap-1.5">
                  <PhoneCall className="h-3.5 w-3.5" /> Local Extension Escalation
                </p>
                <p className="text-ink"><strong>Contact: </strong>{adv.escalation.localContact}</p>
                <p className="text-ink-secondary"><strong>Trigger: </strong>{adv.escalation.triggerReason}</p>
                <p className="text-ink-secondary"><strong>Sample Tip: </strong>{adv.escalation.sampleCollectionTip}</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Farmer Field Feedback Panel */}
      <div className="rounded-2xl border border-line bg-surface p-5 shadow-card no-print">
        <h3 className="font-display text-base font-semibold text-ink mb-3">
          {messages.output.feedbackTitle}
        </h3>
        {feedbackDone ? (
          <div className="flex items-center gap-2 rounded-xl bg-forest-50 border border-forest-200 px-4 py-3 text-xs font-medium text-forest-800">
            <CheckCircle2 className="h-4 w-4" />
            {messages.output.feedbackSaved}
          </div>
        ) : (
          <form onSubmit={handleFeedbackSubmit} className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {(["applied", "partial", "skipped", "issue"] as OutcomeStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setOutcomeStatus(st)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium capitalize transition touch-target sm:min-h-[34px] ${
                    outcomeStatus === st
                      ? "border-forest-700 bg-forest-700 text-white"
                      : "border-line bg-canvas text-ink-secondary hover:bg-forest-50"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`Rate ${star} stars`}
                  onClick={() => setRating(star)}
                  className="p-1"
                >
                  <Star
                    className={`h-5 w-5 ${
                      star <= rating ? "fill-harvest-500 text-harvest-500" : "text-line-strong"
                    }`}
                  />
                </button>
              ))}
              <span className="ml-2 text-xs text-ink-muted">{rating}/5</span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Share field outcome notes (e.g. leaves turned green in 6 days)…"
                className="flex-1 touch-target rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
              />
              <button
                type="submit"
                disabled={feedbackSaving}
                className="touch-target rounded-xl bg-forest-700 px-4 py-2 text-xs font-semibold text-white hover:bg-forest-800 disabled:opacity-60"
              >
                {feedbackSaving ? "Saving…" : messages.output.feedbackSubmit}
              </button>
            </div>
            {feedbackErr && <p className="text-xs text-terracotta-600">{feedbackErr}</p>}
          </form>
        )}

        {detail.feedbacks.length > 0 && (
          <div className="mt-3 space-y-1.5 border-t border-line pt-3">
            {detail.feedbacks.map((fb) => (
              <div key={fb.id} className="flex items-center justify-between text-xs text-ink-secondary">
                <span>
                  <strong className="capitalize text-ink">{fb.outcomeStatus}</strong> ({fb.rating}/5)
                  {fb.notes ? ` — ${fb.notes}` : ""}
                </span>
                <span className="text-[10px] text-ink-muted">{formatRelativeFreshness(fb.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
