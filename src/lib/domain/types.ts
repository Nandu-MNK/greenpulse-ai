export type SupportedLang = "en" | "te" | "hi" | "ta" | "mr";
export type UnitSystem = "local" | "metric";
export type AdvisoryTone = "concise" | "detailed";

export const SUPPORTED_LANGUAGES: {
  code: SupportedLang;
  label: string;
  nativeLabel: string;
  dir: "ltr" | "rtl";
}[] = [
  { code: "en", label: "English", nativeLabel: "English", dir: "ltr" },
  { code: "te", label: "Telugu", nativeLabel: "తెలుగు", dir: "ltr" },
  { code: "hi", label: "Hindi", nativeLabel: "हिन्दी", dir: "ltr" },
  { code: "ta", label: "Tamil", nativeLabel: "தமிழ்", dir: "ltr" },
  { code: "mr", label: "Marathi", nativeLabel: "मराठी", dir: "ltr" },
];

export const SOIL_TYPES = [
  { value: "alluvial", label: "Alluvial", typicalPh: 7.2, drainage: "Moderate-Good" },
  { value: "black_cotton", label: "Black Cotton (Vertisol)", typicalPh: 8.1, drainage: "Slow (Shrink-Swell)" },
  { value: "red_loamy", label: "Red Loamy", typicalPh: 6.3, drainage: "Good" },
  { value: "laterite", label: "Laterite", typicalPh: 5.5, drainage: "Rapid" },
  { value: "sandy", label: "Sandy / Coastal", typicalPh: 6.8, drainage: "Very Rapid" },
] as const;

export const IRRIGATION_TYPES = [
  { value: "canal", label: "Canal" },
  { value: "borewell", label: "Borewell" },
  { value: "drip", label: "Drip / Micro" },
  { value: "rainfed", label: "Rainfed" },
] as const;

export const SEASONS = [
  { value: "Kharif", label: "Kharif (Jun–Oct)" },
  { value: "Rabi", label: "Rabi (Nov–Mar)" },
  { value: "Zaid", label: "Zaid (Mar–Jun)" },
] as const;

export const CROP_STAGES = [
  { value: "land_prep", label: "Land Preparation" },
  { value: "germination", label: "Germination / Nursery" },
  { value: "vegetative", label: "Vegetative / Tillering" },
  { value: "flowering", label: "Flowering / Panicle" },
  { value: "fruiting_grain_fill", label: "Fruiting / Grain Fill" },
  { value: "maturity_harvest", label: "Maturity / Near Harvest" },
] as const;

export const CROPS = [
  { value: "paddy", label: "Paddy / Rice", localHint: "Oryza sativa", seasons: ["Kharif", "Rabi"] },
  { value: "chilli", label: "Chilli", localHint: "Capsicum annuum", seasons: ["Kharif", "Rabi"] },
  { value: "cotton", label: "Cotton", localHint: "Gossypium hirsutum", seasons: ["Kharif"] },
  { value: "maize", label: "Maize", localHint: "Zea mays", seasons: ["Kharif", "Rabi", "Zaid"] },
  { value: "groundnut", label: "Groundnut", localHint: "Arachis hypogaea", seasons: ["Kharif", "Rabi"] },
  { value: "turmeric", label: "Turmeric", localHint: "Curcuma longa", seasons: ["Kharif"] },
  { value: "sugarcane", label: "Sugarcane", localHint: "Saccharum officinarum", seasons: ["Kharif", "Rabi"] },
  { value: "wheat", label: "Wheat", localHint: "Triticum aestivum", seasons: ["Rabi"] },
  { value: "tomato", label: "Tomato", localHint: "Solanum lycopersicum", seasons: ["Kharif", "Rabi", "Zaid"] },
  { value: "pigeon_pea", label: "Pigeon Pea (Red Gram)", localHint: "Cajanus cajan", seasons: ["Kharif"] },
] as const;

