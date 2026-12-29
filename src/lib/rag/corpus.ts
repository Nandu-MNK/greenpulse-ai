import { embedText } from "./embeddings";

export interface RawAgronomyDoc {
  id: string;
  title: string;
  region: string;
  crop: string;
  season: string | null;
  sourceAgency: string;
  effectiveYear: number;
  chunkText: string;
  tags: string[];
}

export interface EmbeddedAgronomyDoc extends RawAgronomyDoc {
  embeddingVector: number[];
}

export const RAW_AGRONOMY_CORPUS: RawAgronomyDoc[] = [
  {
    id: "doc-ap-paddy-zn-n",
    title: "North Coastal AP Kharif Paddy — Zinc Deficiency & Split Nitrogen Guide",
    region: "Andhra Pradesh",
    crop: "paddy",
    season: "Kharif",
    sourceAgency: "ANGRAU / KVK Anakapalle (North Coastal Zone)",
    effectiveYear: 2025,
    chunkText:
      "In red loamy and alluvial soils of Visakhapatnam and North Coastal Andhra Pradesh, yellowing (chlorosis) of young to middle paddy leaves with rusty brown specks during active tillering commonly indicates zinc (Zn) deficiency or delayed nitrogen top-dressing. Apply Zinc Sulphate heptahydrate 21% at 10 kg/acre as basal (every 3rd season) or foliar spray 0.2% (2 g/L water, twice at 7-day interval). Split nitrogen (Urea) into 3 equal doses (basal, active tillering, panicle initiation) guided by Leaf Color Chart (LCC <= 4). Maintain 2–3 cm standing water; avoid continuous deep submergence to prevent root hypoxia.",
    tags: ["chlorosis", "stunted_growth", "zinc", "nitrogen", "red_loamy", "alluvial", "visakhapatnam", "sontyam"],
  },
  {
    id: "doc-ap-paddy-blast-blb",
    title: "Rice Blast & Bacterial Leaf Blight Integrated Management",
    region: "Andhra Pradesh",
    crop: "paddy",
    season: "Kharif",
    sourceAgency: "ICAR-IIRR (Indian Institute of Rice Research)",
    effectiveYear: 2025,
    chunkText:
      "Spindle-shaped grey-center lesions with brown borders indicate rice blast (Magnaporthe oryzae), favored by cool humid nights (>85% RH) and excess nitrogen. Drain field intermittently for 3 days, avoid excess urea top-dressing, and apply Tricyclazole 75% WP (triazole-adjacent fungicide class) at 0.6 g/L (PHI 21 days) only when lesion severity exceeds 5% leaf area. For water-soaked yellow margins turning straw-white (Bacterial Leaf Blight), avoid foliar nitrogen sprays, apply Potassium (MOP) 10 kg/acre to strengthen cell walls, and consider Copper Oxychloride 50% WP only under expert verification.",
    tags: ["leaf_spot", "wilting", "blast", "blb", "humid", "fungal", "bacterial"],
  },
  {
    id: "doc-ap-paddy-bph-lodging",
    title: "Brown Planthopper (BPH) & Stem Lodging Prevention in Coastal Paddy",
    region: "Andhra Pradesh",
    crop: "paddy",
    season: "Kharif",
    sourceAgency: "APRI Maruteru / ANGRAU",
    effectiveYear: 2024,
    chunkText:
      "Form alleyways (30 cm gap every 2 m) during transplanting to improve airflow and reduce BPH humidity buildup. Avoid prophylactic synthetic pyrethroids which trigger BPH resurgence. Drain standing water for 3–4 days when hopper count reaches 10–15 per hill at vegetative stage. Apply Potash (MOP) 10–12 kg/acre at panicle initiation to improve culm stiffness and prevent lodging during cyclonic coastal winds. Biological control: conserve mirid bugs and spiders; spray neem oil 1500 ppm at 3 mL/L early in infestation.",
    tags: ["pest_damage", "lodging", "bph", "neem", "potassium", "coastal"],
  },
  {
    id: "doc-ap-chilli-thrips-curl",
    title: "Guntur & Coastal AP Chilli — Black Thrips (Thrips parvispinus) & Leaf Curl IPM",
    region: "Andhra Pradesh",
    crop: "chilli",
    season: "Kharif",
    sourceAgency: "RARS Lam, Guntur / ANGRAU",
    effectiveYear: 2025,
    chunkText:
      "Upward curling and puckering of chilli leaves with brown scarification along veins signals thrips feeding; downward curling with bronzing suggests yellow mites. Start with yellow/blue sticky traps (15–20/acre), border crops (2 rows maize or sorghum), and neem seed kernel extract (NSKE) 5% or Azadirachtin 10000 ppm at 1–2 mL/L. Avoid repeated use of Monocrotophos or Acephate mixtures. Rotate chemical modes of action (Spinetoram 11.7% SC at 0.9 mL/L, PHI 7 days; or Diafenthiuron 50% WP for mites, PHI 7 days) only when threshold exceeds 2 thrips/flower or 10% curled terminals.",
    tags: ["leaf_curl", "pest_damage", "thrips", "mites", "sticky_traps", "guntur", "black_cotton"],
  },
  {
    id: "doc-ap-chilli-anthracnose-drop",
    title: "Chilli Flower Drop, Anthracnose (Die-back) & Root Rot Advisory",
    region: "Andhra Pradesh",
    crop: "chilli",
    season: "Rabi",
    sourceAgency: "ICAR-IIHR Bengaluru & ANGRAU",
    effectiveYear: 2025,
    chunkText:
      "Concentric sunken dark lesions on chilli fruits indicate anthracnose (Colletotrichum spp.), worsened by high humidity and overhead splashing. Remove infected fruits, ensure raised-bed drainage, and apply Trichoderma viride 2.5 kg/acre enriched in 100 kg well-decomposed FYM for collar/root rot suppression. For blossom and fruit drop under heat stress, foliar spray Boron (Solubor 20%) at 1 g/L or Calcium Nitrate 2 g/L during morning hours. If chemical fungicide is needed, use Azoxystrobin 23% SC at 1 mL/L (PHI 5–7 days) with full PPE.",
    tags: ["fruit_drop", "root_rot", "leaf_spot", "wilting", "anthracnose", "boron", "trichoderma"],
  },
  {
    id: "doc-mh-cotton-bollworm",
    title: "Vidarbha Cotton — Pink Bollworm & Sucking Pest Resistance Management",
    region: "Maharashtra",
    crop: "cotton",
    season: "Kharif",
    sourceAgency: "ICAR-CICR Nagpur",
    effectiveYear: 2025,
    chunkText:
      "Deploy pheromone traps (4–5/acre) at 45 DAS for Pink Bollworm (PBW) monitoring; ETL is 8 moths/trap/night for 3 consecutive nights or 10% rosette flowers. Strictly prohibit synthetic pyrethroids before 110 DAS to conserve natural enemies and delay bollworm resistance. On deep black cotton (vertisol) soils, ensure ridge-and-furrow drainage to prevent parawilt/waterlogging. Supplement MgSO4 1% foliar spray during boll development if reddening/chlorosis appears. Biological option: release Trichogramma bactrae eggs and apply neem oil 3 mL/L.",
    tags: ["pest_damage", "chlorosis", "wilting", "black_cotton", "bollworm", "nagpur", "pheromone"],
  },
  {
    id: "doc-mh-cotton-nutrient",
    title: "Rainfed Cotton Balanced Nutrition & Boll Drop Mitigation",
    region: "Maharashtra",
    crop: "cotton",
    season: "Kharif",
    sourceAgency: "MPKV / PDKV Akola Extension",
    effectiveYear: 2024,
    chunkText:
      "In alkaline black cotton soils (pH 7.8–8.4), avoid surface broadcasting of urea on dry soil to curb ammonia volatilization; band-place fertilizers 5 cm deep at optimum moisture. Apply 19:19:19 water-soluble foliar feed (5 g/L) or 2% urea + 0.5% DAP during square formation to curb physiological fruit/square drop. Integrate pulse intercropping (green gram/black gram 1:2) to fix atmospheric nitrogen and stabilize farm income.",
    tags: ["fruit_drop", "stunted_growth", "black_cotton", "alkaline", "intercrop"],
  },
  {
    id: "doc-ts-maize-faw",
    title: "Telangana & AP Maize — Fall Armyworm (Spodoptera frugiperda) IPM",
    region: "Telangana",
    crop: "maize",
    season: "Kharif",
    sourceAgency: "PJTSAU / ICAR-IIMR",
    effectiveYear: 2025,
    chunkText:
      "Window-pane scraping on young whorls and sawdust-like frass confirm Fall Armyworm (FAW). Monitor with pheromone traps (4/acre) from emergence. Cultural: whorl application of dry sand + lime (9:1) or neem cake powder. Biological: spray Metarhizium anisopliae (1x10^8 CFU/g) at 5 g/L or Azadirachtin 1500 ppm at 5 mL/L directed into the whorl during late afternoon. Chemical (if >10% whorl damage): Emamectin Benzoate 5% SG at 0.4 g/L (PHI 14 days) or Chlorantraniliprole 18.5% SC at 0.4 mL/L. Wear nitrile gloves, mask, and goggles.",
    tags: ["pest_damage", "faw", "armyworm", "whorl", "warangal", "biocontrol"],
  },
  {
    id: "doc-ts-maize-water",
    title: "Maize Critical Irrigation Windows & Lodging Resistance",
    region: "Telangana",
    crop: "maize",
    season: "Rabi",
    sourceAgency: "ICAR-IIMR Ludhiana & Hyderabad",
    effectiveYear: 2024,
    chunkText:
      "Knee-high, tasseling, and silking/grain-fill are the three most moisture-sensitive stages in maize; stress at silking reduces yield by 35–50%. Avoid water stagnation exceeding 24 hours in red loamy or heavy clay depressions as maize roots are highly sensitive to hypoxia. Basal phosphorus (SSP/DAP) and potassium (MOP 16 kg/acre) plus split nitrogen (1/3 basal, 1/3 knee-high, 1/3 tasseling) prevent weak stalks and stem lodging.",
    tags: ["wilting", "lodging", "root_rot", "irrigation", "nitrogen", "potassium"],
  },
  {
    id: "doc-ap-groundnut-tikka",
    title: "Groundnut Tikka Leaf Spot & Collar Rot Management in Sandy/Red Soils",
    region: "Andhra Pradesh",
    crop: "groundnut",
    season: "Kharif",
    sourceAgency: "ARS Anantapur / ANGRAU",
    effectiveYear: 2025,
    chunkText:
      "Dark brown circular leaf spots with yellow halo indicate early/late Tikka leaf spot (Cercospora). Rotate with cereals (pearl millet/sorghum) and treat seed with Trichoderma viride 4 g/kg before sowing. Apply Gypsum 200 kg/acre at flowering (40–45 DAS) along pegging zone for pod filling and kernel calcium nutrition. Maintain supplemental drip or sprinkler irrigation during pegging if dry spell exceeds 12 days in scarce rainfall red/sandy soils.",
    tags: ["leaf_spot", "root_rot", "stunted_growth", "sandy", "red_loamy", "anantapur", "calcium", "gypsum"],
  },
  {
    id: "doc-tn-tomato-curl-wilt",
    title: "Tomato Leaf Curl, Early Blight & Blossom End Rot Guide",
    region: "Tamil Nadu",
    crop: "tomato",
    season: "Rabi",
    sourceAgency: "TNAU Coimbatore / IIHR",
    effectiveYear: 2025,
    chunkText:
      "Concentric target-board spots on older tomato leaves indicate Early Blight (Alternaria solani); sudden wilting without yellowing requires checking stem ooze in clean water for bacterial wilt. Use 40-mesh insect-proof nursery nets and yellow sticky traps against whitefly-vectored Leaf Curl Virus (ToLCV). Drip fertigation with steady moisture prevents Blossom End Rot (calcium transport disorder). For powdery mildew, apply wettable sulphur 80% WP at 2.5 g/L (PHI 7 days) only when temperature is below 32°C to avoid leaf scorch.",
    tags: ["leaf_curl", "leaf_spot", "wilting", "powdery_mildew", "fruit_drop", "coimbatore", "drip"],
  },
  {
    id: "doc-pb-wheat-rust-lodging",
    title: "Rabi Wheat Yellow Rust, Chlorosis & Terminal Heat Protection",
    region: "Punjab",
    crop: "wheat",
    season: "Rabi",
    sourceAgency: "PAU Ludhiana / ICAR-IIWBR",
    effectiveYear: 2025,
    chunkText:
      "Linear yellow-orange pustule stripes on wheat leaves indicate Stripe/Yellow Rust; scout cool humid pockets first and escalate severe foci to local KVK. Apply light irrigation during crown root initiation (CRI, 21 DAS) and grain filling to buffer terminal heat spikes without causing lodging during high winds. In sandy-loam alluvial soils, zinc sulphate and split urea top-dressing based on NDVI or chlorophyll meter readings avoid excess vegetative growth and lodging.",
    tags: ["chlorosis", "leaf_spot", "lodging", "ludhiana", "alluvial", "ndvi"],
  },
  {
    id: "doc-ap-turmeric-rhizome-rot",
    title: "Turmeric Rhizome Rot & Iron Chlorosis in High-pH Soils",
    region: "Andhra Pradesh",
    crop: "turmeric",
    season: "Kharif",
    sourceAgency: "ANGRAU Horticulture Research Station",
    effectiveYear: 2024,
    chunkText:
      "Water-soaked soft collar turning golden yellow leaves downward indicates rhizome rot (Pythium spp.) triggered by poor drainage. Grow on raised beds (15 cm height), incorporate neem cake (100 kg/acre) + Trichoderma harzianum, and avoid flood irrigation. Intervene with foliar FeSO4 0.5% + citric acid 0.1% for interveinal chlorosis on young leaves in calcareous soils. Mulch with green leaf manure (4 t/acre) to conserve moisture and suppress weeds.",
    tags: ["root_rot", "wilting", "chlorosis", "laterite", "red_loamy", "organic"],
  },
  {
    id: "doc-tn-sugarcane-borer",
    title: "Sugarcane Early Shoot Borer & Balanced Micronutrient Nutrition",
    region: "Tamil Nadu",
    crop: "sugarcane",
    season: "Kharif",
    sourceAgency: "ICAR-SBI Coimbatore / TNAU",
    effectiveYear: 2024,
    chunkText:
      "Dead hearts in young shoots with foul odor indicate Early Shoot Borer. Practice trash mulching (5–7 cm) to conserve moisture, earth up at 45 and 90 DAS, and release Trichogramma chilonis parasitoids at 2 cc/acre starting 30 DAS. Apply Ferrous Sulphate 0.5% foliar spray on ratoon crops showing pale interveinal yellowing in calcareous soils. Shift from flood to subsurface drip fertigation to cut water use by 40% while sustaining cane tonnage.",
    tags: ["pest_damage", "chlorosis", "lodging", "drip", "coimbatore", "biocontrol"],
  },
  {
    id: "doc-global-pigeonpea-wilt",
    title: "Pigeon Pea (Red Gram) Fusarium Wilt & Pod Borer IPM",
    region: "Telangana",
    crop: "pigeon_pea",
    season: "Kharif",
    sourceAgency: "ICRISAT / PJTSAU",
    effectiveYear: 2025,
    chunkText:
      "One-sided yellowing and drying of branches with brown vascular discoloration indicate Fusarium wilt. Practice 2–3 year rotation with sorghum or maize and use wilt-resistant varieties. Install bird perches (15/acre) and pheromone traps for Helicoverpa pod borer. Spray NPV (HaNPV 250 LE/acre) or Azadirachtin 1500 ppm at 5 mL/L at 50% flowering before resorting to selective insecticides.",
    tags: ["wilting", "pest_damage", "root_rot", "fruit_drop", "rotation", "organic"],
  },
  {
    id: "doc-global-soil-ph-safety",
    title: "CIBRC Safety Rules, Banned Pesticides & Soil pH Compatibility Matrix",
    region: "All India",
    crop: "all",
    season: null,
    sourceAgency: "CIBRC / MoA&FW India",
    effectiveYear: 2025,
    chunkText:
      "Banned or strictly restricted pesticides in India include Endosulfan, DDT, Methyl Parathion, Phorate, Triazophos, Carbaryl (restricted), and Monocrotophos (banned on vegetables/chilli/fruits). Do not recommend banned actives under any circumstance. Respect Pre-Harvest Intervals (PHI) strictly before harvest. On acidic laterite soils (pH < 5.5), apply agricultural lime before phosphatic fertilizers to unlock fixed phosphorus. On alkaline vertisols (pH > 7.8), avoid surface urea losses and monitor iron/zinc fixation.",
    tags: ["safety", "phi", "banned", "laterite", "black_cotton", "ph", "cibrc"],
  },
  {
    id: "doc-global-organic-soil-health",
    title: "Organic Carbon, Composting & Low-Cost Regenerative Field Practices",
    region: "All India",
    crop: "all",
    season: null,
    sourceAgency: "ICAR-Indian Institute of Soil Science",
    effectiveYear: 2024,
    chunkText:
      "Soils with organic carbon below 0.5% respond strongly to well-decomposed FYM (4–5 tonnes/acre), vermicompost (1 t/acre), or green manuring (Dhaincha/Sunhemp incorporated at 45 days). Biofertilizers such as Azospirillum, PSB (Phosphate Solubilizing Bacteria), and Trichoderma viride reduce synthetic fertilizer need by 15–20% when mixed with compost rather than tank-mixed with chemical fungicides.",
    tags: ["organic", "chlorosis", "stunted_growth", "root_rot", "biofertilizer", "carbon"],
  },
  {
    id: "doc-global-weather-spray-window",
    title: "Smart Spraying Windows, Evapotranspiration (ET₀) & Drift Safety",
    region: "All India",
    crop: "all",
    season: null,
    sourceAgency: "IMD Agromet Advisory Division",
    effectiveYear: 2025,
    chunkText:
      "Avoid foliar spraying when rainfall probability exceeds 50% in the next 6 hours, wind speed exceeds 15 km/h (drift hazard), or ambient temperature exceeds 35°C (phytotoxicity/evaporation). Optimal spray windows are early morning (6:00–9:30 AM) or late afternoon (4:00–6:00 PM). Adjust irrigation interval directly from 7-day cumulative ET₀ minus effective rainfall, maintaining slight deficit during maturity to prevent fungal rot and lodging.",
    tags: ["irrigation", "weather", "spray", "safety", "et0"],
  },
];

let cachedDocs: EmbeddedAgronomyDoc[] | null = null;

export function getEmbeddedCorpus(): EmbeddedAgronomyDoc[] {
  if (!cachedDocs) {
    cachedDocs = RAW_AGRONOMY_CORPUS.map((doc) => ({
      ...doc,
      embeddingVector: embedText(
        `${doc.title} ${doc.crop} ${doc.region} ${doc.season ?? ""} ${doc.tags.join(" ")} ${doc.chunkText}`
      ),
    }));
  }
  return cachedDocs;
}
