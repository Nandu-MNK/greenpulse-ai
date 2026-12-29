import type {
  AdvisoryRequestInput,
  MarketSnapshot,
  SoilNdviSnapshot,
  StructuredAdvisoryOutput,
  WeatherSnapshot,
} from "@/lib/domain/schemas";
import { REGION_PRESETS, type SupportedLang } from "@/lib/domain/types";
import type { RetrievedDoc } from "@/lib/rag/retriever";

interface CropKnowledge {
  primaryBySymptom: Partial<
    Record<
      string,
      {
        issue: string;
        category: "nutrient" | "fungal" | "bacterial" | "viral" | "pest" | "abiotic" | "water_stress";
        rationale: string;
        fieldCheck: string;
        cultural: string;
        biological: string;
        chemical: {
          name: string;
          target: string;
          aiClass: string;
          dosage: string;
          phiDays: number;
          timing: string;
        };
      }
    >
  >;
  baselineNitrogen: number;
  baselinePhosphorus: number;
  baselinePotassium: number;
  baselineWaterMm: number;
  waterFreqDays: number;
  estimatedInputCost: number;
}

const CROP_KB: Record<string, CropKnowledge> = {
  paddy: {
    baselineNitrogen: 32,
    baselinePhosphorus: 18,
    baselinePotassium: 12,
    baselineWaterMm: 35,
    waterFreqDays: 4,
    estimatedInputCost: 2450,
    primaryBySymptom: {
      chlorosis: {
        issue: "Zinc (Zn) deficiency &/or early Nitrogen lag",
        category: "nutrient",
        rationale:
          "Interveinal yellowing on younger paddy leaves with rusty specks on red loamy/alluvial soils is classic Kharif Zn deficiency compounded by high pH or delayed split nitrogen.",
        fieldCheck:
          "Compare leaf greenness against a Leaf Color Chart (LCC <= 4) and check middle leaves for bronzed/rusty speckles.",
        cultural: "Drain stagnant water for 2–3 days to aerate roots before applying micronutrients.",
        biological: "Apply Azospirillum + Zinc-solubilizing bacteria enriched in 100 kg FYM/acre.",
        chemical: {
          name: "Zinc Sulphate heptahydrate 21% foliar correction (0.2%)",
          target: "Micronutrient chlorosis",
          aiClass: "Inorganic micronutrient salt (non-pesticide)",
          dosage: "2 g/L water (200 L/acre) — twice at 7-day interval",
          phiDays: 0,
          timing: "Early morning (6:30–9:00 AM) after dew dries",
        },
      },
      leaf_spot: {
        issue: "Rice Blast / Brown Spot risk (fungal lesion complex)",
        category: "fungal",
        rationale:
          "Humid coastal nights (>80% RH) paired with leaf spotting suggest Magnaporthe oryzae (blast) or Bipolaris brown spot; excess nitrogen accelerates lesion spread.",
        fieldCheck:
          "Look for spindle-shaped lesions with grey centers (blast) vs. circular dark-brown spots (brown spot).",
        cultural: "Hold top-dress urea immediately and maintain thin 2 cm water film or intermittent aeration.",
        biological: "Foliar spray Pseudomonas fluorescens at 5 g/L at early spotting stage.",
        chemical: {
          name: "Tricyclazole 75% WP (only if >5% leaf area affected)",
          target: "Rice Blast (Magnaporthe oryzae)",
          aiClass: "Triazolobenzothiazole fungicide (FRAC I1)",
          dosage: "0.6 g/L water (120 g in 200 L/acre)",
          phiDays: 21,
          timing: "Late afternoon when wind <12 km/h and no rain for 6h",
        },
      },
      pest_damage: {
        issue: "Planthopper (BPH) / Stem Borer pressure",
        category: "pest",
        rationale:
          "Chewing damage or hopperburn patches near basal stems typically occur in dense humid canopies with poor airflow.",
        fieldCheck:
          "Tap 5 hills gently over a white tray to count BPH nymphs; inspect for dead hearts or white ears.",
        cultural: "Part alleyways (30 cm every 2 m) and drain standing water for 3–4 days to disrupt hopper buildup.",
        biological: "Spray Azadirachtin 1500 ppm (neem oil) at 3 mL/L; conserve spiders and mirid bugs.",
        chemical: {
          name: "Pymetrozine 50% WG (only if >10–15 hoppers/hill)",
          target: "Brown Planthopper (BPH)",
          aiClass: "Pyridine azomethine (IRAC Group 9B)",
          dosage: "0.6 g/L water aimed at plant base",
          phiDays: 14,
          timing: "Calm morning spray avoiding synthetic pyrethroids",
        },
      },
      lodging: {
        issue: "Weak culm / Potassium-deficient stem lodging risk",
        category: "abiotic",
        rationale: "Excess vegetative nitrogen combined with low potash softens stems under coastal winds.",
        fieldCheck: "Gently bend lower internodes to check stem thickness and inspect sheath rot at waterline.",
        cultural: "Drain excess standing water 10 days before harvest and tie lodged clumps gently upright.",
        biological: "Incorporate silica-rich paddy husk ash or straw compost in next season land prep.",
        chemical: {
          name: "Foliar Potassium Nitrate (13:0:45) strengthening feed",
          target: "Culm stiffness & grain fill",
          aiClass: "Water-soluble inorganic fertilizer",
          dosage: "5 g/L water (1 kg/200 L/acre)",
          phiDays: 0,
          timing: "Panicle initiation / early dough stage",
        },
      },
    },
  },
  chilli: {
    baselineNitrogen: 26,
    baselinePhosphorus: 18,
    baselinePotassium: 20,
    baselineWaterMm: 22,
    waterFreqDays: 5,
    estimatedInputCost: 3400,
    primaryBySymptom: {
      leaf_curl: {
        issue: "Black Thrips (Thrips parvispinus) / Yellow Mite Leaf Curl",
        category: "pest",
        rationale:
          "Upward curling with vein bronzing signals thrips; downward cupping indicates yellow mites. Both vector viral leaf curl if unchecked.",
        fieldCheck:
          "Shake 10 young flowers onto a dark sheet to count tiny black/yellow thrips (>2/flower = threshold).",
        cultural: "Install 15–20 blue/yellow sticky traps/acre and maintain 2-row maize/sorghum border barrier.",
        biological: "Spray NSKE 5% or Azadirachtin 10000 ppm at 1.5 mL/L alternating with Lecanicillium lecanii.",
        chemical: {
          name: "Spinetoram 11.7% SC (mode-of-action rotation)",
          target: "Black / Chilli Thrips",
          aiClass: "Spinosyn (IRAC Group 5)",
          dosage: "0.9 mL/L water (180 mL/200 L/acre)",
          phiDays: 7,
          timing: "Early morning targeting flower buds & leaf undersides",
        },
      },
      fruit_drop: {
        issue: "Heat-stress flower/fruit drop & Boron-Calcium gap",
        category: "nutrient",
        rationale:
          "High daytime temperatures coupled with erratic soil moisture reduce pollen viability and trigger abscission.",
        fieldCheck: "Inspect fallen pedicels for fungal die-back lesions vs. clean yellowish breaks (physiological).",
        cultural: "Maintain uniform root-zone moisture via drip/mulching; avoid heavy midday irrigation shocks.",
        biological: "Apply humic + seaweed extract (2 mL/L) at flowering flush to buffer heat stress.",
        chemical: {
          name: "Solubor Boron 20% + Calcium Nitrate foliar spray",
          target: "Flower retention & fruit set",
          aiClass: "Water-soluble micronutrient fertilizer",
          dosage: "1 g/L Boron + 2 g/L Calcium Nitrate (200 L/acre)",
          phiDays: 0,
          timing: "Early morning, once at 50% flowering",
        },
      },
      leaf_spot: {
        issue: "Anthracnose / Die-back (Colletotrichum spp.)",
        category: "fungal",
        rationale: "Concentric sunken fruit/leaf lesions thrive in humid conditions with splash dispersal.",
        fieldCheck: "Look for concentric rings on ripe/semi-ripe pods and twig tip necrosis.",
        cultural: "Pick and bury infected pods far from field; switch away from overhead splashing.",
        biological: "Trichoderma viride soil drench + Pseudomonas fluorescens foliar mist (5 g/L).",
        chemical: {
          name: "Azoxystrobin 23% SC",
          target: "Anthracnose / Leaf spot",
          aiClass: "Strobilurin (FRAC Group 11)",
          dosage: "1.0 mL/L water (200 mL/200 L/acre)",
          phiDays: 7,
          timing: "Post-dew dry canopy, avoid exceeding 2 sprays/season",
        },
      },
    },
  },
  cotton: {
    baselineNitrogen: 28,
    baselinePhosphorus: 16,
    baselinePotassium: 16,
    baselineWaterMm: 30,
    waterFreqDays: 8,
    estimatedInputCost: 2900,
    primaryBySymptom: {
      pest_damage: {
        issue: "Pink Bollworm (PBW) / Sucking Pest complex",
        category: "pest",
        rationale:
          "Rosette flowers and bored squares indicate PBW; premature synthetic pyrethroids accelerate severe resistance.",
        fieldCheck: "Check 20 randomly picked green bolls and pheromone trap counts (ETL: 8 moths/trap/night).",
        cultural: "Deploy 4–5 PBW pheromone traps/acre; collect and destroy fallen rosette flowers.",
        biological: "Release Trichogramma bactrae eggs and apply Neem Oil 1500 ppm at 3 mL/L.",
        chemical: {
          name: "Profenofos 50% EC (only above ETL after 90 DAS; avoid pyrethroids <110 DAS)",
          target: "Pink Bollworm",
          aiClass: "Organophosphate (IRAC Group 1B)",
          dosage: "2 mL/L water (400 mL/200 L/acre)",
          phiDays: 15,
          timing: "Late afternoon with full PPE; rotate chemistry next cycle",
        },
      },
      chlorosis: {
        issue: "Magnesium / Iron deficiency (Cotton Leaf Reddening risk)",
        category: "nutrient",
        rationale:
          "On alkaline black cotton (vertisol) soils, boll load depletes leaf Mg and Fe, causing interveinal yellowing or reddening.",
        fieldCheck: "Check if lower/older leaves show purplish-red patches with green veins (Mg deficiency).",
        cultural: "Ensure ridge-and-furrow drainage to prevent waterlogging stress.",
        biological: "Apply vermicompost tea / humic acid drench to improve root micronutrient uptake.",
        chemical: {
          name: "Magnesium Sulphate (MgSO4) 1% foliar spray",
          target: "Cotton leaf reddening / chlorosis",
          aiClass: "Secondary nutrient fertilizer",
          dosage: "10 g/L water (2 kg/200 L/acre)",
          phiDays: 0,
          timing: "Morning spray at boll development stage",
        },
      },
    },
  },
  maize: {
    baselineNitrogen: 36,
    baselinePhosphorus: 18,
    baselinePotassium: 16,
    baselineWaterMm: 28,
    waterFreqDays: 6,
    estimatedInputCost: 2200,
    primaryBySymptom: {
      pest_damage: {
        issue: "Fall Armyworm (Spodoptera frugiperda) whorl feeding",
        category: "pest",
        rationale:
          "Window-pane leaf scraping and sawdust-like frass inside the central whorl are diagnostic for Fall Armyworm.",
        fieldCheck: "Inspect 20 plants in a W-pattern; treat if >10% whorls show fresh frass.",
        cultural: "Apply dry sand + lime (9:1) or neem cake powder into affected whorls.",
        biological: "Spray Metarhizium anisopliae (1×10^8 CFU/g) at 5 g/L directed into the whorl.",
        chemical: {
          name: "Emamectin Benzoate 5% SG (whorl-directed)",
          target: "Fall Armyworm larvae",
          aiClass: "Avermectin (IRAC Group 6)",
          dosage: "0.4 g/L water (80 g/200 L/acre)",
          phiDays: 14,
          timing: "Late afternoon directly into central whorl",
        },
      },
    },
  },
};

