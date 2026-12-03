// Tipos compartidos entre servidor y cliente (sin dependencias de Node).

export type Prioridad = "Alta" | "Media" | "Baja";
export type TipoHabilidad = "Technical" | "Soft";
export type AtsEstado = "PASA" | "PARCIAL" | "NO PASA";
export type Veredicto = "APTO" | "CON RESERVAS" | "NO APTO";
export type CumpleEstado = "Sí" | "Parcial" | "No";
export type Seniority =
  | "Trainee"
  | "Junior"
  | "Semi Senior"
  | "Senior"
  | "Lead / Staff"
  | "No determinado";
export type Mode = "candidato" | "reclutador";

export interface Candidato {
  nombre: string | null;
  titulo: string;
  seniority: Seniority;
  anios_experiencia: number | null;
  ubicacion: string | null;
  stack_principal: string[];
}

export interface RequisitoCheck {
  requisito: string;
  cumple: CumpleEstado;
  evidencia: string;
}

export interface RoleMatch {
  puesto: string;
  porcentaje_match: number;
  motivo: string;
}

export interface PuntoMejora {
  seccion: string;
  problema: string;
  solucion: string;
  impacto: Prioridad;
}

export interface Reescritura {
  original: string;
  mejorada: string;
  motivo: string;
}

export interface HabilidadSumar {
  habilidad: string;
  tipo: TipoHabilidad;
  prioridad: Prioridad;
  recurso_sugerido: string;
}

export interface AtsCheck {
  score: number;
  estado: AtsEstado;
  problemas: string[];
  recomendaciones: string[];
  keywords_presentes: string[];
  keywords_faltantes: string[];
}

export interface CalidadCv {
  score: number;
  impacto: number;
  claridad: number;
  estructura: number;
  relevancia: number;
}

export interface MatchObjetivo {
  puesto: string;
  porcentaje_match: number;
  veredicto: Veredicto;
  resumen: string;
  fortalezas: string[];
  gaps: string[];
  red_flags: string[];
  preguntas_entrevista: string[];
}

/** Señales objetivas extraídas del texto del CV sin IA (determinísticas). */
export interface CvSignals {
  email: boolean;
  telefono: boolean;
  linkedin: boolean;
  github: boolean;
  portfolio: boolean;
  secciones: {
    perfil: boolean;
    experiencia: boolean;
    educacion: boolean;
    habilidades: boolean;
    proyectos: boolean;
    idiomas: boolean;
    certificaciones: boolean;
  };
  palabras: number;
  bullets: number;
  logros_cuantificados: number;
  paginas: number | null;
  calidad_texto: number; // 0-100: qué tan limpio quedó el texto extraído
  score: number; // 0-100 score ATS determinístico
}

export interface AnalysisResult {
  candidato: Candidato;
  perfil_resumen: string;
  fortalezas_cv: string[];
  calidad_cv: CalidadCv;
  ats: AtsCheck;
  senales: CvSignals;
  match_objetivo: MatchObjetivo | null;
  requisitos_check: RequisitoCheck[];
  roles_compatibles: RoleMatch[];
  puntos_mejora_cv: PuntoMejora[];
  reescrituras: Reescritura[];
  habilidades_a_sumar: HabilidadSumar[];
}

export interface StoredAnalysis {
  id: string;
  analysis: AnalysisResult;
  fileName: string;
  jobPosition: string;
  mode: Mode;
  analyzedAt: string;
}

export interface RankedCandidate {
  fileName: string;
  score: number;
  analysis: AnalysisResult | null;
  error: string | null;
}

export interface StoredRanking {
  candidates: RankedCandidate[];
  jobPosition: string;
  jobDescription: string;
  analyzedAt: string;
}
