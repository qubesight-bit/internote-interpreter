export type Lang = "en" | "es" | "auto";
export type Domain = "general" | "medical" | "legal";

const DICT: Record<"en" | "es", Record<Domain, string[]>> = {
  en: {
    general: ["appointment","available","because","between","children","communication","conversation","department","different","important","information","interpreter","language","meeting","morning","necessary","please","question","repeat","schedule","something","thank","understand","yesterday","tomorrow","whether","without","family","address","document"],
    medical: ["abdomen","abdominal","allergy","allergies","antibiotic","appointment","blood","breathing","cardiology","chest","chronic","diabetes","diagnosis","dizziness","emergency","fever","headache","hypertension","infection","inflammation","injection","insulin","medication","nausea","pain","patient","pharmacy","prescription","pressure","symptoms","swelling","surgery","treatment","vomiting","experiencing","experienced","severe","shortness","stomach","throat","taking","feeling","weeks","days","doctor","nurse","history","medical","morning","night"],
    legal: ["affidavit","attorney","bail","charges","contract","counsel","court","custody","defendant","deposition","evidence","hearing","judge","jurisdiction","lawsuit","objection","plaintiff","plea","prosecutor","sentence","settlement","statement","subpoena","sustained","testimony","verdict","witness","warrant"],
  },
  es: {
    general: ["ahora","además","bueno","cita","comunicación","conversación","departamento","diferente","dirección","documento","entender","entonces","familia","gracias","importante","información","intérprete","idioma","mañana","necesario","pregunta","porque","repetir","reunión","también","todavía","usted"],
    medical: ["abdomen","abdominal","alergia","alergias","antibiótico","cardiología","cirugía","crónico","diabetes","diagnóstico","dolor","emergencia","enfermedad","fiebre","hinchazón","hipertensión","infección","inflamación","inyección","insulina","mareo","medicamento","náusea","paciente","farmacia","presión","receta","respiración","sangre","síntomas","tratamiento","vómito","paciente","presenta","presentando","severo","abdominal","estómago","garganta","tomando","sintiendo","semanas","días","médico","enfermera","historial","cabeza","pecho"],
    legal: ["abogado","acusado","audiencia","contrato","corte","custodia","declaración","demandante","demanda","evidencia","fianza","fiscal","juez","jurisdicción","juramento","objeción","sentencia","testigo","testimonio","tribunal","veredicto","orden"],
  },
};

const ES_HINTS = /[ñáéíóú¿¡]|\b(el|la|los|las|que|de|y|en|usted|tiene|dolor|por|para|con|es|está)\b/gi;
const EN_HINTS = /\b(the|and|is|are|you|have|of|to|with|for|this|that|pain|what)\b/gi;

export function detectLang(text: string): "en" | "es" {
  const sample = text.slice(-300);
  const es = sample.match(ES_HINTS)?.length ?? 0;
  const en = sample.match(EN_HINTS)?.length ?? 0;
  return es > en ? "es" : "en";
}

export function resolveLang(lang: Lang, text: string): "en" | "es" {
  return lang === "auto" ? detectLang(text) : lang;
}

/** Word prefix immediately before the cursor (only if cursor is at end of word). */
export function currentPrefix(text: string, cursor: number): string {
  const after = text.slice(cursor, cursor + 1);
  if (after && /[\p{L}]/u.test(after)) return "";
  const m = text.slice(0, cursor).match(/[\p{L}]+$/u);
  return m ? m[0] : "";
}

export function dictionarySuggestions(prefix: string, lang: "en" | "es", domain: Domain, max = 5): string[] {
  if (prefix.length < 2) return [];
  const p = prefix.toLowerCase();
  const pool = [...DICT[lang][domain], ...DICT[lang].general];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const w of pool) {
    if (w.startsWith(p) && w !== p && !seen.has(w)) {
      seen.add(w);
      out.push(w);
      if (out.length >= max) break;
    }
  }
  return out;
}

/** Applies the casing of what the user typed to the suggestion's remainder. */
export function completionSuffix(prefix: string, word: string): string {
  const rest = word.slice(prefix.length);
  return prefix.length > 1 && prefix === prefix.toUpperCase() ? rest.toUpperCase() : rest;
}

export const MAX_CONTEXT = 450;
export function buildContext(text: string, cursor: number): string {
  return text.slice(Math.max(0, cursor - MAX_CONTEXT), cursor);
}

const NEGATIONS = /\b(no|not|never|none|denies|denied|without|negative|sin|nunca|niega|ningún|ninguna|nada|tampoco|jamás)\b|n't/i;

