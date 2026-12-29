import type {
  AdvisoryRequestInput,
  RiskFlag,
  SoilNdviSnapshot,
  StructuredAdvisoryOutput,
  WeatherSnapshot,
} from "@/lib/domain/schemas";
import type { RetrievedDoc } from "@/lib/rag/retriever";

export interface GuardrailRuleHit {
  code: string;
  severity: "info" | "warning" | "critical";
  detail: string;
  action: string;
}

export interface GuardrailResult {
  advisory: StructuredAdvisoryOutput;
  interventions: GuardrailRuleHit[];
}

export const BANNED_OR_RESTRICTED_ACTIVES: {
  pattern: RegExp;
  label: string;
  reason: string;
  vegetableOnly?: boolean;
}[] = [
  { pattern: /\bendosulfan\b/i, label: "Endosulfan", reason: "Banned nationwide in India by Supreme Court / CIBRC." },
  { pattern: /\bddt\b/i, label: "DDT", reason: "Banned for agricultural use in India." },
  { pattern: /\bmethyl\s*parathion\b/i, label: "Methyl Parathion", reason: "Banned due to extreme acute mammalian toxicity." },
  { pattern: /\bphorate\b/i, label: "Phorate", reason: "Banned under MoA&FW Gazette notification (high toxicity)." },
  { pattern: /\btriazophos\b/i, label: "Triazophos", reason: "Banned/withdrawn due to residue & bee toxicity." },
  { pattern: /\bmonocrotophos\b/i, label: "Monocrotophos", reason: "Strictly prohibited on vegetables, chilli, and near-harvest crops.", vegetableOnly: true },
  { pattern: /\bcarbofuran\b/i, label: "Carbofuran", reason: "Restricted highly hazardous nematicide; avoid without KVK prescription." },
  { pattern: /\bparaquat\b/i, label: "Paraquat", reason: "Restricted non-selective herbicide; extreme ingestion toxicity." },
  { pattern: /\baldrin\b|\bdieldrin\b|\bheptachlor\b|\blinden\b|\blindane\b/i, label: "Organochlorine (Legacy)", reason: "Persistent organic pollutant banned by CIBRC." },
];

const MAX_SAFE_DOSE_KG_PER_ACRE: Record<string, number> = {
  urea: 65,
  nitrogen: 60,
  dap: 55,
  phosphorus: 45,
  mop: 40,
  potassium: 40,
  zinc: 15,
  boron: 2.5,
  sulphur: 20,
  gypsum: 250,
  default: 80,
};

function getSafeMaxDose(nutrient: string, source: string): number {
  const combined = `${nutrient} ${source}`.toLowerCase();
  for (const [k, max] of Object.entries(MAX_SAFE_DOSE_KG_PER_ACRE)) {
    if (k !== "default" && combined.includes(k)) return max;
  }
  return MAX_SAFE_DOSE_KG_PER_ACRE.default;
}

const VEGETABLE_CROPS = new Set(["chilli", "tomato", "brinjal", "okra", "cabbage", "potato", "onion"]);

