"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  User,
  Users,
  Check,
  ChevronDown,
  ScanSearch,
  Crosshair,
  PenLine,
  Upload,
  ClipboardPaste,
  ShieldCheck,
  RotateCcw,
} from "lucide-react";
import UploadZone from "@/components/UploadZone";
import MultiUploadZone from "@/components/MultiUploadZone";
import RecentHistory from "@/components/RecentHistory";
import { SingleProgress, RankProgress, type RankItem } from "@/components/LoadingViews";
import { computeCandidateScore } from "@/lib/score";
import { newId, saveAnalysis, saveRanking } from "@/lib/storage";
import type { AnalysisResult, Mode, RankedCandidate } from "@/lib/types";

const MAX_CVS = 15;
const RANK_CONCURRENCY = 2;
const DRAFT_KEY = "cvision:draft";

const SENIORITIES = ["Junior", "Semi Senior", "Senior", "Tech Lead"];

const ROLES: { label: string; title: string }[] = [
  { label: "Frontend", title: "Frontend Developer" },
  { label: "Backend", title: "Backend Developer" },
  { label: "Fullstack", title: "Fullstack Developer" },
  { label: "Mobile", title: "Mobile Developer" },
  { label: "DevOps", title: "DevOps Engineer" },
  { label: "Cloud", title: "Cloud Engineer" },
  { label: "Data Eng", title: "Data Engineer" },
  { label: "Data Science", title: "Data Scientist" },
  { label: "QA", title: "QA Engineer" },
  { label: "UX/UI", title: "UX/UI Designer" },
  { label: "Seguridad", title: "Security Engineer" },
  { label: "Product", title: "Product Manager" },
];

const REQ_GROUPS: { group: string; items: string[] }[] = [
  { group: "Experiencia", items: ["1+ años", "3+ años", "5+ años", "Liderazgo de equipo"] },
  { group: "Modalidad", items: ["Remoto", "Híbrido", "Presencial"] },
  { group: "Idioma", items: ["Inglés B1", "Inglés B2+", "Inglés C1+"] },
  {
    group: "Stack",
    items: [
      "React", "Angular", "Vue", "Next.js", "Node.js", "Python", "Java", ".NET", "Go",
      "TypeScript", "SQL", "AWS", "Azure", "GCP", "Docker / K8s", "CI/CD", "Testing", "Scrum / Agile",
    ],
  },
];

type CvInput = "file" | "text";
type Phase = "form" | "single" | "ranking";

interface Draft {
  mode: Mode;
  seniority: string;
  role: string;
  custom: string | null;
  jd: string;
  reqs: string[];
}

function readDraft(): Partial<Draft> {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) || "{}");
  } catch {
    return {};
  }
}

class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

async function postAnalyze(fd: FormData, signal: AbortSignal): Promise<{ analysis: AnalysisResult; fileName: string }> {
  const res = await fetch("/api/analyze", { method: "POST", body: fd, signal });
  let data: { error?: string; analysis?: AnalysisResult; fileName?: string } = {};
  try {
    data = await res.json();
  } catch {
    throw new ApiError(
      res.status === 504 ? "El análisis tardó demasiado. Reintentá." : "Respuesta inválida del servidor",
      res.status
    );
  }
  if (!res.ok || !data.analysis) throw new ApiError(data.error || "Error al analizar el CV", res.status);
  return { analysis: data.analysis, fileName: data.fileName || "CV" };
}

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(t);
      resolve();
    });
  });

function StepLabel({ n, title, hint }: { n: number; title: string; hint?: string }) {
  return (
    <div className="flex items-baseline gap-2.5 mb-3">
      <span className="w-5 h-5 rounded-full bg-accent-blue/15 text-accent-blue font-mono text-[11px] flex items-center justify-center flex-shrink-0 translate-y-[-1px]">
        {n}
      </span>
      <div className="min-w-0">
        <span className="text-[15px] font-medium text-text">{title}</span>
        {hint && <span className="text-xs text-text/40 ml-2">{hint}</span>}
      </div>
    </div>
  );
}