export const SYMPTOMS = [
  { value: "chlorosis", label: "Chlorosis (Yellowing)" },
  { value: "leaf_spot", label: "Leaf Spot / Blight" },
  { value: "wilting", label: "Wilting / Drooping" },
  { value: "lodging", label: "Lodging (Stem Fall)" },
  { value: "pest_damage", label: "Pest Damage / Chewing" },
  { value: "leaf_curl", label: "Leaf Curl / Thrips" },
  { value: "root_rot", label: "Root / Collar Rot" },
  { value: "stunted_growth", label: "Stunted Growth" },
  { value: "fruit_drop", label: "Flower / Fruit Drop" },
  { value: "powdery_mildew", label: "Powdery / White Coating" },
] as const;

export interface RegionPreset {
  id: string;
  state: string;
  district: string;
  village: string;
  lat: number;
  lng: number;
  defaultSoil: SoilType;
  agroZone: string;
  kvkContact: string;
}

export const REGION_PRESETS: RegionPreset[] = [
  {
    id: "ap-sontyam",
    state: "Andhra Pradesh",
    district: "Visakhapatnam",
    village: "Sontyam",
    lat: 17.8781,
    lng: 83.2712,
    defaultSoil: "red_loamy",
    agroZone: "North Coastal AP",
    kvkContact: "KVK Kondempudi / ANGRAU Anakapalle (08924-223108)",
  },
  {
    id: "ap-guntur",
    state: "Andhra Pradesh",
    district: "Guntur",
    village: "Lam",
    lat: 16.3645,
    lng: 80.4316,
    defaultSoil: "black_cotton",
    agroZone: "Krishna Zone",
    kvkContact: "RARS Lam, Guntur (0863-2524017)",
  },
  {
    id: "ts-warangal",
    state: "Telangana",
    district: "Warangal",
    village: "Mamnoor",
    lat: 17.9265,
    lng: 79.6022,
    defaultSoil: "red_loamy",
    agroZone: "Central Telangana",
    kvkContact: "RARS Warangal / PJTSAU (0870-2865181)",
  },
  {
    id: "mh-nagpur",
    state: "Maharashtra",
    district: "Nagpur",
    village: "Kalmeshwar",
    lat: 21.2361,
    lng: 78.9022,
    defaultSoil: "black_cotton",
    agroZone: "Central Vidarbha",
    kvkContact: "CICR Nagpur (07103-275536)",
  },
  {
    id: "tn-coimbatore",
    state: "Tamil Nadu",
    district: "Coimbatore",
    village: "Thondamuthur",
    lat: 10.9902,
    lng: 76.8279,
    defaultSoil: "red_loamy",
    agroZone: "Western Zone TN",
    kvkContact: "TNAU Coimbatore (0422-6611200)",
  },
  {
    id: "ap-eastgodavari",
    state: "Andhra Pradesh",
    district: "East Godavari",
    village: "Maruteru",
    lat: 16.6291,
    lng: 81.7375,
    defaultSoil: "alluvial",
    agroZone: "Godavari Delta",
    kvkContact: "APRI Maruteru (08819-246283)",
  },
  {
    id: "pb-ludhiana",
    state: "Punjab",
    district: "Ludhiana",
    village: "Jagraon",
    lat: 30.7885,
    lng: 75.4754,
    defaultSoil: "alluvial",
    agroZone: "Central Plain Punjab",
    kvkContact: "PAU Ludhiana Kisan Call (0161-2401960)",
  },
  {
    id: "ap-anantapur",
    state: "Andhra Pradesh",
    district: "Anantapur",
    village: "Reddipalli",
    lat: 14.6819,
    lng: 77.6006,
    defaultSoil: "sandy",
    agroZone: "Scarce Rainfall Zone",
    kvkContact: "ARS Anantapur / ANGRAU (08554-200418)",
  },
];

export type SoilType = (typeof SOIL_TYPES)[number]["value"];
export type IrrigationType = (typeof IRRIGATION_TYPES)[number]["value"];
export type SeasonType = (typeof SEASONS)[number]["value"];
export type CropStage = (typeof CROP_STAGES)[number]["value"];
export type CropName = (typeof CROPS)[number]["value"];
export type SymptomKey = (typeof SYMPTOMS)[number]["value"];
export type OutcomeStatus = "applied" | "partial" | "skipped" | "issue";
