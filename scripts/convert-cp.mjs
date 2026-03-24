import csv from "csvtojson";
import fs from "fs";
import path from "path";

// Uso: node convert-cp.mjs estado1.csv estado2.csv ...
const inputs = process.argv.slice(2);
if (inputs.length === 0) {
  console.error("Uso: node convert-cp.mjs <archivo1.csv> <archivo2.csv> ...");
  process.exit(1);
}

function pick(row, candidates) {
  for (const c of candidates) {
    const key = Object.keys(row).find(
      (k) => k.trim().toLowerCase() === c.trim().toLowerCase()
    );
    if (key) return String(row[key]).trim();
  }
  return "";
}

function isCp(val) {
  return /^\d{5}$/.test(val);
}

async function loadCsv(file) {
  return csv({
    trim: true,
    ignoreEmpty: true,
    checkType: false, // todo como string
  }).fromFile(file);
}

const allRows = [];
for (const file of inputs) {
  if (!fs.existsSync(file)) {
    console.warn(`⚠️  No existe: ${file} (se omite)`);
    continue;
  }
  console.log(`Leyendo ${file} …`);
  const rows = await loadCsv(file);
  allRows.push(...rows);
}

if (allRows.length === 0) {
  console.error("No se leyeron filas desde los CSV proporcionados.");
  process.exit(1);
}

// Mapear a estructura mínima { cp, municipio, asentamiento }
const flat = [];
for (const r of allRows) {
  const cp = pick(r, ["d_codigo", "codigo", "cp", "Código Postal"]);
  const municipio = pick(r, ["D_mnpio", "municipio", "Municipio"]);
  const asentamiento = pick(r, ["d_asenta", "asentamiento", "Colonia", "Asentamiento"]);

  if (!isCp(cp)) continue;
  if (!municipio) continue;
  if (!asentamiento) continue;

  flat.push({ cp, municipio, asentamiento });
}

// Deduplicar
const seen = new Set();
const flatDedup = flat.filter((row) => {
  const key = `${row.cp}|${row.municipio}|${row.asentamiento}`.toLowerCase();
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
});

// Agrupado por CP: { "01234": { municipio, asentamientos: [...] } }
const grouped = {};
for (const { cp, municipio, asentamiento } of flatDedup) {
  if (!grouped[cp]) grouped[cp] = { municipio, asentamientos: [] };
  if (!grouped[cp].asentamientos.includes(asentamiento)) {
    grouped[cp].asentamientos.push(asentamiento);
  }
}

// Escribir archivos
const outDir = path.join("src", "data");
fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(
  path.join(outDir, "codigos_flat.json"),
  JSON.stringify(flatDedup, null, 2),
  "utf8"
);
fs.writeFileSync(
  path.join(outDir, "codigos_por_cp.json"),
  JSON.stringify(grouped, null, 2),
  "utf8"
);

console.log(`✅ Conversión completa:
- codigos_flat.json: ${flatDedup.length} filas
- codigos_por_cp.json: ${Object.keys(grouped).length} CPs
`);