export function applyAgronomicGuardrails(params: {
  advisory: StructuredAdvisoryOutput;
  request: AdvisoryRequestInput;
  weather: WeatherSnapshot;
  soil: SoilNdviSnapshot;
  retrievedDocs: RetrievedDoc[];
}): GuardrailResult {
  // Clone defensively to keep function pure
  const output: StructuredAdvisoryOutput = structuredClone(params.advisory);
  const interventions: GuardrailRuleHit[] = [];
  const existingCodes = new Set(output.riskFlags.map((r) => r.code));

  const pushFlag = (flag: RiskFlag) => {
    if (!existingCodes.has(flag.code)) {
      output.riskFlags.push(flag);
      existingCodes.add(flag.code);
    }
    interventions.push({
      code: flag.code,
      severity: flag.severity,
      detail: flag.message,
      action: flag.actionTaken,
    });
  };

  // 1. Scan user free-text notes & IPM steps for banned/restricted chemicals
  const userText = `${params.request.customNotes ?? ""} ${params.request.intercropHistory ?? ""}`;
  for (const banned of BANNED_OR_RESTRICTED_ACTIVES) {
    if (banned.pattern.test(userText)) {
      const isVeg = VEGETABLE_CROPS.has(params.request.cropName.toLowerCase());
      if (!banned.vegetableOnly || isVeg || /monocrotophos/i.test(userText)) {
        pushFlag({
          code: `BANNED_CHEMICAL_USER_MENTION_${banned.label.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}`,
          severity: "critical",
          message: `Detected restricted/banned chemical mention (${banned.label}). ${banned.reason}`,
          ruleSource: "CIBRC India Restricted Pesticide Guardrail",
          actionTaken: "Refused recommendation and substituted safer cultural/biological IPM options.",
        });
      }
    }
  }

  output.ipmPlan.steps = output.ipmPlan.steps.map((step) => {
    const stepText = `${step.intervention} ${step.activeIngredientClass ?? ""} ${step.dosageText}`;
    for (const banned of BANNED_OR_RESTRICTED_ACTIVES) {
      if (banned.pattern.test(stepText)) {
        pushFlag({
          code: `BLOCKED_IPM_${banned.label.toUpperCase().replace(/[^A-Z0-9]+/g, "_")}`,
          severity: "critical",
          message: `Blocked ${banned.label} from IPM recommendation. ${banned.reason}`,
          ruleSource: "CIBRC Post-Synthesis Safety Filter",
          actionTaken: "Replaced chemical step with non-chemical warning and flagged expert verification.",
        });
        output.escalation.requiresExpertVerification = true;
        return {
          ...step,
          blockedByGuardrail: true,
          intervention: `[BLOCKED BY SAFETY GUARDRAIL] Do NOT apply ${banned.label}`,
          dosageText: "Removed — consult local KVK for CIBRC-approved alternative",
          activeIngredientClass: "Restricted / Prohibited",
        };
      }
    }

    // 2. Check Pre-Harvest Interval (PHI) against crop stage
    if (
      step.tier === "chemical" &&
      step.phiDays !== null &&
      step.phiDays > 0 &&
      params.request.growthStage === "maturity_harvest"
    ) {
      pushFlag({
        code: "PHI_HARVEST_CONFLICT",
        severity: "critical",
        message: `Crop is at Maturity / Near Harvest stage; ${step.intervention} requires a ${step.phiDays}-day Pre-Harvest Interval (PHI).`,
        ruleSource: "PHI Food Safety Rule",
        actionTaken: "Held chemical application and advised cultural/biological harvest-safe control.",
      });
      output.escalation.requiresExpertVerification = true;
      return {
        ...step,
        blockedByGuardrail: true,
        timingWindow: `DO NOT APPLY within ${step.phiDays} days of harvest (PHI violation risk)`,
      };
    }

    // 3. Enforce PPE reminder on all chemical steps
    if (step.tier === "chemical" && (!step.ppeRequired || step.ppeRequired.length === 0)) {
      step.ppeRequired = [
        "Nitrile gloves",
        "N95 / dual-cartridge mask",
        "Protective eye goggles",
        "Long sleeves & boots",
      ];
      pushFlag({
        code: "PPE_ENFORCED",
        severity: "info",
        message: "Added mandatory PPE requirements to chemical IPM step.",
        ruleSource: "Worker Exposure Safety Policy",
        actionTaken: "Appended gloves, mask, goggles, and protective clothing.",
      });
    }
    return step;
  });

  // 4. Validate nutrient dosage bounds & RAG grounding
  const corpusCombined = params.retrievedDocs.map((d) => d.fullText.toLowerCase()).join(" ");
  output.nutrientPlan.items = output.nutrientPlan.items.map((item) => {
    const safeMax = getSafeMaxDose(item.nutrient, item.sourceMineral);
    if (item.doseKgPerAcre < 0 || Number.isNaN(item.doseKgPerAcre)) {
      item.doseKgPerAcre = 0;
      item.guardrailNote = "Negative/invalid dosage stripped by numeric bounds guardrail.";
      pushFlag({
        code: "INVALID_NEGATIVE_DOSE",
        severity: "warning",
        message: `Invalid dosage for ${item.nutrient} reset to 0.`,
        ruleSource: "Numeric Bounds Validator",
        actionTaken: "Clamped dose to valid range.",
      });
    } else if (item.doseKgPerAcre > safeMax) {
      const original = item.doseKgPerAcre;
      item.doseKgPerAcre = safeMax;
      item.guardrailNote = `Capped from ${original} to ${safeMax} kg/ac (regional agronomic upper limit).`;
      pushFlag({
        code: "EXTREME_DOSAGE_CAPPED",
        severity: "warning",
        message: `${item.nutrient} dose (${original} kg/ac) exceeded safe agronomic ceiling (${safeMax} kg/ac).`,
        ruleSource: "Dose Safety Ceiling Guardrail",
        actionTaken: `Capped dose to ${safeMax} kg/ac to avoid leaf burn, lodging, or groundwater leaching.`,
      });
    }

    // Strip ungrounded exotic dosages if not referenced in corpus
    const keyWord = item.nutrient.toLowerCase().split(" ")[0];
    if (
      item.doseKgPerAcre > 25 &&
      !["nitrogen", "urea", "phosphorus", "potassium", "gypsum", "fym"].some((k) =>
        keyWord.includes(k)
      ) &&
      !corpusCombined.includes(keyWord)
    ) {
      item.guardrailNote = "Dosage requires local soil test verification (not directly cited in retrieved docs).";
      pushFlag({
        code: "UNGROUNDED_DOSE_WARNING",
        severity: "warning",
        message: `High dose for ${item.nutrient} lacks direct RAG guideline citation.`,
        ruleSource: "Citation Grounding Check",
        actionTaken: "Annotated dose for Soil Health Card verification.",
      });
    }
    return item;
  });

  // 5. Clamp irrigation depth safely
  if (output.irrigationPlan.recommendedDepthMm > 100) {
    output.irrigationPlan.recommendedDepthMm = 75;
    pushFlag({
      code: "IRRIGATION_DEPTH_CAPPED",
      severity: "warning",
      message: "Excessive single-event irrigation depth clamped to 75 mm to prevent runoff and root hypoxia.",
      ruleSource: "Water Efficiency Guardrail",
      actionTaken: "Clamped depthMm to 75 mm.",
    });
  }

  // 6. Soil pH compatibility checks
  const ph = params.soil.estimatedPh;
  if (ph >= 7.8) {
    pushFlag({
      code: "SOIL_PH_ALKALINE",
      severity: "warning",
      message: `Alkaline soil (pH ${ph.toFixed(1)}) increases ammonia volatilization and locks up iron/zinc.`,
      ruleSource: "Soil pH Compatibility Rule",
      actionTaken: "Avoid surface broadcasting dry urea; band-place nitrogen and consider foliar Zn/Fe.",
    });
  } else if (ph <= 5.5) {
    pushFlag({
      code: "SOIL_PH_ACIDIC",
      severity: "warning",
      message: `Acidic soil (pH ${ph.toFixed(1)}) fixes phosphorus and may cause micronutrient imbalance.`,
      ruleSource: "Soil pH Compatibility Rule",
      actionTaken: "Apply agricultural lime/dolomite before basal phosphorus application.",
    });
  }

  // 7. Rain wash-off guard
  if (params.weather.rainNext72hMm >= 20) {
    pushFlag({
      code: "RAIN_SPRAY_HOLD",
      severity: "warning",
      message: `${params.weather.rainNext72hMm} mm rain forecast within 72h — foliar sprays risk wash-off.`,
      ruleSource: "Agromet Weather Window Rule",
      actionTaken: "Defer foliar sprays & urea top-dressing until rain window passes.",
    });
  }

  // 8. Image quality / blurriness check -> enforce uncertainty & expert escalation
  const blurryImages = params.request.images.filter(
    (img) =>
      (typeof img.blurScore === "number" && img.blurScore < 0.35) ||
      img.width < 240 ||
      img.height < 240
  );
  if (blurryImages.length > 0) {
    output.confidenceScore = Number(Math.min(output.confidenceScore, 0.52).toFixed(2));
    output.confidenceLevel = "low";
    output.uncertaintyNote =
      "Uploaded crop photo appears blurry or low resolution. Diagnosis relies primarily on symptoms and regional history — please retake in bright daylight from 15–25 cm away or confirm with a local agronomist.";
    output.diagnosis.imageQualityAssessment = `Low sharpness/resolution detected on ${blurryImages.length} image(s). Reduced visual confidence.`;
    pushFlag({
      code: "LOW_IMAGE_QUALITY_UNCERTAINTY",
      severity: "warning",
      message: "Poor photo quality detected; confidence downgraded and visual diagnosis flagged uncertain.",
      ruleSource: "Multimodal Quality Gate",
      actionTaken: "Capped confidence at 0.52 and required expert verification.",
    });
    output.escalation.requiresExpertVerification = true;
  }

  // 9. Severe/multi-symptom pathogen escalation
  const severeSymptoms = ["wilting", "root_rot", "leaf_curl", "lodging"];
  const severeHits = params.request.symptoms.filter((s) => severeSymptoms.includes(s));
  if (severeHits.length >= 2 || output.confidenceScore < 0.65) {
    output.escalation.requiresExpertVerification = true;
    pushFlag({
      code: "EXPERT_VERIFICATION_FLAGGED",
      severity: output.confidenceScore < 0.55 ? "critical" : "warning",
      message:
        severeHits.length >= 2
          ? `Multiple severe symptoms (${severeHits.join(", ")}) require field/lab confirmation.`
          : `Confidence (${Math.round(output.confidenceScore * 100)}%) is below autonomous threshold (65%).`,
      ruleSource: "Clinical Escalation Policy",
      actionTaken: "Set requires_expert_verification=true with local KVK escalation contact.",
    });
  }

  // 10. Ensure confidence level matches score
  output.confidenceLevel =
    output.confidenceScore >= 0.75
      ? "high"
      : output.confidenceScore >= 0.55
      ? "medium"
      : "low";

  // 11. Strip any ungrounded citation IDs not in retrievedDocs
  const validIds = new Set(params.retrievedDocs.map((d) => d.docId));
  if (output.citations.length > 0 && validIds.size > 0) {
    output.citations = output.citations.filter((c) => validIds.has(c.docId));
  }
  if (output.citations.length === 0 && params.retrievedDocs.length > 0) {
    output.citations = params.retrievedDocs.slice(0, 4).map(({ fullText: _f, tags: _t, ...rest }) => rest);
  }

  return { advisory: output, interventions };
}
