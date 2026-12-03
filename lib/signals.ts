import type { CvSignals } from "./types";

// Encabezados de sección típicos (ES + EN). Se buscan como líneas cortas.
const SECTION_PATTERNS: Record<keyof CvSignals["secciones"], RegExp> = {
  perfil:
    /^(perfil( profesional)?|resumen( profesional)?|sobre m[ií]|acerca de m[ií]|summary|profile|about( me)?|objetivo( profesional)?|objective)\b/i,
  experiencia:
    /^(experiencia( laboral| profesional)?|historial laboral|trayectoria|(work |professional )?experience|employment( history)?|work history)\b/i,
  educacion:
    /^(educaci[oó]n|formaci[oó]n( acad[eé]mica)?|estudios|education|academic background)\b/i,
  habilidades:
    /^(habilidades|competencias|conocimientos|skills|tech(nical)? skills|stack( tecnol[oó]gico)?|tecnolog[ií]as|herramientas|aptitudes)\b/i,
  proyectos: /^(proyectos( personales| destacados)?|projects|portfolio)\b/i,
  idiomas: /^(idiomas|languages)\b/i,
  certificaciones:
    /^(certificaciones|certificados|cursos|certifications|licenses|courses)\b/i,
};

const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const PHONE = /(\+?\d[\d\s().-]{7,}\d)/;
const LINKEDIN = /linkedin\.com\/in\/|linkedin:/i;
const GITHUB = /github\.com\/|gitlab\.com\//i;
const PORTFOLIO =
  /(https?:\/\/|www\.)(?!.*(linkedin|github|gitlab))[a-z0-9-]+\.[a-z]{2,}/i;
const BULLET = /^\s*([•●▪◦‣\-–*·]|\d+[.)])\s+/;
// Números con contexto de impacto: %, $, x, k, M, "usuarios", etc.
const QUANT =
  /(\d+([.,]\d+)?\s?(%|x\b|k\b|m\b|mm\b|usd|u\$s|\$|ms\b|s\b|horas|hs|d[ií]as|semanas|meses|usuarios|clientes|personas|devs|desarrolladores|equipos?|proyectos|requests|transacciones|ventas))|((\$|usd|u\$s)\s?\d+)|(\b(reduc|aument|mejor|optimic|increment|baj|ahorr|crec|reduced|increased|improved|cut|saved|grew)\w*\b[^.\n]{0,40}\d)/i;