function ChipToggle({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs transition-all ${
        active
          ? "border-accent-blue bg-accent-blue/15 text-accent-blue"
          : "border-border bg-bg text-text/60 hover:border-accent-blue/40 hover:text-text/90"
      }`}
    >
      {active && <Check className="w-3 h-3" aria-hidden />}
      {label}
    </button>
  );
}

export default function HomePage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("candidato");
  const [cvInput, setCvInput] = useState<CvInput>("file");
  const [file, setFile] = useState<File | null>(null);
  const [pasted, setPasted] = useState("");
  const [multiFiles, setMultiFiles] = useState<File[]>([]);

  const [seniority, setSeniority] = useState("");
  const [role, setRole] = useState("");
  const [custom, setCustom] = useState<string | null>(null);

  const [jd, setJd] = useState("");
  const [selectedReqs, setSelectedReqs] = useState<string[]>([]);
  const [showJd, setShowJd] = useState(false);
  const [showQuickReqs, setShowQuickReqs] = useState(false);

  const [phase, setPhase] = useState<Phase>("form");
  const [rankItems, setRankItems] = useState<RankItem[]>([]);
  const [apiError, setApiError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Restaurar borrador (puesto, requisitos y modo) para no re-tipear entre análisis
  useEffect(() => {
    const d = readDraft();
    if (d.mode === "candidato" || d.mode === "reclutador") setMode(d.mode);
    if (d.seniority) setSeniority(d.seniority);
    if (d.role) setRole(d.role);
    if (typeof d.custom === "string") setCustom(d.custom);
    if (d.jd) {
      setJd(d.jd);
      setShowJd(true);
    }
    if (Array.isArray(d.reqs)) setSelectedReqs(d.reqs);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const draft: Draft = { mode, seniority, role, custom, jd, reqs: selectedReqs };
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      /* noop */
    }
  }, [hydrated, mode, seniority, role, custom, jd, selectedReqs]);

  const jobPosition = useMemo(() => {
    if (custom !== null) return custom.trim();
    return [seniority, role].filter(Boolean).join(" ").trim();
  }, [custom, seniority, role]);

  const jobDescription = useMemo(() => {
    const lines = selectedReqs.map((r) => `• ${r}`);
    if (jd.trim()) lines.push(jd.trim());
    return lines.join("\n");
  }, [selectedReqs, jd]);

  const recruiter = mode === "reclutador";
  const isRanking = recruiter && multiFiles.length > 1;
  const pastedOk = pasted.trim().length >= 120;
  const hasInput = recruiter ? multiFiles.length > 0 : cvInput === "file" ? !!file : pastedOk;

  const toggleReq = (item: string) =>
    setSelectedReqs((prev) => (prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]));

  const cancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setPhase("form");
  };

  const runSingle = async (controller: AbortController) => {
    const fd = new FormData();
    if (recruiter) fd.append("file", multiFiles[0]);
    else if (cvInput === "file" && file) fd.append("file", file);
    else fd.append("text", pasted);
    fd.append("jobPosition", jobPosition);
    fd.append("jobDescription", jobDescription);

    const { analysis, fileName } = await postAnalyze(fd, controller.signal);
    const id = newId();
    saveAnalysis({ id, analysis, fileName, jobPosition, mode, analyzedAt: new Date().toISOString() });
    router.push(`/results?id=${id}`);
  };

  const runRanking = async (controller: AbortController) => {
    const files = [...multiFiles];
    setRankItems(files.map((f) => ({ name: f.name, status: "pending" })));
    const results: RankedCandidate[] = new Array(files.length);
    const update = (i: number, patch: Partial<RankItem>) =>
      setRankItems((prev) => prev.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));

    let cursor = 0;
    const worker = async () => {
      while (cursor < files.length && !controller.signal.aborted) {
        const i = cursor++;
        update(i, { status: "running" });
        const fd = new FormData();
        fd.append("file", files[i]);
        fd.append("jobPosition", jobPosition);
        fd.append("jobDescription", jobDescription);
        // Hasta 3 intentos: si el servicio está saturado esperamos a que se libere cupo
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            const { analysis } = await postAnalyze(fd, controller.signal);
            const score = computeCandidateScore(analysis);
            results[i] = { fileName: files[i].name, score, analysis, error: null };
            update(i, { status: "done", score });
            break;
          } catch (err) {
            if (controller.signal.aborted) return;
            const retriable = err instanceof ApiError && (err.status === 429 || err.status === 503);
            if (retriable && attempt < 2) {
              update(i, { status: "waiting" });
              await wait(20000, controller.signal);
              if (controller.signal.aborted) return;
              update(i, { status: "running" });
              continue;
            }
            const msg = err instanceof Error ? err.message : "Error al analizar";
            results[i] = { fileName: files[i].name, score: 0, analysis: null, error: msg };
            update(i, { status: "error", error: msg });
            break;
          }
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(RANK_CONCURRENCY, files.length) }, worker));
    if (controller.signal.aborted) return;

    const candidates = results.filter(Boolean).sort((a, b) => {
      if (a.analysis && !b.analysis) return -1;
      if (!a.analysis && b.analysis) return 1;
      if (b.score !== a.score) return b.score - a.score;
      return (b.analysis?.ats.score ?? 0) - (a.analysis?.ats.score ?? 0);
    });
    if (!candidates.some((c) => c.analysis)) {
      throw new Error(candidates[0]?.error || "No se pudo analizar ningún CV. Revisá los archivos.");
    }
    saveRanking({ candidates, jobPosition, jobDescription, analyzedAt: new Date().toISOString() });
    router.push("/ranking");
  };

  const onSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (phase !== "form" || !hasInput) return;
    setApiError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    setPhase(isRanking ? "ranking" : "single");
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      if (isRanking) await runRanking(controller);
      else await runSingle(controller);
    } catch (err) {
      if (controller.signal.aborted) return;
      setApiError(err instanceof Error ? err.message : "Error desconocido");
      setPhase("form");
    }
  };

  // Ctrl/Cmd + Enter para analizar desde cualquier campo
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") onSubmit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const submitLabel = !hasInput
    ? recruiter
      ? "Subí al menos un CV"
      : cvInput === "file"
        ? "Subí tu CV para empezar"
        : "Pegá tu CV (mín. 120 caracteres)"
    : isRanking
      ? `Rankear ${multiFiles.length} candidatos`
      : jobPosition
        ? `Analizar contra ${jobPosition}`
        : "Analizar CV";

  return (
    <main className="min-h-screen px-4 sm:px-6 pb-16">
      <div className="max-w-2xl mx-auto">
        {/* Hero */}
        <motion.header
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center pt-10 sm:pt-16 mb-8 sm:mb-10"
        >
          <h1 className="font-display text-5xl sm:text-6xl font-bold tracking-tight">
            CV<span className="text-accent-blue">ision</span>
          </h1>
          <p className="mt-4 text-[15px] sm:text-lg text-text/65 max-w-lg mx-auto">
            {recruiter
              ? "Evaluá y rankeá candidatos IT contra tu búsqueda en segundos."
              : "Descubrí cómo te ve un reclutador IT y qué cambiar para conseguir más entrevistas."}
          </p>
          <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-text/50">
            {(recruiter
              ? [
                  { Icon: Crosshair, t: "Match y requisitos" },
                  { Icon: ShieldCheck, t: "Red flags" },
                  { Icon: Users, t: "Ranking comparativo" },
                ]
              : [
                  { Icon: ScanSearch, t: "Filtro ATS" },
                  { Icon: Crosshair, t: "Match con el puesto" },
                  { Icon: PenLine, t: "Reescrituras listas" },
                ]
            ).map(({ Icon, t }) => (
              <li key={t} className="inline-flex items-center gap-1.5">
                <Icon className="w-3.5 h-3.5 text-accent-blue" aria-hidden />
                {t}
              </li>
            ))}
          </ul>
        </motion.header>

        {phase === "form" ? (
            <motion.form
              key="form"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              onSubmit={onSubmit}
              className="bg-card border border-border rounded-2xl p-4 sm:p-7 space-y-7 shadow-[0_20px_60px_-30px_rgba(59,130,246,0.25)]"
            >
              {/* Modo */}
              <div role="radiogroup" aria-label="¿Quién sos?" className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-bg border border-border">
                {(
                  [
                    { id: "candidato", label: "Soy candidato", icon: User },
                    { id: "reclutador", label: "Soy reclutador", icon: Users },
                  ] as const
                ).map(({ id, label, icon: Icon }) => {
                  const active = mode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setMode(id)}
                      className={`relative flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                        active ? "text-white" : "text-text/55 hover:text-text/85"
                      }`}
                    >
                      {active && (
                        <motion.div
                          layoutId="mode-pill"
                          className="absolute inset-0 rounded-lg bg-accent-blue"
                          transition={{ type: "spring", duration: 0.4 }}
                        />
                      )}
                      <Icon className="w-4 h-4 relative z-10" aria-hidden />
                      <span className="relative z-10">{label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Paso 1: CV */}
              <div>
                <div className="flex items-center justify-between gap-3">
                  <StepLabel n={1} title={recruiter ? "CVs de los candidatos" : "Tu CV"} />
                  {!recruiter && (
                    <div className="flex gap-1 mb-3 p-0.5 rounded-lg bg-bg border border-border text-xs" role="tablist" aria-label="Forma de cargar el CV">
                      {(
                        [
                          { id: "file", label: "Archivo", Icon: Upload },
                          { id: "text", label: "Pegar texto", Icon: ClipboardPaste },
                        ] as const
                      ).map(({ id, label, Icon }) => (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={cvInput === id}
                          onClick={() => setCvInput(id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors ${
                            cvInput === id ? "bg-border text-text" : "text-text/50 hover:text-text/80"
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" aria-hidden />
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                {recruiter ? (
                  <MultiUploadZone files={multiFiles} onChange={setMultiFiles} maxFiles={MAX_CVS} />
                ) : cvInput === "file" ? (
                  <UploadZone file={file} onFile={setFile} />
                ) : (
                  <div>
                    <textarea
                      value={pasted}
                      onChange={(e) => setPasted(e.target.value)}
                      rows={8}
                      maxLength={30000}
                      placeholder="Pegá acá el texto completo de tu CV (perfil, experiencia, educación, skills)..."
                      className="field resize-y leading-relaxed"
                      aria-label="Texto del CV"
                    />
                    <div className="flex justify-between mt-1.5 text-[11px] text-text/40">
                      <span>Ideal si tu PDF es una imagen escaneada o no se lee bien.</span>
                      <span className={`font-mono ${pastedOk ? "text-accent-green" : ""}`}>
                        {pasted.trim().length.toLocaleString("es-AR")} car.
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Paso 2: Puesto */}
              <div>
                <StepLabel
                  n={2}
                  title={recruiter ? "Puesto a cubrir" : "Puesto al que apuntás"}
                  hint={recruiter ? "recomendado" : "opcional"}
                />
                <input
                  type="text"
                  value={jobPosition}
                  onChange={(e) => setCustom(e.target.value === "" ? null : e.target.value)}
                  placeholder="Ej: Senior Backend Developer — o elegí abajo"
                  className="field"
                  aria-label="Puesto objetivo"
                  maxLength={120}
                />
                <div className="flex flex-wrap gap-1.5 mt-3">
                  {SENIORITIES.map((s) => (
                    <ChipToggle
                      key={s}
                      label={s}
                      active={custom === null && seniority === s}
                      onClick={() => {
                        setCustom(null);
                        setSeniority((cur) => (cur === s && custom === null ? "" : s));
                      }}
                    />
                  ))}
                  <span className="w-px bg-border mx-1 self-stretch" aria-hidden />
                  {ROLES.map((r) => (
                    <ChipToggle
                      key={r.title}
                      label={r.label}
                      active={custom === null && role === r.title}
                      onClick={() => {
                        setCustom(null);
                        setRole((cur) => (cur === r.title && custom === null ? "" : r.title));
                      }}
                    />
                  ))}
                </div>
                {!jobPosition && !recruiter && (
                  <p className="mt-2.5 text-xs text-text/40">
                    Sin puesto, te sugerimos los roles donde mejor encajás.
                  </p>
                )}
              </div>

              {/* Paso 3: Aviso / requisitos */}
              <div>
                {recruiter || showJd ? (
                  <>
                    <StepLabel
                      n={3}
                      title={recruiter ? "Requisitos del puesto" : "Aviso de trabajo"}
                      hint="pegá la descripción completa"
                    />
                    <textarea
                      value={jd}
                      onChange={(e) => setJd(e.target.value)}
                      rows={recruiter ? 5 : 4}
                      maxLength={5000}
                      placeholder={
                        recruiter
                          ? "Pegá el aviso o listá los requisitos: años de experiencia, stack, idioma, modalidad..."
                          : "Pegá el aviso al que querés aplicar: vas a ver requisito por requisito si lo cumplís."
                      }
                      className="field resize-y leading-relaxed"
                      aria-label="Descripción del puesto"
                    />
                    <button
                      type="button"
                      onClick={() => setShowQuickReqs((v) => !v)}
                      aria-expanded={showQuickReqs}
                      className="mt-2.5 inline-flex items-center gap-1 text-xs text-text/50 hover:text-text/80 transition-colors"
                    >
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showQuickReqs ? "rotate-180" : ""}`} aria-hidden />
                      Requisitos rápidos
                      {selectedReqs.length > 0 && (
                        <span className="ml-1 px-1.5 rounded-full bg-accent-blue/15 text-accent-blue font-mono text-[10px]">
                          {selectedReqs.length}
                        </span>
                      )}
                    </button>
                    <AnimatePresence initial={false}>
                      {showQuickReqs && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="overflow-hidden"
                        >
                          <div className="space-y-3 pt-3">
                            {REQ_GROUPS.map((g) => (
                              <div key={g.group}>
                                <div className="text-[10px] uppercase tracking-wider font-mono text-text/35 mb-1.5">{g.group}</div>
                                <div className="flex flex-wrap gap-1.5">
                                  {g.items.map((item) => (
                                    <ChipToggle key={item} label={item} active={selectedReqs.includes(item)} onClick={() => toggleReq(item)} />
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowJd(true)}
                    className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border border-dashed border-border text-left hover:border-accent-blue/50 transition-colors group"
                  >
                    <span className="w-5 h-5 rounded-full bg-border text-text/60 font-mono text-[11px] flex items-center justify-center flex-shrink-0">3</span>
                    <span className="min-w-0">
                      <span className="block text-sm text-text/80 group-hover:text-text">¿Tenés el aviso de trabajo? Pegalo</span>
                      <span className="block text-xs text-text/40">Opcional · compara tu CV requisito por requisito</span>
                    </span>
                  </button>
                )}
              </div>

              {apiError && (
                <div role="alert" className="flex items-start gap-3 px-4 py-3 rounded-xl border border-accent-red/30 bg-accent-red/[0.06] text-sm">
                  <span className="text-accent-red flex-1">{apiError}</span>
                  <button type="button" onClick={() => onSubmit()} className="inline-flex items-center gap-1 text-text/70 hover:text-text text-xs flex-shrink-0 mt-0.5">
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden /> Reintentar
                  </button>
                </div>
              )}

              <div className={hasInput ? "sticky bottom-3 sm:static z-10" : ""}>
                <button
                  type="submit"
                  disabled={!hasInput}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-accent-blue text-white font-medium disabled:bg-[#152034] disabled:text-text/45 disabled:cursor-not-allowed hover:bg-blue-500 active:scale-[0.99] transition group shadow-lg shadow-accent-blue/20 disabled:shadow-none"
                >
                  <span className="truncate">{submitLabel}</span>
                  {hasInput && <ArrowRight className="w-4 h-4 flex-shrink-0 group-hover:translate-x-0.5 transition-transform" aria-hidden />}
                </button>
                {hasInput && (
                  <p className="hidden sm:block text-center text-[11px] text-text/35 mt-2 font-mono">Ctrl + Enter</p>
                )}
              </div>
            </motion.form>
          ) : (
            <motion.div
              key="loading"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-card border border-border rounded-2xl p-6 sm:p-10"
              role="status"
            >
              {phase === "ranking" ? (
                <RankProgress items={rankItems} onCancel={cancel} />
              ) : (
                <SingleProgress hasTarget={!!(jobPosition || jobDescription)} onCancel={cancel} />
              )}
            </motion.div>
          )}

        {phase === "form" && <RecentHistory />}

        <footer className="mt-10 text-center text-xs text-text/35 leading-relaxed">
          El CV se procesa con IA solo para generar el análisis: no lo almacenamos.
          <br className="hidden sm:block" /> Tu historial queda guardado únicamente en este navegador.
        </footer>
      </div>
    </main>
  );
}
