export type Lang = "en" | "es" | "auto";
export type Domain = "general" | "medical" | "legal";

const DICT: Record<"en" | "es", Record<Domain, string[]>> = {
  en: {
    general: ["appointment","available","because","between","children","communication","conversation","department","different","important","information","interpreter","language","meeting","morning","necessary","please","question","repeat","schedule","something","thank","understand","yesterday","tomorrow","whether","without","family","address","document"],
    medical: ["abdomen","abdominal","allergy","allergies","antibiotic","appointment","blood","breathing","cardiology","chest","chronic","diabetes","diagnosis","dizziness","emergency","fever","headache","hypertension","infection","inflammation","injection","insulin","medication","nausea","pain","patient","pharmacy","prescription","pressure","symptoms","swelling","surgery","treatment","vomiting"],
    legal: ["affidavit","attorney","bail","charges","contract","counsel","court","custody","defendant","deposition","evidence","hearing","judge","jurisdiction","lawsuit","objection","plaintiff","plea","prosecutor","sentence","settlement","statement","subpoena","sustained","testimony","verdict","witness","warrant"],
  },
  es: {
    general: ["ahora","además","bueno","cita","comunicación","conversación","departamento","diferente","dirección","documento","entender","entonces","familia","gracias","importante","información","intérprete","idioma","mañana","necesario","pregunta","porque","repetir","reunión","también","todavía","usted"],
    medical: ["abdomen","abdominal","alergia","alergias","antibiótico","cardiología","cirugía","crónico","diabetes","diagnóstico","dolor","emergencia","enfermedad","fiebre","hinchazón","hipertensión","infección","inflamación","inyección","insulina","mareo","medicamento","náusea","paciente","farmacia","presión","receta","respiración","sangre","síntomas","tratamiento","vómito"],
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