function cleanRatio(text: string): number {
  if (!text.length) return 0;
  // Caracteres "raros" que suelen aparecer cuando un PDF a dos columnas o con íconos se extrae mal
  const weird = text.match(/[^\p{L}\p{N}\s.,;:()@/+\-–—_'"´`¿?¡!%$#&*|•●▪◦‣·\[\]{}<>=~^\\]/gu)?.length ?? 0;
  // Palabras pegadas sin espacios (ej: "ExperienciaDesarrolladorReact")
  const glued = text.match(/\p{Ll}\p{Lu}\p{Ll}+\p{Lu}/gu)?.length ?? 0;
  const lines = text.split(/\n/).filter((l) => l.trim().length > 0);
  const tinyLines = lines.filter((l) => l.trim().length <= 2).length;
  const penalty =
    (weird / text.length) * 400 +
    (glued / Math.max(1, lines.length)) * 60 +
    (tinyLines / Math.max(1, lines.length)) * 60;
  return Math.max(0, Math.min(100, Math.round(100 - penalty)));
}

export function extractSignals(text: string, paginas: number | null): CvSignals {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const shortLines = lines.filter((l) => l.length > 0 && l.length <= 45);

  const secciones = Object.fromEntries(
    Object.entries(SECTION_PATTERNS).map(([k, re]) => [
      k,
      shortLines.some((l) => re.test(l.replace(/^[#\s\-–•*|:]+/, ""))),
    ])
  ) as CvSignals["secciones"];

  const palabras = text.split(/\s+/).filter((w) => /\p{L}/u.test(w)).length;
  const bulletLines = lines.filter((l) => BULLET.test(l));
  const logros = lines.filter((l) => l.length > 15 && QUANT.test(l)).length;

  const email = EMAIL.test(text);
  const telefono = PHONE.test(text.replace(EMAIL, ""));
  const linkedin = LINKEDIN.test(text);
  const github = GITHUB.test(text);
  const portfolio = PORTFOLIO.test(text);
  const calidad_texto = cleanRatio(text);

  // Score ATS determinístico (0-100)
  let score = 0;
  score += email ? 12 : 0;
  score += telefono ? 8 : 0;
  score += linkedin ? 5 : 0;
  score += secciones.experiencia ? 15 : 0;
  score += secciones.educacion ? 8 : 0;
  score += secciones.habilidades ? 12 : 0;
  score += secciones.perfil ? 4 : 0;
  // Largo: ideal 350-1100 palabras
  if (palabras >= 350 && palabras <= 1100) score += 10;
  else if (palabras >= 200 && palabras <= 1500) score += 5;
  // Logros cuantificados
  score += Math.min(10, logros * 2.5);
  // Páginas: ideal 1-2
  if (paginas === null || paginas <= 2) score += 4;
  else if (paginas === 3) score += 2;
  // Calidad del texto extraído (proxy de "parseable")
  score += Math.round((calidad_texto / 100) * 12);

  return {
    email,
    telefono,
    linkedin,
    github,
    portfolio,
    secciones,
    palabras,
    bullets: bulletLines.length,
    logros_cuantificados: logros,
    paginas,
    calidad_texto,
    score: Math.max(0, Math.min(100, Math.round(score))),
  };
}

/** Problemas objetivos detectados a partir de las señales (en el tono de la app). */
export function signalProblems(s: CvSignals): string[] {
  const out: string[] = [];
  if (!s.email) out.push("No se detecta un email de contacto: muchos ATS descartan el CV directamente.");
  if (!s.telefono) out.push("No se detecta teléfono de contacto.");
  if (!s.secciones.experiencia)
    out.push("No hay una sección con título estándar \"Experiencia\" (o \"Experience\"): el ATS puede no mapear tu historial laboral.");
  if (!s.secciones.habilidades)
    out.push("Falta una sección \"Habilidades\" / \"Skills\" explícita: es donde el ATS busca keywords primero.");
  if (!s.secciones.educacion)
    out.push("No se detecta una sección \"Educación\" con título estándar.");
  if (s.calidad_texto < 70)
    out.push("El texto extraído sale desordenado (posibles columnas, tablas o íconos): un ATS lo leería igual de mal.");
  if (s.palabras < 200) out.push(`El CV es muy corto (${s.palabras} palabras): falta contexto y keywords.`);
  if (s.palabras > 1500) out.push(`El CV es muy largo (${s.palabras} palabras): conviene sintetizar a 1-2 páginas.`);
  if (s.paginas !== null && s.paginas > 2) out.push(`Tiene ${s.paginas} páginas: el estándar IT es 1-2.`);
  if (s.logros_cuantificados < 2)
    out.push("Casi no hay logros cuantificados (%, tiempos, usuarios, $): los reclutadores y ATS priorizan impacto medible.");
  return out;
}

/** Resumen compacto de señales para darle contexto objetivo al LLM. */
export function signalsForPrompt(s: CvSignals): string {
  const yes = (b: boolean) => (b ? "sí" : "NO");
  const secs = Object.entries(s.secciones)
    .map(([k, v]) => `${k}: ${yes(v)}`)
    .join(", ");
  return [
    `- Email: ${yes(s.email)} · Teléfono: ${yes(s.telefono)} · LinkedIn: ${yes(s.linkedin)} · GitHub/GitLab: ${yes(s.github)} · Portfolio/web: ${yes(s.portfolio)}`,
    `- Secciones con título estándar detectadas → ${secs}`,
    `- Palabras: ${s.palabras} · Líneas con viñeta: ${s.bullets} · Líneas con logros cuantificados: ${s.logros_cuantificados}${s.paginas ? ` · Páginas: ${s.paginas}` : ""}`,
    `- Calidad del texto extraído (proxy de parseo ATS): ${s.calidad_texto}/100`,
    `- Score ATS determinístico calculado: ${s.score}/100`,
  ].join("\n");
}
