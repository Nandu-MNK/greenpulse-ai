"use client";

import React, { useState } from "react";
import {
  Camera,
  Check,
  Loader2,
  MapPin,
  RotateCcw,
  Sliders,
  Sprout,
  Trash2,
  AlertTriangle,
  WifiOff,
  Save,
} from "lucide-react";
import {
  CROPS,
  CROP_STAGES,
  IRRIGATION_TYPES,
  REGION_PRESETS,
  SEASONS,
  SOIL_TYPES,
  SUPPORTED_LANGUAGES,
  SYMPTOMS,
  type AdvisoryTone,
  type CropStage,
  type IrrigationType,
  type SeasonType,
  type SoilType,
  type SupportedLang,
  type SymptomKey,
  type UnitSystem,
} from "@/lib/domain/types";
import type { AdvisoryRequestInput, UploadedImageMeta } from "@/lib/domain/schemas";
import { formatBytes } from "@/lib/domain/units";
import { compressCropImage } from "@/lib/image-compress";
import type { Messages } from "@/i18n";
import { PinDropMap } from "./PinDropMap";

interface AdvisoryFormProps {
  value: AdvisoryRequestInput;
  onChange: (next: AdvisoryRequestInput) => void;
  onSubmit: () => void;
  onReset: () => void;
  isSubmitting: boolean;
  validationErrors: Record<string, string>;
  draftSavedAt: string | null;
  messages: Messages;
}

