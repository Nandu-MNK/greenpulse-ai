import fs from "fs";
import path from "path";
import { getEmbeddedCorpus } from "../src/lib/rag/corpus";
import { SEED_FARMERS, SEED_PLOTS } from "../src/lib/db/seed-data";

const esc = (s: string | null | undefined): string =>
  s === null || s === undefined ? "NULL" : `'${String(s).replace(/'/g, "''")}'`;

const lines: string[] = [];

for (const f of SEED_FARMERS) {
  lines.push(
    `INSERT INTO public."FarmerProfile" ("id","name","phoneOrEmail","preferredLang","unitSystem") VALUES (${esc(f.id)},${esc(f.name)},${esc(f.phoneOrEmail)},${esc(f.preferredLang)},${esc(f.unitSystem)}) ON CONFLICT ("id") DO UPDATE SET "name"=EXCLUDED."name","preferredLang"=EXCLUDED."preferredLang","unitSystem"=EXCLUDED."unitSystem";`
  );
}

for (const p of SEED_PLOTS) {
  lines.push(
    `INSERT INTO public."FarmPlot" ("id","farmerId","label","state","district","village","lat","lng","areaAcres","soilType","soilPh","irrigationType") VALUES (${esc(p.id)},${esc(p.farmerId)},${esc(p.label)},${esc(p.state)},${esc(p.district)},${esc(p.village ?? "")},${p.lat},${p.lng},${p.areaAcres},${esc(p.soilType)},${p.soilPh ?? "NULL"},${esc(p.irrigationType)}) ON CONFLICT ("id") DO UPDATE SET "label"=EXCLUDED."label","areaAcres"=EXCLUDED."areaAcres","soilType"=EXCLUDED."soilType","soilPh"=EXCLUDED."soilPh";`
  );
}

for (const d of getEmbeddedCorpus()) {
  const vecJson = JSON.stringify(d.embeddingVector);
  const tagsJson = JSON.stringify(d.tags);
  lines.push(
    `INSERT INTO public."AgronomyDocument" ("id","title","region","crop","season","sourceAgency","effectiveYear","chunkText","tagsJson","embeddingVector","embedding") VALUES (${esc(d.id)},${esc(d.title)},${esc(d.region)},${esc(d.crop)},${esc(d.season)},${esc(d.sourceAgency)},${d.effectiveYear},${esc(d.chunkText)},${esc(tagsJson)}::jsonb,${esc(vecJson)}::jsonb,${esc(vecJson)}::extensions.vector(128)) ON CONFLICT ("id") DO UPDATE SET "title"=EXCLUDED."title","chunkText"=EXCLUDED."chunkText","embeddingVector"=EXCLUDED."embeddingVector","embedding"=EXCLUDED."embedding","tagsJson"=EXCLUDED."tagsJson";`
  );
}

const outPath = path.join(
  "C:/Users/madda/.gemini/antigravity/brain/a1b8ab80-3887-4004-a0a1-ecf6c69dd504/scratch",
  "supabase_seed.sql"
);
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, lines.join("\n"), "utf-8");
console.log(`Generated ${lines.length} SQL statements -> ${outPath} (${fs.statSync(outPath).size} bytes)`);
