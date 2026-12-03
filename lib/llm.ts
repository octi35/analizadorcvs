import type {
  AnalysisResult,
  AtsEstado,
  CalidadCv,
  Candidato,
  CumpleEstado,
  CvSignals,
  HabilidadSumar,
  MatchObjetivo,
  Prioridad,
  PuntoMejora,
  Reescritura,
  RequisitoCheck,
  RoleMatch,
  Seniority,
  TipoHabilidad,
  Veredicto,
} from "./types";
import { requisitosRatio } from "./score";
import { extractSignals, signalProblems, signalsForPrompt } from "./signals";

export * from "./types";
export { computeCandidateScore } from "./score";

// Modelo principal configurable + respaldo automático si el principal no existe o falla.
export const LLM_MODEL = process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";
const FALLBACK_MODELS = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"];
const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const MAX_CV_CHARS = 14000;
const MAX_JD_CHARS = 5000;

const SYSTEM_PROMPT = `Sos un Tech Recruiter senior y career coach con 15 años evaluando perfiles IT en LATAM y para empresas globales. Sos riguroso, específico y honesto: cada afirmación que hacés se apoya en algo que efectivamente aparece en el CV. Nunca inventás experiencia, empresas, tecnologías ni años que no estén escritos. Nunca das consejos genéricos ("mejorá tu CV", "agregá más detalle"): siempre decís QUÉ cambiar, DÓNDE y CÓMO, citando el CV. Respondés ÚNICAMENTE con un objeto JSON válido que siga exactamente el esquema pedido, sin markdown ni texto fuera del JSON.`;