/** Clean a remote suggestion: short suffix only; reject numbers and negations. */
export function sanitizeRemote(raw: string, maxWords = 6, maxChars = 48): string {
  let s = (raw ?? "").replace(/\r/g, "").split("\n")[0] ?? "";
  s = s.replace(/^["'`“”]+|["'`“”]+$/g, "");
  if (!s.trim()) return "";
  if (/\d/.test(s)) return "";
  if (NEGATIONS.test(s)) return "";
  const words = s.trim().split(/\s+/).slice(0, maxWords);
  const lead = /^\s/.test(s) ? " " : "";
  const out = lead + words.join(" ");
  return out.length > maxChars ? "" : out;
}

export function wordCount(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

/** Preceding word -> likely next words (ranked). */
const COLLOC: Record<string, string[]> = {
  the: ["patient","pain","doctor","medication","defendant","court","judge","witness"],
  a: ["patient","history","prescription","fever","headache","witness","statement"],
  been: ["experiencing","taking","feeling","diagnosed","prescribed"],
  has: ["been","experienced","had","a"],
  have: ["been","experienced","pain","a"],
  severe: ["abdominal","pain","headache","chest","nausea","dizziness","swelling"],
  abdominal: ["pain","swelling","surgery"],
  chest: ["pain","pressure"],
  blood: ["pressure","test","sugar"],
  of: ["breath","pain","the","medication"],
  shortness: ["of"],
  high: ["blood","fever","pressure"],
  el: ["paciente","dolor","médico","juez","acusado","testigo"],
  la: ["paciente","presión","receta","fiebre","corte","sentencia"],
  dolor: ["abdominal","de","pecho","cabeza"],
  de: ["cabeza","pecho","estómago","sangre"],
  está: ["presentando","tomando","sintiendo"],
  severo: ["dolor","abdominal"],
};

/** Common misspellings -> correct word. */
const MISSPELL: Record<string, string> = {
  abdomnal: "abdominal", abdominial: "abdominal", abdomen: "abdomen", experincing: "experiencing", expirencing: "experiencing", experiancing: "experiencing",
  paitent: "patient", pateint: "patient", patiant: "patient", medicaiton: "medication", perscription: "prescription", presciption: "prescription",
  diabetis: "diabetes", nausia: "nausea", dizzyness: "dizziness", hypertention: "hypertension", symtoms: "symptoms", simptoms: "symptoms",
  sintomas: "síntomas", diagnostico: "diagnóstico", medico: "médico", tratamieto: "tratamiento", pasiente: "paciente", precion: "presión",
};

export type Candidate = { word: string; fix?: boolean };

function prevWord(before: string): string {
  const m = before.replace(/[\p{L}]+$/u, "").match(/([\p{L}]+)[^\p{L}]*$/u);
  return m?.[1]?.toLowerCase() ?? "";
}

function lev(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)] as number[]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length]![b.length]!;
}

/** Context-ranked word completions for the word being typed before the cursor. */
export function rankCandidates(textBefore: string, lang: "en" | "es", domain: Domain, max = 5): Candidate[] {
  const prefix = currentPrefix(textBefore, textBefore.length);
  if (!prefix) return [];
  const p = prefix.toLowerCase();
  const prev = prevWord(textBefore);
  const colloc = COLLOC[prev] ?? [];
  const pool = [...DICT[lang][domain], ...DICT[lang].general, ...Object.keys(COLLOC).filter((w) => w.length > 3)];
  const scored = new Map<string, number>();
  pool.forEach((w, i) => {
    if (w.startsWith(p) && w !== p) {
      const ci = colloc.indexOf(w);
      const score = (ci >= 0 ? 1000 - ci * 10 : 0) + (i < DICT[lang][domain].length ? 100 : 0) - i * 0.01 - w.length * 0.1;
      scored.set(w, Math.max(scored.get(w) ?? -Infinity, score));
    }
  });
  const out: Candidate[] = [...scored.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([word]) => ({ word }));
  // Misspellings: known table, then fuzzy match for longer prefixes.
  const known = MISSPELL[p];
  if (known && known !== p) out.unshift({ word: known, fix: true });
  else if (out.length === 0 && p.length >= 4) {
    const fuzzy = [...new Set(pool)].filter((w) => w.length >= p.length && lev(p, w.slice(0, p.length)) === 1).slice(0, 3);
    fuzzy.forEach((word) => out.push({ word, fix: true }));
  }
  return out.slice(0, max);
}

/** Merge a remote single-word suggestion: promote if it matches, else prepend if valid prefix match. */
export function mergeRemote(local: Candidate[], remoteWord: string, prefix: string): Candidate[] {
  const w = remoteWord.trim().toLowerCase().replace(/[^\p{L}]/gu, "");
  if (!w || !prefix || !w.startsWith(prefix.toLowerCase()) || w === prefix.toLowerCase()) return local;
  if (NEGATIONS.test(w)) return local;
  return [{ word: w }, ...local.filter((c) => c.word !== w)].slice(0, 5);
}
