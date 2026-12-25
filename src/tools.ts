export interface CsvColumnProfile { name: string; nonEmpty: number; missing: number; unique: number; numericCount: number; numericMin: number | null; numericMax: number | null; numericMean: number | null; examples: string[] }
export interface CsvProfileResult { [key: string]: unknown; rows: number; columns: number; duplicateRows: number; delimiter: string; profile: CsvColumnProfile[]; warnings: string[] }
function parseCsv(text: string, delimiter: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) { const ch = text[i], next = text[i + 1];
    if (quoted) { if (ch === '"' && next === '"') { field += '"'; i++; } else if (ch === '"') quoted = false; else field += ch; }
    else if (ch === '"') quoted = true;
    else if (ch === delimiter) { row.push(field.trim()); field = ""; }
    else if (ch === "\n") { row.push(field.trim()); rows.push(row); row = []; field = ""; }
    else if (ch !== "\r") field += ch;
  }
  if (field.length || row.length) { row.push(field.trim()); rows.push(row); }
  return rows.filter((r) => r.some((v) => v !== ""));
}
export function csvProfile(csv: string, delimiter?: string): CsvProfileResult {
  if (csv.length > 200_000) throw new Error("CSV input exceeds 200,000 characters");
  const firstLine = csv.split(/\r?\n/, 1)[0] ?? "";
  const detected = delimiter ?? [",", ";", "\t", "|"].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0];
  const parsed = parseCsv(csv, detected); if (!parsed.length) throw new Error("CSV has no rows");
  const headers = parsed[0].map((h, i) => h || `column_${i + 1}`); const data = parsed.slice(1); const warnings: string[] = [];
  if (data.some((r) => r.length !== headers.length)) warnings.push("Some rows have a different number of fields than the header.");
  const seen = new Set<string>(); let duplicateRows = 0;
  for (const r of data) { const key = JSON.stringify(r); if (seen.has(key)) duplicateRows++; else seen.add(key); }
  const profile = headers.map((name, idx) => {
    const values = data.map((r) => r[idx] ?? ""); const nonEmptyValues = values.filter(Boolean);
    const nums = nonEmptyValues.map((v) => Number(v.replace(/\s/g, "").replace(",", "."))).filter(Number.isFinite);
    return { name, nonEmpty: nonEmptyValues.length, missing: values.length - nonEmptyValues.length, unique: new Set(nonEmptyValues).size, numericCount: nums.length, numericMin: nums.length ? Math.min(...nums) : null, numericMax: nums.length ? Math.max(...nums) : null, numericMean: nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null, examples: [...new Set(nonEmptyValues)].slice(0, 3) };
  });
  return { rows: data.length, columns: headers.length, duplicateRows, delimiter: detected === "\t" ? "tab" : detected, profile, warnings };
}
export interface SourceInput { title: string; url: string; publisher?: string; publishedAt?: string; accessedAt?: string; note?: string }
export interface SourceLogResult { [key: string]: unknown; count: number; duplicatesRemoved: number; invalidUrls: string[]; markdown: string; csv: string }
const csvCell = (v: string) => `"${v.replaceAll('"', '""')}"`;
export function sourceLog(sources: SourceInput[]): SourceLogResult {
  if (sources.length > 100) throw new Error("Maximum 100 sources per call");
  const invalidUrls: string[] = []; const seen = new Set<string>(); const clean: SourceInput[] = [];
  for (const s of sources) { let normalized = "";
    try { const u = new URL(s.url); if (!["http:", "https:"].includes(u.protocol)) throw new Error(); u.hash = ""; normalized = u.toString(); }
    catch { invalidUrls.push(s.url); continue; }
    if (seen.has(normalized)) continue; seen.add(normalized); clean.push({ ...s, url: normalized });
  }
  const duplicatesRemoved = sources.length - clean.length - invalidUrls.length;
  const markdown = ["| # | Source | Publisher | Published | Accessed | Note |", "|---:|---|---|---|---|---|", ...clean.map((s, i) => `| ${i + 1} | [${s.title.replaceAll("|", "\\|")}](${s.url}) | ${s.publisher ?? ""} | ${s.publishedAt ?? ""} | ${s.accessedAt ?? ""} | ${(s.note ?? "").replaceAll("|", "\\|")} |`)].join("\n");
  const csv = ["title,url,publisher,published_at,accessed_at,note", ...clean.map((s) => [s.title, s.url, s.publisher ?? "", s.publishedAt ?? "", s.accessedAt ?? "", s.note ?? ""].map(csvCell).join(","))].join("\n");
  return { count: clean.length, duplicatesRemoved, invalidUrls, markdown, csv };
}
const PROVINCES: Record<string, string> = { "11":"Aceh","12":"Sumatera Utara","13":"Sumatera Barat","14":"Riau","15":"Jambi","16":"Sumatera Selatan","17":"Bengkulu","18":"Lampung","19":"Kepulauan Bangka Belitung","21":"Kepulauan Riau","31":"DKI Jakarta","32":"Jawa Barat","33":"Jawa Tengah","34":"DI Yogyakarta","35":"Jawa Timur","36":"Banten","51":"Bali","52":"Nusa Tenggara Barat","53":"Nusa Tenggara Timur","61":"Kalimantan Barat","62":"Kalimantan Tengah","63":"Kalimantan Selatan","64":"Kalimantan Timur","65":"Kalimantan Utara","71":"Sulawesi Utara","72":"Sulawesi Tengah","73":"Sulawesi Selatan","74":"Sulawesi Tenggara","75":"Gorontalo","76":"Sulawesi Barat","81":"Maluku","82":"Maluku Utara","91":"Papua Barat","92":"Papua","93":"Papua Selatan","94":"Papua Tengah","95":"Papua Pegunungan","96":"Papua Barat Daya" };
export interface ProvinceResult { [key: string]: unknown; code: string; province: string | null; matches: { code: string; province: string }[] }
export function provinceLookup(query: string): ProvinceResult {
  const q = query.trim().toLowerCase();
  const matches = Object.entries(PROVINCES).filter(([code, name]) => code === q || name.toLowerCase().includes(q)).map(([code, province]) => ({ code, province }));
  return { code: /^\d{2}$/.test(q) ? q : "", province: PROVINCES[q] ?? (matches.length === 1 ? matches[0].province : null), matches };
}
export interface RupiahResult { [key: string]: unknown; input: string; amountIdr: number | null; formatted: string | null; valid: boolean }
export function parseRupiah(input: string): RupiahResult {
  const s = input.trim().toLowerCase().replace(/^rp\.?\s*/, "");
  const mult = /(miliar|milyar|b)$/.test(s) ? 1e9 : /(juta|jt)$/.test(s) ? 1e6 : /(ribu|rb|k)$/.test(s) ? 1e3 : 1;
  const numeric = s.replace(/(miliar|milyar|juta|ribu|jt|rb|k|b)$/, "").trim();
  let normalized = numeric.replace(/\s/g, "");
  normalized = mult > 1 ? normalized.replace(",", ".") : normalized.replace(/\./g, "").replace(",", ".");
  const value = Number(normalized); const valid = Number.isFinite(value) && value >= 0 && normalized !== "";
  const amount = valid ? Math.round(value * mult) : null;
  return { input, amountIdr: amount, formatted: amount === null ? null : `Rp${amount.toLocaleString("id-ID")}`, valid };
}
export interface PhoneResult { [key: string]: unknown; input: string; e164: string | null; national: string | null; validIndonesianMobile: boolean }
export function normalizeIndonesianPhone(input: string): PhoneResult {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("62")) digits = digits.slice(2); else if (digits.startsWith("0")) digits = digits.slice(1);
  const valid = /^8\d{8,12}$/.test(digits);
  return { input, e164: valid ? `+62${digits}` : null, national: valid ? `0${digits}` : null, validIndonesianMobile: valid };
}