function todayLabel(): string {
  return new Date().toLocaleDateString("es-AR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

// Términos que no son keywords técnicas (el modelo a veces los cuela igual)
const NON_KEYWORD =
  /\b(a[nñ]os?|years?|remot[oe]|remote|h[ií]brido|hybrid|presencial|on.?site|senior|junior|semi|ssr|trainee|ingl[eé]s|english|espa[nñ]ol|spanish|b1|b2|c1|c2)\b|\d\s*\+/i;

function buildUserPrompt(
  cvText: string,
  jobPosition: string,
  jobDescription: string,
  signals: CvSignals
): string {
  const hasTarget = jobPosition.length > 0;
  const hasJD = jobDescription.length > 0;

  const targetLine = hasTarget || hasJD
    ? `PUESTO OBJETIVO: "${jobPosition || "el descrito en los requisitos"}". Completá OBLIGATORIAMENTE "match_objetivo" evaluando el CV contra ese puesto${hasJD ? " y sus requisitos" : ""}. Incluí ese rol primero en "roles_compatibles" si tiene sentido. Las keywords de "ats.keywords_faltantes" deben ser las que ese puesto exige y el CV no menciona.`
    : `No hay puesto objetivo. Devolvé "match_objetivo": null. Las keywords faltantes deben referirse al rol con mayor match.`;

  const jdBlock = hasJD
    ? `\n\nREQUISITOS / DESCRIPCIÓN DEL PUESTO (provistos por el usuario):\n"""\n${jobDescription}\n"""\nExtraé CADA requisito concreto (años, tecnologías, idiomas, certificaciones, modalidad, soft skills, deseables) y completá "requisitos_check" con UN ítem por requisito. Separá los compuestos: "React y TypeScript avanzado" son 2 ítems; "testing con Jest y Cypress" son 2 ítems. Marcá los deseables agregando " (deseable)" al texto. Un aviso típico tiene entre 5 y 15 requisitos: no los resumas en uno solo. "evidencia" debe citar o resumir la parte del CV que lo prueba, o decir exactamente "No mencionado en el CV". Para modalidad/disponibilidad/ubicación, si el CV no lo dice, marcá "Parcial" con evidencia "No especificado en el CV, validar en entrevista".`
    : `\n\nNo hay requisitos provistos: devolvé "requisitos_check": [].`;

  return `Analizá el CV de abajo y devolvé un JSON con esta estructura EXACTA:

{
  "candidato": {
    "nombre": "Nombre y apellido tal como aparece en el CV, o null si no aparece",
    "titulo": "Título profesional actual o más reciente (ej: 'Backend Developer')",
    "seniority": "Trainee" | "Junior" | "Semi Senior" | "Senior" | "Lead / Staff" | "No determinado",
    "anios_experiencia": número entero de años de experiencia profesional IT sumando los rangos de fechas del CV (sin contar solapamientos), o null si no hay fechas,
    "ubicacion": "Ciudad/país si aparece, o null",
    "stack_principal": ["5 a 8 tecnologías centrales del perfil, en orden de relevancia"]
  },
  "perfil_resumen": "2-3 oraciones: quién es, seniority real (según evidencia, no según lo que declara), stack y en qué tipo de rol/empresa rinde mejor",
  "fortalezas_cv": ["3-4 cosas que el CV hace BIEN, concretas y citando el CV"],
  "calidad_cv": {
    "impacto": 0-100 (¿los logros están cuantificados y muestran resultados, o son listas de tareas?),
    "claridad": 0-100 (¿se entiende rápido qué hizo, con qué y en qué contexto? redacción, verbos de acción, concisión),
    "estructura": 0-100 (orden cronológico inverso, secciones claras, fechas consistentes, largo adecuado),
    "relevancia": 0-100 (¿el contenido apunta al rol objetivo / al rol con mayor match o hay ruido?)
  },
  "ats": {
    "score": 0-100,
    "problemas": ["2-4 problemas de CONTENIDO que afectan el filtrado ATS"],
    "recomendaciones": ["2-4 acciones concretas para pasar el ATS"],
    "keywords_presentes": ["6-12 keywords relevantes para el rol que SÍ aparecen literalmente en el CV"],
    "keywords_faltantes": ["4-10 keywords que el rol/puesto espera y NO aparecen en el CV"]
  },
  "match_objetivo": null | {
    "puesto": "El puesto objetivo",
    "porcentaje_match": 0-100,
    "resumen": "1-2 oraciones de veredicto para un reclutador: ¿avanzar o no y por qué?",
    "fortalezas": ["2-4 puntos del CV que encajan con el puesto, con evidencia"],
    "gaps": ["2-4 cosas que el puesto pide y el CV no demuestra"],
    "red_flags": ["0-4 señales de alerta REALES y verificables en el CV (gaps temporales sin explicar, saltos muy frecuentes, seniority declarado sin respaldo, fechas inconsistentes). Si no hay, []"],
    "preguntas_entrevista": ["3-5 preguntas específicas para validar los gaps y red flags de ESTE candidato"]
  },
  "roles_compatibles": [
    { "puesto": "Rol IT con seniority (ej: 'Semi Senior Backend Developer')", "porcentaje_match": 0-100, "motivo": "Una línea con la evidencia del CV que lo justifica" }
  ],
  "puntos_mejora_cv": [
    { "seccion": "Experiencia | Perfil | Skills | Educación | Proyectos | Formato | Contacto", "problema": "Qué está mal o falta, citando el CV", "solucion": "Cómo arreglarlo exactamente, con un ejemplo de redacción", "impacto": "Alta" | "Media" | "Baja" }
  ],
  "reescrituras": [
    { "original": "Frase o viñeta COPIADA LITERALMENTE del CV", "mejorada": "La misma idea reescrita con verbo de acción + qué + cómo/tecnología + resultado medible (si el CV no da números, usá un placeholder como [X%] para que el candidato lo complete)", "motivo": "Por qué la versión nueva es mejor (corto)" }
  ],
  "habilidades_a_sumar": [
    { "habilidad": "Nombre", "tipo": "Technical" | "Soft", "prioridad": "Alta" | "Media" | "Baja", "recurso_sugerido": "Recurso o acción concreta: certificación específica, curso, tipo de proyecto para portfolio" }
  ],
  "requisitos_check": [
    { "requisito": "Requisito tal cual (ej: '3+ años React')", "cumple": "Sí" | "Parcial" | "No", "evidencia": "Cita/resumen del CV o 'No mencionado en el CV'" }
  ]
}

RÚBRICA DE PORCENTAJES (usala de forma consistente):
- 90-100: cumple todo lo central y suma extras diferenciales, con evidencia clara.
- 75-89: cumple lo central; gaps menores que se aprenden rápido.
- 60-74: cumple buena parte pero le falta 1-2 cosas importantes o el seniority queda corto.
- 40-59: perfil relacionado pero con gaps importantes.
- 0-39: perfil de otra área o seniority muy alejado.
No infles los números: un CV promedio debería quedar entre 55 y 75.

SEÑALES OBJETIVAS YA DETECTADAS EN EL TEXTO (no las contradigas):
${signalsForPrompt(signals)}

REGLAS:
- FECHA DE HOY: ${todayLabel()}. "Actualidad", "presente", "hoy" o "current" significan hasta hoy: usalo para calcular años de experiencia (son formatos estándar, NO son un problema para ATS).
- Un período de menos de 4 meses entre trabajos NO es un gap ni una red flag.
- NUNCA inventes métricas ni resultados. En "reescrituras" y ejemplos de "solucion", si el CV no da el número, usá placeholders entre corchetes como [X%], [N usuarios], [Y ms] para que el candidato complete con su dato real.
- En "mejorada" mantené el mismo nivel de responsabilidad del original (si dice "participé" no pongas "lideré") y no agregues calificativos que el CV no dice (ej: "certificado").
- No recomiendes agregar al CV tecnologías o experiencia que el candidato no demuestra tener: eso va en "habilidades_a_sumar" (aprenderlas), no en "puntos_mejora_cv". Sí podés sugerir explicitar algo que el CV insinúa pero no nombra.
- "keywords_presentes" y "keywords_faltantes" son SOLO tecnologías, herramientas, metodologías, certificaciones o conceptos técnicos (ej: "Next.js", "CI/CD", "Scrum", "Microservicios"). Nunca años de experiencia, seniority, modalidad ni idiomas.
- Recibís SOLO el texto extraído del archivo: NO podés ver diseño, tablas, columnas, imágenes ni tipografías. No los menciones como problema salvo que el texto extraído salga visiblemente desordenado.
- En "ats.problemas" NO repitas lo que ya cubren las señales (contacto, secciones faltantes, largo, logros cuantificados): enfocate en keywords, títulos de puesto poco estándar, siglas sin expandir, fechas ambiguas, skills que no aparecen en contexto de experiencia, etc.
- "ats.score": combiná las señales objetivas con la cobertura de keywords del rol.
- "roles_compatibles": 3 a 5, de mayor a menor match.
- "puntos_mejora_cv": 4 a 6, los de mayor impacto primero. Cada uno debe ser específico de ESTE CV.
- "reescrituras": 2 a 4, eligiendo las viñetas MÁS débiles. "original" debe ser texto literal del CV (si el CV no tiene viñetas de experiencia, usá frases del perfil o descripción).
- "habilidades_a_sumar": 4 a 6, pensadas para dar el siguiente paso de carrera desde el rol con mayor match${hasTarget ? " o para cerrar los gaps del puesto objetivo" : ""}.
- Todo número es entero. Texto en español rioplatense (vos), profesional y directo.

${targetLine}${jdBlock}

ANTES DE RESPONDER, VERIFICÁ:
1. Ningún "puntos_mejora_cv" pide agregar al CV tecnologías/experiencia que el candidato no tiene (eso va en "habilidades_a_sumar").
2. Nada de lo que reportás como faltante (email, teléfono, LinkedIn, GitHub, secciones) figura como "sí" en las SEÑALES.
3. No hay métricas inventadas ni responsabilidades infladas.
4. Cada punto es específico de este CV, no un consejo genérico.

CV A ANALIZAR:
"""
${cvText}
"""`;
}

// ---------- Normalización / validación ----------

function normalizePrioridad(v: unknown): Prioridad {
  const s = String(v ?? "").toLowerCase();
  if (s.startsWith("alta") || s === "high") return "Alta";
  if (s.startsWith("baja") || s === "low") return "Baja";
  return "Media";
}

function normalizeTipo(v: unknown): TipoHabilidad {
  const s = String(v ?? "").toLowerCase();
  if (s.startsWith("soft") || s.includes("blanda")) return "Soft";
  return "Technical";
}

function normalizeSeniority(v: unknown): Seniority {
  const s = String(v ?? "").toLowerCase();
  if (s.includes("trainee") || s.includes("intern") || s.includes("pasant")) return "Trainee";
  if (s.includes("semi") || s.includes("ssr") || s.includes("mid")) return "Semi Senior";
  if (s.includes("lead") || s.includes("staff") || s.includes("principal") || s.includes("arquitect")) return "Lead / Staff";
  if (s.includes("senior") || s === "sr") return "Senior";
  if (s.includes("junior") || s === "jr") return "Junior";
  return "No determinado";
}

function clampPct(n: unknown): number {
  const num = Number(n);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

function atsEstado(score: number): AtsEstado {
  if (score >= 75) return "PASA";
  if (score >= 50) return "PARCIAL";
  return "NO PASA";
}

function veredictoOf(score: number): Veredicto {
  if (score >= 75) return "APTO";
  if (score >= 55) return "CON RESERVAS";
  return "NO APTO";
}

function normalizeCumple(v: unknown): CumpleEstado {
  const s = String(v ?? "").toLowerCase().trim();
  if (s.startsWith("si") || s.startsWith("sí") || s === "yes" || s === "true") return "Sí";
  if (s.startsWith("parcial") || s.startsWith("partial")) return "Parcial";
  return "No";
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim();
}

function strList(v: unknown, max = 12): string[] {
  if (!Array.isArray(v)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of v) {
    const s = str(x);
    const k = s.toLowerCase();
    if (s && !seen.has(k)) {
      seen.add(k);
      out.push(s);
    }
  }
  return out.slice(0, max);
}

function objList(v: unknown): Array<Record<string, unknown>> {
  return Array.isArray(v)
    ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === "object")
    : [];
}

/** Normaliza un texto para comparar si una "cita" realmente aparece en el CV. */
function fingerprint(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** ¿El CV menciona la keyword? Tolera "Node.js" vs "NodeJS" y evita falsos positivos en siglas cortas. */
function makeCvMatcher(cvText: string) {
  const spaced = ` ${fingerprint(cvText)} `;
  const compact = spaced.replace(/ /g, "");
  return (keyword: string): boolean => {
    const k = fingerprint(keyword);
    if (!k) return false;
    if (k.replace(/ /g, "").length <= 3) return spaced.includes(` ${k} `);
    return spaced.includes(k) || compact.includes(k.replace(/ /g, ""));
  };
}

/** ¿La "cita" del modelo está realmente en el CV? (≥70% de sus palabras significativas aparecen) */
function makeQuoteChecker(cvText: string) {
  const words = new Set(fingerprint(cvText).split(" "));
  return (quote: string): boolean => {
    const qw = fingerprint(quote).split(" ").filter((w) => w.length > 3);
    if (qw.length < 3) return false;
    const hits = qw.filter((w) => words.has(w)).length;
    return hits / qw.length >= 0.7;
  };
}

/** Reemplaza porcentajes que no están en el CV por [X%]: la IA no debe inventar métricas. */
function makeMetricGuard(cvText: string) {
  const cvNums = new Set(
    Array.from(cvText.matchAll(/(\d+(?:[.,]\d+)?)\s?%/g), (m) => m[1])
  );
  return (s: string): string =>
    s.replace(/(\d+(?:[.,]\d+)?)\s?%/g, (full, n) => (cvNums.has(n) ? full : "[X%]"));
}

/**
 * Detecta consejos que contradicen las señales objetivas
 * (ej: "falta GitHub" cuando el CV tiene github.com/...).
 */
function makeContradictionCheck(s: CvSignals) {
  const present: RegExp[] = [];
  if (s.linkedin) present.push(/linkedin/i);
  if (s.github) present.push(/github|gitlab|repositorio/i);
  if (s.email) present.push(/\bemail\b|\bmail\b|correo/i);
  if (s.telefono) present.push(/tel[eé]fono|celular|phone/i);
  const MISSING = /(falta|no (hay|tiene|incluye|menciona|figura|aparece)|sin |ausencia|agreg|inclu|sum[aá]|añad)/i;
  return (text: string): boolean =>
    MISSING.test(text) && present.some((re) => re.test(text)) && !/portfolio|proyectos? (p[uú]blicos|destacados)/i.test(text);
}

const PRIO_ORDER: Record<Prioridad, number> = { Alta: 0, Media: 1, Baja: 2 };

function validateResult(
  data: unknown,
  signals: CvSignals,
  cvText: string,
  jobPosition: string,
  hasTarget: boolean,
  jobDescription = ""
): AnalysisResult {
  if (!data || typeof data !== "object") {
    throw new Error("La respuesta del modelo no es un objeto válido");
  }
  const r = data as Record<string, unknown>;
  const cvHas = makeCvMatcher(cvText);
  const isRealQuote = makeQuoteChecker(cvText);
  // Los números del CV y del aviso son legítimos; cualquier otro % es inventado
  const guard = makeMetricGuard(`${cvText}\n${jobDescription}`);
  const contradicts = makeContradictionCheck(signals);

  // Candidato
  const c = (r.candidato as Record<string, unknown> | undefined) ?? {};
  const nombreRaw = str(c.nombre);
  const anios = Number(c.anios_experiencia);
  const candidato: Candidato = {
    nombre:
      nombreRaw && nombreRaw.toLowerCase() !== "null" && nombreRaw.length < 60
        ? nombreRaw
        : null,
    titulo: str(c.titulo),
    seniority: normalizeSeniority(c.seniority),
    anios_experiencia:
      Number.isFinite(anios) && anios >= 0 && anios < 50 ? Math.round(anios) : null,
    ubicacion: str(c.ubicacion) && str(c.ubicacion).toLowerCase() !== "null" ? str(c.ubicacion) : null,
    stack_principal: strList(c.stack_principal, 8),
  };

  // Calidad del CV: el total se calcula ponderado para que sea consistente con las dimensiones
  const q = (r.calidad_cv as Record<string, unknown> | undefined) ?? {};
  const impacto = clampPct(q.impacto);
  const claridad = clampPct(q.claridad);
  const estructura = clampPct(Math.round(clampPct(q.estructura) * 0.6 + signals.score * 0.4));
  const relevancia = clampPct(q.relevancia);
  const calidad_cv: CalidadCv = {
    impacto,
    claridad,
    estructura,
    relevancia,
    score: Math.round(impacto * 0.3 + claridad * 0.2 + estructura * 0.2 + relevancia * 0.3),
  };

  // ATS: mezcla del juicio del LLM (keywords) con señales objetivas
  const atsRaw = (r.ats as Record<string, unknown> | undefined) ?? {};
  const atsScore = Math.round(clampPct(atsRaw.score) * 0.5 + signals.score * 0.5);
  const isKeyword = (k: string) => k.length <= 40 && !NON_KEYWORD.test(k);
  const keywordsPresentes = strList(atsRaw.keywords_presentes, 14).filter(
    (k) => isKeyword(k) && cvHas(k)
  );
  const keywordsFaltantes = strList(atsRaw.keywords_faltantes, 12).filter(
    (k) => isKeyword(k) && !cvHas(k)
  );
  const objectiveProblems = signalProblems(signals);
  const ats = {
    score: atsScore,
    estado: atsEstado(atsScore),
    problemas: [
      ...objectiveProblems.slice(0, 4),
      ...strList(atsRaw.problemas, 4).filter((p) => !contradicts(p)),
    ].slice(0, 7),
    recomendaciones: strList(atsRaw.recomendaciones, 5),
    keywords_presentes: keywordsPresentes,
    keywords_faltantes: keywordsFaltantes,
  };

  // Requisitos
  const reqs: RequisitoCheck[] = objList(r.requisitos_check).map((it) => ({
    requisito: str(it.requisito) || "Requisito",
    cumple: normalizeCumple(it.cumple),
    evidencia: str(it.evidencia),
  }));
  const CUMPLE_ORDER: Record<CumpleEstado, number> = { No: 0, Parcial: 1, "Sí": 2 };
  reqs.sort((a, b) => CUMPLE_ORDER[a.cumple] - CUMPLE_ORDER[b.cumple]);
  const reqRatio = requisitosRatio(reqs);

  // Match objetivo: anclado al % de requisitos cumplidos cuando hay JD
  let match_objetivo: MatchObjetivo | null = null;
  if (hasTarget && r.match_objetivo && typeof r.match_objetivo === "object") {
    const m = r.match_objetivo as Record<string, unknown>;
    const llmPct = clampPct(m.porcentaje_match);
    const pct = reqRatio === null ? llmPct : Math.round(llmPct * 0.6 + reqRatio * 0.4);
    match_objetivo = {
      puesto: str(m.puesto) || jobPosition || "Puesto objetivo",
      porcentaje_match: pct,
      veredicto: veredictoOf(pct),
      resumen: str(m.resumen),
      fortalezas: strList(m.fortalezas, 5),
      gaps: strList(m.gaps, 5),
      red_flags: strList(m.red_flags, 5).filter((f) => !contradicts(f)),
      preguntas_entrevista: strList(m.preguntas_entrevista, 6),
    };
  }

  const roles: RoleMatch[] = objList(r.roles_compatibles)
    .map((it) => ({
      puesto: str(it.puesto) || "Rol IT",
      porcentaje_match: clampPct(it.porcentaje_match),
      motivo: str(it.motivo),
    }))
    .sort((a, b) => b.porcentaje_match - a.porcentaje_match)
    .slice(0, 5);

  const mejoras: PuntoMejora[] = objList(r.puntos_mejora_cv)
    .map((it) => ({
      seccion: str(it.seccion) || "General",
      problema: str(it.problema),
      solucion: guard(str(it.solucion)),
      impacto: normalizePrioridad(it.impacto),
    }))
    .filter((m) => m.problema || m.solucion)
    .filter((m) => !contradicts(`${m.problema} ${m.solucion}`))
    // No sugerir "agregá Next.js al CV" si el candidato no lo tiene: eso es plan de aprendizaje
    .filter((m) => {
      const sol = fingerprint(m.solucion);
      const addsTech = /(agreg|inclu|sum|anad|incorpor|lista)/.test(sol);
      return !(addsTech && keywordsFaltantes.some((k) => sol.includes(fingerprint(k))));
    });
  // orden estable por impacto
  mejoras.sort((a, b) => PRIO_ORDER[a.impacto] - PRIO_ORDER[b.impacto]);

  // Reescrituras: solo las que citan algo que realmente está en el CV
  const reescrituras: Reescritura[] = objList(r.reescrituras)
    .map((it) => ({
      original: str(it.original),
      mejorada: guard(str(it.mejorada)),
      motivo: str(it.motivo),
    }))
    .filter(
      (it) =>
        !!it.original &&
        !!it.mejorada &&
        fingerprint(it.original) !== fingerprint(it.mejorada) &&
        isRealQuote(it.original)
    )
    .slice(0, 4);

  const habs: HabilidadSumar[] = objList(r.habilidades_a_sumar).map((it) => ({
    habilidad: str(it.habilidad) || "Habilidad",
    tipo: normalizeTipo(it.tipo),
    prioridad: normalizePrioridad(it.prioridad),
    recurso_sugerido: str(it.recurso_sugerido),
  }));
  habs.sort((a, b) => PRIO_ORDER[a.prioridad] - PRIO_ORDER[b.prioridad]);

  return {
    candidato,
    perfil_resumen: str(r.perfil_resumen),
    fortalezas_cv: strList(r.fortalezas_cv, 5),
    calidad_cv,
    ats,
    senales: signals,
    match_objetivo,
    requisitos_check: reqs,
    roles_compatibles: roles,
    puntos_mejora_cv: mejoras,
    reescrituras,
    habilidades_a_sumar: habs.slice(0, 7),
  };
}

// ---------- Llamada a Groq con reintentos ----------

interface GroqResponse {
  choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
  error?: { message?: string; type?: string; code?: string };
}

export class LlmError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function retryDelayMs(res: Response, detail: string): number {
  const header = Number(res.headers.get("retry-after"));
  if (Number.isFinite(header) && header > 0) return header * 1000;
  const m = detail.match(/try again in (?:(\d+)m)?([\d.]+)\s*(ms|s)/i);
  if (m) {
    const mins = m[1] ? parseInt(m[1], 10) * 60000 : 0;
    const v = parseFloat(m[2]);
    return mins + (m[3].toLowerCase() === "ms" ? v : v * 1000) + 300;
  }
  return 4000;
}

function requestBody(model: string, messages: Array<{ role: string; content: string }>) {
  const body: Record<string, unknown> = {
    model,
    messages,
    response_format: { type: "json_object" },
    temperature: 0.2,
    seed: 42,
    max_tokens: 8000,
  };
  if (model.startsWith("openai/gpt-oss")) {
    body.reasoning_effort = "medium";
    body.include_reasoning = false;
  } else if (model.includes("qwen")) {
    body.reasoning_format = "hidden";
  }
  return body;
}

/** Quita bloques de razonamiento y texto extra alrededor del JSON. */
function cleanJson(content: string): string {
  const noThink = content.replace(/<think>[\s\S]*?<\/think>/gi, "");
  const start = noThink.indexOf("{");
  const end = noThink.lastIndexOf("}");
  return start >= 0 && end > start ? noThink.slice(start, end + 1) : noThink;
}

// Estado compartido entre requests del mismo proceso: hasta cuándo cada modelo está
// limitado (rate limit) o fuera de servicio. Permite repartir la carga entre modelos.
const blockedUntil = new Map<string, number>();
const unavailable = new Set<string>();
// Presupuesto de tiempo total por análisis (la ruta tiene maxDuration = 60s)
const TIME_BUDGET_MS = 50000;

async function callGroq(
  apiKey: string,
  messages: Array<{ role: string; content: string }>
): Promise<string> {
  const models = Array.from(new Set([LLM_MODEL, ...FALLBACK_MODELS]));
  const started = Date.now();
  const jsonFailures = new Map<string, number>();
  let lastError: LlmError | null = null;

  for (let attempt = 0; attempt < 8; attempt++) {
    const candidates = models.filter((m) => !unavailable.has(m));
    if (!candidates.length) break;

    // Primer modelo disponible ahora (en orden de preferencia); si todos están
    // limitados, esperamos al que se libere primero, dentro del presupuesto.
    const now = Date.now();
    let model = candidates.find((m) => (blockedUntil.get(m) ?? 0) <= now);
    if (!model) {
      model = candidates.reduce((a, b) =>
        (blockedUntil.get(a) ?? 0) <= (blockedUntil.get(b) ?? 0) ? a : b
      );
      const wait = (blockedUntil.get(model) ?? 0) - now;
      if (Date.now() - started + wait > TIME_BUDGET_MS) {
        throw new LlmError(
          "El servicio de IA está saturado en este momento (límite de uso). Esperá un minuto y reintentá.",
          429
        );
      }
      await sleep(wait);
    }

    const res = await fetch(GROQ_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(requestBody(model, messages)),
    });

    if (res.ok) {
      const data = (await res.json()) as GroqResponse;
      const content = data.choices?.[0]?.message?.content;
      if (content) return cleanJson(content);
      lastError = new LlmError("El modelo no devolvió contenido", 502);
      blockedUntil.set(model, Date.now() + 5000);
      continue;
    }

    let detail = "";
    try {
      const errJson = (await res.json()) as GroqResponse;
      detail = errJson.error?.message || JSON.stringify(errJson);
    } catch {
      detail = await res.text().catch(() => "");
    }
    console.warn(`[llm] ${model} → ${res.status}: ${detail.slice(0, 200)}`);

    if (res.status === 401) {
      throw new LlmError("La GROQ_API_KEY es inválida. Revisá .env.local.", 401);
    }
    // Modelo dado de baja / sin acceso / parámetro no soportado → descartarlo
    if (res.status === 404 || /model_not_found|does not exist|decommissioned|not supported/i.test(detail)) {
      unavailable.add(model);
      lastError = new LlmError("El modelo de IA configurado no está disponible.", 502);
      continue;
    }
    // El modelo no logró producir JSON válido: un reintento y después otro modelo
    if (res.status === 400 && /json/i.test(detail)) {
      const n = (jsonFailures.get(model) ?? 0) + 1;
      jsonFailures.set(model, n);
      if (n >= 2) blockedUntil.set(model, Date.now() + 30000);
      lastError = new LlmError("La IA devolvió una respuesta inválida. Reintentá.", 502);
      continue;
    }
    // Rate limit / request demasiado grande para el cupo por minuto → otro modelo
    if (res.status === 429 || res.status === 413 || /too large|rate limit/i.test(detail)) {
      blockedUntil.set(model, Date.now() + retryDelayMs(res, detail));
      lastError = new LlmError(
        "El servicio de IA está saturado en este momento (límite de uso). Esperá un minuto y reintentá.",
        429
      );
      continue;
    }
    if (res.status >= 500) {
      blockedUntil.set(model, Date.now() + 3000);
      lastError = new LlmError("El servicio de IA no está disponible en este momento. Reintentá en unos segundos.", 503);
      continue;
    }
    throw new LlmError(`Error del servicio de IA (${res.status}): ${detail}`, 502);
  }
  throw lastError ?? new LlmError("No se pudo completar el análisis", 502);
}

export async function analyzeCv(
  cvText: string,
  jobPosition?: string,
  jobDescription?: string,
  pages: number | null = null
): Promise<AnalysisResult> {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new LlmError(
      "GROQ_API_KEY no está configurada. Sacá una key gratis en console.groq.com/keys y pegala en .env.local",
      500
    );
  }

  const target = (jobPosition || "").trim().slice(0, 120);
  const jd = (jobDescription || "").trim().slice(0, MAX_JD_CHARS);
  const cv = cvText.slice(0, MAX_CV_CHARS);
  const signals = extractSignals(cvText, pages);

  const messages = [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: buildUserPrompt(cv, target, jd, signals) },
  ];

  // Cantidad mínima de requisitos esperable según el largo/estructura del aviso
  const jdChunks = jd ? jd.split(/[\n,;•·]|\by\b|\band\b/i).filter((s) => s.trim().length > 2).length : 0;
  const minReqs = jd ? Math.min(4, Math.max(1, Math.floor(jdChunks / 2))) : 0;

  // Hasta 2 intentos: si el JSON es inválido o el resultado viene incompleto, se pide corrección
  let lastErr: unknown = null;
  let fallback: AnalysisResult | null = null;
  for (let i = 0; i < 2; i++) {
    try {
      const content = await callGroq(apiKey, messages);
      const parsed = JSON.parse(content);
      const result = validateResult(parsed, signals, cvText, target, !!(target || jd), jd);
      if (result.requisitos_check.length >= minReqs || i === 1) return result;
      fallback = result;
      // Reintento "fresco" (mismo tamaño de prompt, sin arrastrar la respuesta anterior)
      messages[1] = {
        role: "user",
        content:
          messages[1].content +
          `\n\nIMPORTANTE: en un intento anterior devolviste solo ${result.requisitos_check.length} requisito(s). El aviso tiene más: listá TODOS, uno por ítem, separando cada tecnología, idioma, modalidad y años.`,
      };
    } catch (err) {
      // Si ya tenemos un resultado válido, mejor devolverlo que fallar
      if (fallback) return fallback;
      if (err instanceof LlmError) throw err;
      lastErr = err;
    }
  }
  if (fallback) return fallback;
  throw new LlmError(
    lastErr instanceof Error && lastErr.message.includes("objeto")
      ? lastErr.message
      : "La IA devolvió una respuesta inválida. Reintentá.",
    502
  );
}
