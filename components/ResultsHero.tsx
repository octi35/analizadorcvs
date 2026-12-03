"use client";

import { motion } from "framer-motion";
import { MapPin, Briefcase, Clock, FileText } from "lucide-react";
import type { AnalysisResult, Mode } from "@/lib/types";
import { requisitosRatio, toneOf, TONE_TEXT, TONE_SOFT, displayName } from "@/lib/score";
import ScoreRing from "./ScoreRing";

function Stat({
  label,
  value,
  suffix,
  hint,
  href,
}: {
  label: string;
  value: number;
  suffix: string;
  hint: string;
  href: string;
}) {
  const t = toneOf(value);
  return (
    <a
      href={href}
      className="group rounded-xl border border-border bg-bg/50 p-3 sm:p-4 hover:border-accent-blue/50 transition-colors"
    >
      <div className="text-[10px] sm:text-[11px] font-mono text-text/45 uppercase tracking-wider">
        {label}
      </div>
      <div className={`font-mono text-2xl sm:text-[28px] font-bold leading-tight mt-1 ${TONE_TEXT[t]}`}>
        {value}
        <span className="text-sm text-text/30 font-normal">{suffix}</span>
      </div>
      <div className="text-[11px] text-text/45 mt-0.5 group-hover:text-text/70 transition-colors">
        {hint}
      </div>
    </a>
  );
}

export default function ResultsHero({
  analysis,
  fileName,
  mode,
}: {
  analysis: AnalysisResult;
  fileName: string;
  mode: Mode;
}) {
  const c = analysis.candidato;
  const match = analysis.match_objetivo;
  const reqPct = requisitosRatio(analysis.requisitos_check);
  const bestRole = analysis.roles_compatibles[0];

  const primary = match
    ? { value: match.porcentaje_match, label: "Match", sub: match.puesto }
    : { value: analysis.calidad_cv.score, label: "Calidad CV", sub: "Puntaje general del CV" };
  const pt = toneOf(primary.value);

  const verdictText = match
    ? match.veredicto === "APTO"
      ? mode === "reclutador"
        ? "Recomendado avanzar"
        : "Tu perfil encaja con el puesto"
      : match.veredicto === "CON RESERVAS"
        ? mode === "reclutador"
          ? "Avanzar con reservas"
          : "Encaja, pero con gaps a cubrir"
        : mode === "reclutador"
          ? "No recomendado"
          : "Todavía lejos de este puesto"
    : primary.value >= 75
      ? "CV sólido"
      : primary.value >= 55
        ? "CV correcto, con margen de mejora"
        : "El CV necesita trabajo";

  const meta = [
    c.seniority !== "No determinado" && { Icon: Briefcase, text: c.seniority },
    c.anios_experiencia !== null && {
      Icon: Clock,
      text: `${c.anios_experiencia} año${c.anios_experiencia !== 1 ? "s" : ""} de experiencia`,
    },
    c.ubicacion && { Icon: MapPin, text: c.ubicacion },
  ].filter(Boolean) as { Icon: typeof MapPin; text: string }[];

  return (
    <motion.div
      id="resumen"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45 }}
      className="scroll-mt-24 rounded-2xl border border-border bg-card overflow-hidden print-card"
    >
      {/* Identidad */}
      <div className="p-5 sm:p-7 border-b border-border bg-gradient-to-br from-accent-blue/[0.07] to-transparent">
        <div className="flex items-center gap-2 text-[11px] font-mono text-text/40 mb-2 min-w-0">
          <FileText className="w-3.5 h-3.5 flex-shrink-0" aria-hidden />
          <span className="truncate">{fileName}</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-text leading-tight break-words">
          {displayName(analysis, fileName)}
        </h1>
        {c.titulo && <p className="text-text/70 mt-1">{c.titulo}</p>}
        {meta.length > 0 && (
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3 text-[13px] text-text/60">
            {meta.map(({ Icon, text }) => (
              <span key={text} className="inline-flex items-center gap-1.5">
                <Icon className="w-3.5 h-3.5 text-text/40" aria-hidden />
                {text}
              </span>
            ))}
          </div>
        )}
        {c.stack_principal.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-4">
            {c.stack_principal.map((s) => (
              <span
                key={s}
                className="px-2.5 py-1 rounded-md border border-border bg-bg/60 font-mono text-[11px] text-text/75"
              >
                {s}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Puntajes */}
      <div className="p-5 sm:p-7 flex flex-col md:flex-row md:items-center gap-6">
        <div className="flex items-center gap-5 md:flex-col md:items-center md:gap-3 md:w-44 flex-shrink-0">
          <ScoreRing value={primary.value} size={124} colorClass={TONE_TEXT[pt]} label={primary.label} />
          <div className="md:text-center min-w-0">
            <div className={`inline-flex px-2.5 py-1 rounded-full border text-[11px] font-mono tracking-wide ${TONE_SOFT[pt]}`}>
              {match ? match.veredicto : `${primary.value}/100`}
            </div>
            <div className="text-sm text-text/80 mt-2 font-medium">{verdictText}</div>
            <div className="text-xs text-text/45 mt-0.5 truncate max-w-[220px]">{primary.sub}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 flex-1">
          <Stat label="Filtro ATS" value={analysis.ats.score} suffix="/100" hint={analysis.ats.estado === "PASA" ? "Pasa el filtro" : analysis.ats.estado === "PARCIAL" ? "Pasa con riesgo" : "Probable descarte"} href="#ats" />
          <Stat label="Calidad CV" value={analysis.calidad_cv.score} suffix="/100" hint="Impacto, claridad, estructura" href="#mejoras" />
          {reqPct !== null ? (
            <Stat
              label="Requisitos"
              value={reqPct}
              suffix="%"
              hint={`${analysis.requisitos_check.filter((r) => r.cumple === "Sí").length} de ${analysis.requisitos_check.length} cumplidos`}
              href="#match"
            />
          ) : (
            <Stat
              label="Keywords"
              value={Math.round(
                (analysis.ats.keywords_presentes.length /
                  Math.max(1, analysis.ats.keywords_presentes.length + analysis.ats.keywords_faltantes.length)) *
                  100
              )}
              suffix="%"
              hint="Cobertura de keywords del rol"
              href="#ats"
            />
          )}
          {bestRole && (
            <Stat
              label="Mejor rol"
              value={bestRole.porcentaje_match}
              suffix="%"
              hint={bestRole.puesto}
              href="#roles"
            />
          )}
        </div>
      </div>
    </motion.div>
  );
}