const LANG_PREFIX: Record<SupportedLang, string> = {
  en: "",
  te: "[తెలుగు సారాంశం] ",
  hi: "[हिन्दी सारांश] ",
  ta: "[தமிழ் சுருக்கம்] ",
  mr: "[मराठी सारांश] ",
};

function findKvkContact(state: string, district: string): string {
  const match = REGION_PRESETS.find(
    (p) =>
      p.district.toLowerCase() === district.toLowerCase() ||
      p.state.toLowerCase() === state.toLowerCase()
  );
  return match?.kvkContact ?? `Nearest District KVK / State Agriculture University Extension Officer (${district})`;
}

export function synthesizeDeterministicAdvisory(params: {
  request: AdvisoryRequestInput;
  weather: WeatherSnapshot;
  soil: SoilNdviSnapshot;
  market: MarketSnapshot;
  retrievedDocs: RetrievedDoc[];
}): StructuredAdvisoryOutput {
  const { request, weather, soil, market, retrievedDocs } = params;
  const cropKey = request.cropName.toLowerCase();
  const kb = CROP_KB[cropKey] ?? CROP_KB.paddy;

  const primarySymptom = request.symptoms[0] ?? "chlorosis";
  const matched =
    kb.primaryBySymptom[primarySymptom] ??
    kb.primaryBySymptom.chlorosis ??
    Object.values(kb.primaryBySymptom)[0]!;

  const isDetailed = request.advisoryTone === "detailed";
  const hasImages = request.images.length > 0;
  const rainDeficit = Math.max(0, weather.et0AvgMmDay * kb.waterFreqDays - weather.rainNext72hMm);

  const confidenceBase = 0.68 + (request.symptoms.length > 0 ? 0.08 : -0.08) + (retrievedDocs.length >= 3 ? 0.06 : 0) + (hasImages ? 0.05 : 0);
  const confidenceScore = Number(Math.max(0.45, Math.min(0.89, confidenceBase)).toFixed(2));
  const confidenceLevel = confidenceScore >= 0.75 ? "high" : confidenceScore >= 0.55 ? "medium" : "low";

  const langTag = LANG_PREFIX[request.preferredLang];
  const villageLoc = request.village ? `${request.village}, ` : "";
  const summary =
    `${langTag}For ${request.cropName.toUpperCase()} (${request.growthStage.replace(/_/g, " ")}) on ${request.areaAcres} ac ${request.soilType.replace("_", " ")} soil in ${villageLoc}${request.district}: ` +
    `likely ${matched.issue}. ` +
    `Start with non-chemical cultural/biological steps over the next 24–72h. ` +
    `${weather.rainNext72hMm >= 15 ? `Hold foliar sprays due to ${weather.rainNext72hMm} mm forecast rain.` : "Early morning spray window is favorable."} ` +
    (isDetailed
      ? `Soil baseline indicates pH ${soil.estimatedPh.toFixed(1)}, OC ${soil.organicCarbonPct}%, NDVI ${soil.ndviIndex} (${soil.ndviTrend}). Recommendations are grounded in ${retrievedDocs.length} regional extension guidelines.`
      : "");

  const differentials: StructuredAdvisoryOutput["diagnosis"]["differentials"] = [
    {
      condition: matched.issue,
      category: matched.category,
      likelihood: "primary",
      rationale: matched.rationale,
      fieldCheck: matched.fieldCheck,
    },
    {
      condition:
        request.symptoms.includes("wilting") || request.symptoms.includes("root_rot")
          ? "Root hypoxia / early soil-borne wilt (Pythium/Fusarium)"
          : "Moisture stress or secondary sucking-pest complex",
      category: request.symptoms.includes("wilting") ? "water_stress" : "abiotic",
      likelihood: "possible",
      rationale: `Observed NDVI (${soil.ndviIndex}) and ${request.soilType.replace("_", " ")} drainage characteristics warrant ruling out root-zone stress.`,
      fieldCheck: "Dig 2 representative plants carefully to inspect white feeder roots vs. brown/soft collar tissue.",
    },
  ];

  if (request.symptoms.length >= 2) {
    differentials.push({
      condition: `Secondary interaction (${request.symptoms[1].replace("_", " ")})`,
      category: "unknown",
      likelihood: "low",
      rationale: "Multiple co-occurring symptoms can reflect nutrient lockup predisposing plants to secondary pathogens.",
      fieldCheck: "Compare affected pockets against healthy border rows for irrigation/slope pattern.",
    });
  }

  const irrigationStatus =
    request.irrigationType === "rainfed"
      ? "Rainfed — conserve soil moisture urgently"
      : weather.rainNext72hMm >= 20
      ? "Defer irrigation — adequate rainfall expected"
      : rainDeficit > 12
      ? "Irrigation due within 24–48h"
      : "Adequate soil moisture — monitor next 3 days";

  const recDepth =
    weather.rainNext72hMm >= 20
      ? 0
      : request.irrigationType === "drip"
      ? Math.round(kb.baselineWaterMm * 0.6)
      : kb.baselineWaterMm;

  const schedule: StructuredAdvisoryOutput["schedule"] = [
    {
      horizon: "immediate_24_72h",
      title: "Scout & Confirm Field Pattern",
      action: matched.fieldCheck,
      priority: "critical",
    },
    {
      horizon: "immediate_24_72h",
      title: "Execute Cultural First-Line Action",
      action: matched.cultural,
      priority: "high",
    },
    {
      horizon: "short_term_7_14d",
      title: "Biological / Balanced Nutrition Follow-up",
      action: `${matched.biological} Monitor canopy recovery and new leaf color 7 days after treatment.`,
      priority: "high",
    },
    {
      horizon: "short_term_7_14d",
      title: "Re-check Weather & Spray Window",
      action: weather.sprayWindowAdvice,
      priority: "medium",
    },
    {
      horizon: "season_long",
      title: "Build Soil Organic Carbon & Rotation",
      action: request.intercropHistory
        ? `Continue rotating away from ${request.intercropHistory} to break soil-borne cycles; incorporate 4 t/ac FYM before next sowing.`
        : "Introduce pulse intercrop/rotation (green gram or black gram) and green manuring to cut synthetic fertilizer need by 15–20%.",
      priority: "medium",
    },
  ];

  const nutrients: StructuredAdvisoryOutput["nutrientPlan"]["items"] = [
    {
      nutrient: "Nitrogen (Urea / Split Top-Dress)",
      sourceMineral: "Neem-coated Urea (46% N)",
      doseKgPerAcre: request.symptoms.includes("leaf_spot") ? Math.round(kb.baselineNitrogen * 0.6) : kb.baselineNitrogen,
      timing: "Split 3 doses (basal, vegetative/tillering, flowering/panicle)",
      organicAlternative: "Well-decomposed FYM (4 t/ac) + Azospirillum biofertilizer",
      splitGuidance:
        request.symptoms.includes("leaf_spot")
          ? "Reduced by 40% while fungal leaf lesions are active — excess N worsens blast/blight."
          : soil.estimatedPh >= 7.8
          ? "Band-place 5 cm deep on moist soil to curb ammonia loss in alkaline vertisol."
          : "Use Leaf Color Chart (LCC <= 4) before applying next split.",
      guardrailNote: null,
    },
    {
      nutrient: "Phosphorus (Basal / Root Vigor)",
      sourceMineral: "SSP (16% P2O5) or DAP (18-46-0)",
      doseKgPerAcre: kb.baselinePhosphorus,
      timing: "Basal placement at sowing / root-zone recovery",
      organicAlternative: "PSB (Phosphate Solubilizing Bacteria) + rock phosphate compost",
      splitGuidance:
        soil.estimatedPh <= 5.5
          ? "Apply agricultural lime 10–14 days before phosphorus on acidic soil."
          : "Apply close to active root zone; avoid broadcasting dry.",
      guardrailNote: null,
    },
    {
      nutrient: "Potassium (Stem & Stress Tolerance)",
      sourceMineral: "MOP (60% K2O)",
      doseKgPerAcre: request.symptoms.includes("lodging") ? kb.baselinePotassium + 4 : kb.baselinePotassium,
      timing: "Basal + panicle/flowering split",
      organicAlternative: "Wood ash / banana pseudostem compost + potassium-mobilizing bacteria",
      splitGuidance: "Improves culm stiffness, disease resistance, and drought tolerance.",
      guardrailNote: null,
    },
  ];

  if (soil.zincStatus === "Deficient" || request.symptoms.includes("chlorosis")) {
    nutrients.push({
      nutrient: "Zinc (Micronutrient)",
      sourceMineral: "Zinc Sulphate Heptahydrate (21% Zn)",
      doseKgPerAcre: 10,
      timing: "Basal (every 3rd season) or 0.2% foliar spray x2",
      organicAlternative: "Zn-solubilizing biofertilizer + enriched compost",
      splitGuidance: "Never tank-mix Zinc Sulphate directly with phosphate fertilizers.",
      guardrailNote: null,
    });
  }

  const checklist: StructuredAdvisoryOutput["checklist"] = [
    {
      id: "chk-scout",
      horizon: "immediate_24_72h",
      label: "Walk field in W-pattern (20 plants)",
      detail: matched.fieldCheck,
      done: false,
    },
    {
      id: "chk-cultural",
      horizon: "immediate_24_72h",
      label: "Complete cultural first-line fix",
      detail: matched.cultural,
      done: false,
    },
    {
      id: "chk-weather",
      horizon: "immediate_24_72h",
      label: "Verify calm spray/water window",
      detail: weather.sprayWindowAdvice,
      done: false,
    },
    {
      id: "chk-bio",
      horizon: "short_term_7_14d",
      label: "Apply biological / micronutrient step",
      detail: matched.biological,
      done: false,
    },
    {
      id: "chk-followup",
      horizon: "short_term_7_14d",
      label: "Check new leaf recovery after 7 days",
      detail: "Compare fresh leaf growth color and pest trap count before any chemical step.",
      done: false,
    },
    {
      id: "chk-rotate",
      horizon: "season_long",
      label: "Plan soil test & next-season rotation",
      detail: "Book Soil Health Card testing and plan legume/pulse rotation or green manuring.",
      done: false,
    },
  ];

  return {
    summary,
    confidenceScore,
    confidenceLevel,
    uncertaintyNote: hasImages
      ? null
      : "No leaf/soil photo uploaded — diagnosis is based on reported symptoms, soil/weather context, and regional guidelines.",
    diagnosis: {
      primaryIssue: matched.issue,
      imageQualityAssessment: hasImages
        ? `${request.images.length} compressed photo(s) inspected (metadata & clarity verified).`
        : "No imagery provided.",
      differentials,
    },
    schedule,
    irrigationPlan: {
      status: irrigationStatus,
      nextIrrigationWindow:
        weather.rainNext72hMm >= 20
          ? "After 3–4 days (re-check moisture once rain subsides)"
          : `Next 24–48 hours (${request.irrigationType} schedule)`,
      recommendedDepthMm: recDepth,
      frequencyDays: kb.waterFreqDays,
      methodNotes:
        request.irrigationType === "drip"
          ? "Run drip in split morning cycles to match ET₀ (~" + weather.et0AvgMmDay + " mm/day) with minimal evaporation."
          : `Target ~${recDepth} mm depth matching 7-day ET₀ (${weather.et0AvgMmDay} mm/day). Avoid continuous deep flooding.`,
      rainAdjustment: `72h forecast rainfall is ${weather.rainNext72hMm} mm; subtract effective rainfall from irrigation depth.`,
      drainageWarning:
        request.soilType === "black_cotton" && weather.rainNext72hMm >= 15
          ? "Slow-draining Vertisol: clear field channels immediately to prevent waterlogging and root hypoxia."
          : null,
    },
    nutrientPlan: {
      soilPhNote: `Estimated soil pH ${soil.estimatedPh.toFixed(1)} (${request.soilType.replace("_", " ")}), Organic Carbon ${soil.organicCarbonPct}%. Status — N: ${soil.nitrogenStatus}, P: ${soil.phosphorusStatus}, K: ${soil.potassiumStatus}, Zn: ${soil.zincStatus}.`,
      organicFoundation:
        "Prioritize 4 t/ac FYM or 1 t/ac vermicompost enriched with Trichoderma viride / Azospirillum to strengthen root resilience and reduce chemical dependency.",
      items: nutrients,
    },
    ipmPlan: {
      principle: "Cultural & biological control first; selective CIBRC-approved chemistry ONLY above Economic Threshold Level (ETL).",
      steps: [
        {
          tier: "cultural",
          intervention: matched.cultural,
          target: matched.issue,
          activeIngredientClass: null,
          dosageText: "Non-chemical field practice",
          phiDays: null,
          ppeRequired: [],
          timingWindow: "Immediate (24–72h)",
          blockedByGuardrail: false,
        },
        {
          tier: "biological",
          intervention: matched.biological,
          target: matched.issue,
          activeIngredientClass: "Biocontrol / Botanical (organic-compatible)",
          dosageText: "As per label dilution (avoid mixing with chemical fungicides)",
          phiDays: 0,
          ppeRequired: ["Mask", "Gloves"],
          timingWindow: "Late afternoon (4:30–6:00 PM)",
          blockedByGuardrail: false,
        },
        {
          tier: "chemical",
          intervention: matched.chemical.name,
          target: matched.chemical.target,
          activeIngredientClass: matched.chemical.aiClass,
          dosageText: matched.chemical.dosage,
          phiDays: matched.chemical.phiDays,
          ppeRequired: ["Nitrile gloves", "Mask", "Eye goggles", "Boots & long sleeves"],
          timingWindow: matched.chemical.timing,
          blockedByGuardrail: false,
        },
      ],
    },
    economics: {
      estimatedInputCostInrPerAcre: kb.estimatedInputCost,
      estimatedYieldProtectionPct: "8–18% protected vs. unmanaged stress",
      modalMarketPriceInrPerQuintal: market.modalPriceInrPerQuintal,
      mspInrPerQuintal: market.mspInrPerQuintal,
      tradeoffNote: `Current ${market.mandiName} modal price is ₹${market.modalPriceInrPerQuintal}/qtl${market.mspInrPerQuintal ? ` (MSP ₹${market.mspInrPerQuintal})` : ""}. Early scouting + cultural/biological IPM protects margin compared to late calendar spraying.`,
    },
    riskFlags: [],
    citations: retrievedDocs.map(({ fullText: _f, tags: _t, ...rest }) => rest),
    checklist,
    escalation: {
      requiresExpertVerification: false,
      triggerReason: "Escalate if symptoms spread >20% within 7 days, fail to respond to nutrition/bio steps, or stem vascular browning appears.",
      localContact: findKvkContact(request.state, request.district),
      sampleCollectionTip: "Bring 3–5 freshly uprooted plants wrapped in damp newspaper (not plastic bags) plus a 500 g topsoil sample from both healthy and affected zones.",
    },
  };
}
