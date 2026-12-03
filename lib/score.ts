import type { AnalysisResult, RequisitoCheck } from "./types";

/** % de requisitos cumplidos (Parcial cuenta medio punto). null si no hay requisitos. */
export function requisitosRatio(reqs: RequisitoCheck[]): number | null {
  if (!reqs.length) return null;
  const pts = reqs.reduce((acc, r) => {
    if (r.cumple === "Sí") return acc + 1;
    if (r.cumple === "Parcial") return acc + 0.5;
    return acc;
  }, 0);
  return Math.round((pts / reqs.length) * 100);
}

/**
 * Score 0-100 para rankear candidatos. Prioriza, en orden:
 * 1. match contra el puesto objetivo (ya anclado a los requisitos del JD),
 * 2. % de requisitos cumplidos, 3. mejor rol compatible, 4. ATS.
 */
export function computeCandidateScore(a: AnalysisResult): number {
  if (a.match_objetivo) return a.match_objetivo.porcentaje_match;
  const req = requisitosRatio(a.requisitos_check);
  if (req !== null) return req;
  if (a.roles_compatibles.length > 0) return a.roles_compatibles[0].porcentaje_match;
  return a.ats.score;
}

export type Tone = "good" | "mid" | "bad";

export function toneOf(v: number, good = 75, mid = 50): Tone {
  if (v >= good) return "good";
  if (v >= mid) return "mid";
  return "bad";
}

export const TONE_TEXT: Record<Tone, string> = {
  good: "text-accent-green",
  mid: "text-accent-yellow",
  bad: "text-accent-red",
};

export const TONE_BAR: Record<Tone, string> = {
  good: "bg-accent-green",
  mid: "bg-accent-yellow",
  bad: "bg-accent-red",
};

export const TONE_SOFT: Record<Tone, string> = {
  good: "bg-accent-green/10 border-accent-green/35 text-accent-green",
  mid: "bg-accent-yellow/10 border-accent-yellow/35 text-accent-yellow",
  bad: "bg-accent-red/10 border-accent-red/35 text-accent-red",
};

/** Nombre a mostrar para un candidato: el detectado en el CV o el archivo sin extensión. */
export function displayName(a: AnalysisResult | null, fileName: string): string {
  const n = a?.candidato?.nombre?.trim();
  if (n) return n;
  return fileName.replace(/\.(pdf|docx|txt)$/i, "");
}