export function AdvisoryForm({
  value,
  onChange,
  onSubmit,
  onReset,
  isSubmitting,
  validationErrors,
  draftSavedAt,
  messages,
}: AdvisoryFormProps) {
  const [compressing, setCompressing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showMap, setShowMap] = useState(false);

  const set = <K extends keyof AdvisoryRequestInput>(key: K, val: AdvisoryRequestInput[K]) => {
    onChange({ ...value, [key]: val });
  };

  const toggleSymptom = (sym: SymptomKey) => {
    const exists = value.symptoms.includes(sym);
    const next = exists
      ? value.symptoms.filter((s) => s !== sym)
      : [...value.symptoms, sym];
    set("symptoms", next);
  };

  const handlePresetRegion = (presetId: string) => {
    const preset = REGION_PRESETS.find((r) => r.id === presetId);
    if (!preset) return;
    onChange({
      ...value,
      state: preset.state,
      district: preset.district,
      village: preset.village,
      lat: preset.lat,
      lng: preset.lng,
      soilType: preset.defaultSoil,
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setUploadError(null);
    setCompressing(true);
    try {
      const added: UploadedImageMeta[] = [];
      for (const f of files.slice(0, Math.max(0, 4 - value.images.length))) {
        const meta = await compressCropImage(f);
        added.push(meta);
      }
      set("images", [...value.images, ...added]);
    } catch (err) {
      setUploadError((err as Error).message || "Image processing failed.");
    } finally {
      setCompressing(false);
      e.target.value = "";
    }
  };

  const removeImage = (id: string) => {
    set("images", value.images.filter((i) => i.id !== id));
  };

  const areaUnitLabel = value.unitSystem === "metric" ? "ha (stored in ac)" : "acres";

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="rounded-2xl border border-line bg-surface shadow-card overflow-hidden no-print"
      noValidate
    >
      {/* Card Header */}
      <div className="border-b border-line bg-gradient-to-br from-forest-50/80 to-canvas px-5 py-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-forest-800">
              {messages.form.title}
            </h2>
            <p className="mt-0.5 text-xs text-ink-secondary">{messages.form.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface-muted transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {messages.form.resetForm}
          </button>
        </div>
        {draftSavedAt && (
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-0.5 text-[11px] font-medium text-forest-700 border border-forest-100">
            <Save className="h-3 w-3" />
            {messages.form.draftSaved} · {new Date(draftSavedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </div>
        )}
      </div>

      <div className="divide-y divide-line">
        {/* Section 1: Location & Context */}
        <section className="p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-forest-700">
              <MapPin className="h-3.5 w-3.5" />
              {messages.form.locationSection}
            </h3>
            <button
              type="button"
              onClick={() => setShowMap((s) => !s)}
              className="text-xs font-medium text-forest-600 underline underline-offset-2 hover:text-forest-800"
            >
              {showMap ? "Hide Map" : "Pin-Drop Map"}
            </button>
          </div>

          {/* Preset region selector */}
          <div>
            <label htmlFor="presetRegion" className="block text-xs font-medium text-ink-secondary mb-1">
              {messages.form.presetDistrict}
            </label>
            <select
              id="presetRegion"
              onChange={(e) => handlePresetRegion(e.target.value)}
              defaultValue=""
              className="w-full touch-target rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-forest-500"
            >
              <option value="">Choose a quick region preset…</option>
              {REGION_PRESETS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.village}, {r.district} — {r.state} ({r.agroZone})
                </option>
              ))}
            </select>
          </div>

          {showMap && (
            <PinDropMap
              lat={value.lat}
              lng={value.lng}
              onChange={({ lat, lng, preset }) => {
                if (preset) {
                  onChange({
                    ...value,
                    lat,
                    lng,
                    state: preset.state,
                    district: preset.district,
                    village: preset.village,
                    soilType: preset.defaultSoil,
                  });
                } else {
                  onChange({ ...value, lat, lng });
                }
              }}
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="state" className="block text-xs font-medium text-ink-secondary mb-1">
                {messages.form.state} *
              </label>
              <input
                id="state"
                type="text"
                value={value.state}
                onChange={(e) => set("state", e.target.value)}
                className="w-full touch-target rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-forest-500"
                placeholder="Andhra Pradesh"
              />
              {validationErrors.state && <p className="mt-1 text-xs text-terracotta-600">{validationErrors.state}</p>}
            </div>

            <div>
              <label htmlFor="district" className="block text-xs font-medium text-ink-secondary mb-1">
                {messages.form.district} *
              </label>
              <input
                id="district"
                type="text"
                value={value.district}
                onChange={(e) => set("district", e.target.value)}
                className="w-full touch-target rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-forest-500"
                placeholder="Visakhapatnam"
              />
              {validationErrors.district && <p className="mt-1 text-xs text-terracotta-600">{validationErrors.district}</p>}
            </div>

            <div>
              <label htmlFor="village" className="block text-xs font-medium text-ink-secondary mb-1">
                {messages.form.village}
              </label>
              <input
                id="village"
                type="text"
                value={value.village ?? ""}
                onChange={(e) => set("village", e.target.value)}
                className="w-full touch-target rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-forest-500"
                placeholder="Sontyam"
              />
            </div>

            <div>
              <label htmlFor="areaAcres" className="block text-xs font-medium text-ink-secondary mb-1">
                {messages.form.area} ({areaUnitLabel}) *
              </label>
              <input
                id="areaAcres"
                type="number"
                step="0.1"
                min="0.1"
                value={
                  value.unitSystem === "metric"
                    ? Number((value.areaAcres / 2.47105).toFixed(2))
                    : value.areaAcres
                }
                onChange={(e) => {
                  const num = parseFloat(e.target.value) || 0;
                  set(
                    "areaAcres",
                    value.unitSystem === "metric" ? Number((num * 2.47105).toFixed(2)) : num
                  );
                }}
                className="w-full touch-target rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-forest-500"
              />
              {validationErrors.areaAcres && <p className="mt-1 text-xs text-terracotta-600">{validationErrors.areaAcres}</p>}
            </div>

            <div>
              <label htmlFor="soilType" className="block text-xs font-medium text-ink-secondary mb-1">
                {messages.form.soilType}
              </label>
              <select
                id="soilType"
                value={value.soilType}
                onChange={(e) => set("soilType", e.target.value as SoilType)}
                className="w-full touch-target rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-forest-500"
              >
                {SOIL_TYPES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label} (~pH {s.typicalPh})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="soilPh" className="block text-xs font-medium text-ink-secondary mb-1">
                {messages.form.soilPh}
              </label>
              <input
                id="soilPh"
                type="number"
                step="0.1"
                min="3.5"
                max="10.5"
                value={value.soilPh ?? ""}
                placeholder="e.g. 6.5"
                onChange={(e) =>
                  set("soilPh", e.target.value ? parseFloat(e.target.value) : undefined)
                }
                className="w-full touch-target rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-forest-500"
              />
            </div>

            <div>
              <label htmlFor="irrigationType" className="block text-xs font-medium text-ink-secondary mb-1">
                {messages.form.irrigation}
              </label>
              <select
                id="irrigationType"
                value={value.irrigationType}
                onChange={(e) => set("irrigationType", e.target.value as IrrigationType)}
                className="w-full touch-target rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-forest-500"
              >
                {IRRIGATION_TYPES.map((ir) => (
                  <option key={ir.value} value={ir.value}>
                    {ir.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="season" className="block text-xs font-medium text-ink-secondary mb-1">
                {messages.form.season}
              </label>
              <select
                id="season"
                value={value.season}
                onChange={(e) => set("season", e.target.value as SeasonType)}
                className="w-full touch-target rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-forest-500"
              >
                {SEASONS.map((se) => (
                  <option key={se.value} value={se.value}>
                    {se.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Section 2: Crop & Threats */}
        <section className="p-5 space-y-3.5">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-forest-700">
            <Sprout className="h-3.5 w-3.5" />
            {messages.form.cropSection}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cropName" className="block text-xs font-medium text-ink-secondary mb-1">
                {messages.form.primaryCrop} *
              </label>
              <select
                id="cropName"
                value={value.cropName}
                onChange={(e) => set("cropName", e.target.value)}
                className="w-full touch-target rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-forest-500"
              >
                {CROPS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="growthStage" className="block text-xs font-medium text-ink-secondary mb-1">
                {messages.form.cropStage}
              </label>
              <select
                id="growthStage"
                value={value.growthStage}
                onChange={(e) => set("growthStage", e.target.value as CropStage)}
                className="w-full touch-target rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-forest-500"
              >
                {CROP_STAGES.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="intercropHistory" className="block text-xs font-medium text-ink-secondary mb-1">
              {messages.form.intercropHistory}
            </label>
            <input
              id="intercropHistory"
              type="text"
              value={value.intercropHistory ?? ""}
              onChange={(e) => set("intercropHistory", e.target.value)}
              placeholder="e.g. Black gram in Rabi 2025, maize border"
              className="w-full touch-target rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-forest-500"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-ink-secondary mb-2">
              {messages.form.symptoms} ({value.symptoms.length} selected)
            </span>
            <div className="flex flex-wrap gap-2">
              {SYMPTOMS.map((sym) => {
                const selected = value.symptoms.includes(sym.value);
                return (
                  <button
                    key={sym.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleSymptom(sym.value)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-medium transition touch-target sm:min-h-[34px] sm:py-1.5 ${
                      selected
                        ? "border-forest-600 bg-forest-700 text-white shadow-sm"
                        : "border-line bg-canvas text-ink-secondary hover:border-forest-300 hover:bg-forest-50"
                    }`}
                  >
                    {selected && <Check className="h-3 w-3" />}
                    {sym.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="customNotes" className="block text-xs font-medium text-ink-secondary mb-1">
              {messages.form.notes}
            </label>
            <textarea
              id="customNotes"
              rows={2}
              value={value.customNotes ?? ""}
              onChange={(e) => set("customNotes", e.target.value)}
              placeholder="Describe field pattern, pest counts, or recent sprays…"
              className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink focus:border-forest-500"
            />
          </div>
        </section>

        {/* Section 3: Leaf / Soil Photo Upload with Client Compression */}
        <section className="p-5 space-y-3">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-forest-700">
            <Camera className="h-3.5 w-3.5" />
            {messages.form.photoSection}
          </h3>
          <p className="text-xs text-ink-secondary">{messages.form.photoHint}</p>

          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line-strong bg-canvas px-4 py-4 text-sm font-medium text-forest-700 hover:border-forest-500 hover:bg-forest-50/60 transition touch-target">
            {compressing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Compressing & checking sharpness…
              </>
            ) : (
              <>
                <Camera className="h-4 w-4" /> Attach Leaf or Soil Photo (JPG/PNG/WebP)
              </>
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={compressing || value.images.length >= 4}
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          {uploadError && (
            <p className="flex items-center gap-1.5 text-xs text-terracotta-600">
              <AlertTriangle className="h-3.5 w-3.5" /> {uploadError}
            </p>
          )}

          {value.images.length > 0 && (
            <div className="space-y-2">
              {value.images.map((img) => {
                const savings = Math.max(
                  0,
                  Math.round((1 - img.compressedBytes / Math.max(1, img.originalBytes)) * 100)
                );
                const isBlurry = typeof img.blurScore === "number" && img.blurScore < 0.35;
                return (
                  <div
                    key={img.id}
                    className="flex items-center gap-3 rounded-xl border border-line bg-canvas p-2.5"
                  >
                    {img.dataUrlPreview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={img.dataUrlPreview}
                        alt={img.filename}
                        className="h-12 w-12 rounded-lg object-cover border border-line"
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-forest-50 text-forest-700">
                        <Camera className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-ink">{img.filename}</p>
                      <p className="text-[11px] text-ink-secondary">
                        {formatBytes(img.originalBytes)} → {formatBytes(img.compressedBytes)} ({savings}% saved) · {img.width}×{img.height}
                      </p>
                      {isBlurry && (
                        <p className="text-[11px] font-medium text-terracotta-600">
                          Low clarity detected (score {img.blurScore}) — advisory will note uncertainty
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeImage(img.id)}
                      aria-label={`Remove ${img.filename}`}
                      className="rounded-lg p-2 text-ink-muted hover:bg-terracotta-50 hover:text-terracotta-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 4: Preferences */}
        <section className="p-5 space-y-3">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-forest-700">
            <Sliders className="h-3.5 w-3.5" />
            {messages.form.prefsSection}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="prefLang" className="block text-xs font-medium text-ink-secondary mb-1">
                {messages.form.language}
              </label>
              <select
                id="prefLang"
                value={value.preferredLang}
                onChange={(e) => set("preferredLang", e.target.value as SupportedLang)}
                className="w-full touch-target rounded-xl border border-line bg-surface px-3 text-sm text-ink"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeLabel} ({l.label})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prefTone" className="block text-xs font-medium text-ink-secondary mb-1">
                {messages.form.tone}
              </label>
              <select
                id="prefTone"
                value={value.advisoryTone}
                onChange={(e) => set("advisoryTone", e.target.value as AdvisoryTone)}
                className="w-full touch-target rounded-xl border border-line bg-surface px-3 text-sm text-ink"
              >
                <option value="concise">{messages.form.toneConcise}</option>
                <option value="detailed">{messages.form.toneDetailed}</option>
              </select>
            </div>

            <div>
              <label htmlFor="prefUnit" className="block text-xs font-medium text-ink-secondary mb-1">
                {messages.form.unitSystem}
              </label>
              <select
                id="prefUnit"
                value={value.unitSystem}
                onChange={(e) => set("unitSystem", e.target.value as UnitSystem)}
                className="w-full touch-target rounded-xl border border-line bg-surface px-3 text-sm text-ink"
              >
                <option value="local">{messages.form.unitLocal}</option>
                <option value="metric">{messages.form.unitMetric}</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 pt-1 text-xs text-ink-secondary cursor-pointer">
            <input
              type="checkbox"
              checked={value.offlineCache}
              onChange={(e) => set("offlineCache", e.target.checked)}
              className="h-4 w-4 rounded border-line text-forest-700 focus:ring-forest-500"
            />
            <WifiOff className="h-3.5 w-3.5 text-forest-600" />
            <span>{messages.form.offlineToggle}</span>
          </label>
        </section>
      </div>

      {/* Sticky Submit Footer */}
      <div className="border-t border-line bg-canvas/90 px-5 py-4">
        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full touch-target items-center justify-center gap-2 rounded-xl bg-forest-700 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-forest-800 disabled:opacity-60 transition"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              {messages.form.submitting}
            </>
          ) : (
            <>
              <Sprout className="h-4 w-4" />
              {messages.form.submit}
            </>
          )}
        </button>
      </div>
    </form>
  );
}
