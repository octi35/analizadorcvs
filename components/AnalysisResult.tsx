"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowLeft, Printer, Plus } from "lucide-react";
import type { AnalysisResult as Analysis, Mode } from "@/lib/types";
import { displayName, requisitosRatio } from "@/lib/score";
import ResultsHero from "./ResultsHero";
import ProfileSummary from "./ProfileSummary";
import ATSCheck from "./ATSCheck";
import TargetMatch from "./TargetMatch";
import RequisitosCheck from "./RequisitosCheck";
import RoleMatches from "./RoleMatches";
import ImprovementsList from "./ImprovementsList";
import Rewrites from "./Rewrites";
import SkillsRoadmap from "./SkillsRoadmap";
import { CopyButton, btnGhost } from "./ui";

/** Texto plano del análisis para pegar en un mail, ATS o notas. */
export function buildSummaryText(a: Analysis, fileName: string): string {
  const lines: string[] = [];
  const c = a.candidato;
  lines.push(`${displayName(a, fileName)}${c.titulo ? ` — ${c.titulo}` : ""}`);
  const meta = [
    c.seniority !== "No determinado" ? c.seniority : null,
    c.anios_experiencia !== null ? `${c.anios_experiencia} años de experiencia` : null,
    c.ubicacion,
  ].filter(Boolean);
  if (meta.length) lines.push(meta.join(" · "));
  if (c.stack_principal.length) lines.push(`Stack: ${c.stack_principal.join(", ")}`);
  lines.push("");
  if (a.match_objetivo) {
    const m = a.match_objetivo;
    lines.push(`Match con ${m.puesto}: ${m.porcentaje_match}% (${m.veredicto})`);
    if (m.resumen) lines.push(m.resumen);
  }
  const req = requisitosRatio(a.requisitos_check);
  lines.push(
    `ATS: ${a.ats.score}/100 (${a.ats.estado}) · Calidad del CV: ${a.calidad_cv.score}/100${req !== null ? ` · Requisitos: ${req}%` : ""}`
  );
  lines.push("", "Perfil:", a.perfil_resumen);
  const m = a.match_objetivo;
  if (m?.fortalezas.length) lines.push("", "Fortalezas:", ...m.fortalezas.map((x) => `• ${x}`));
  if (m?.gaps.length) lines.push("", "Gaps:", ...m.gaps.map((x) => `• ${x}`));
  if (m?.red_flags.length) lines.push("", "Red flags:", ...m.red_flags.map((x) => `• ${x}`));
  if (a.puntos_mejora_cv.length)
    lines.push("", "Mejoras prioritarias:", ...a.puntos_mejora_cv.slice(0, 3).map((x) => `• ${x.problema} → ${x.solucion}`));
  return lines.join("\n");
}

interface NavItem {
  id: string;
  label: string;
}

function SectionNav({ items }: { items: NavItem[] }) {
  const [active, setActive] = useState(items[0]?.id);

  useEffect(() => {
    const els = items
      .map((i) => document.getElementById(i.id))
      .filter((e): e is HTMLElement => !!e);
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-90px 0px -60% 0px", threshold: 0 }
    );
    els.forEach((e) => obs.observe(e));
    return () => obs.disconnect();
  }, [items]);

  return (
    <nav
      aria-label="Secciones del análisis"
      className="no-print sticky top-0 z-20 -mx-4 sm:mx-0 px-4 sm:px-0 py-2.5 bg-bg/85 backdrop-blur-md border-b border-border/60 sm:border-0 sm:bg-transparent sm:backdrop-blur-none"
    >
      <div className="sm:inline-flex sm:rounded-xl sm:border sm:border-border sm:bg-card/90 sm:backdrop-blur-md sm:p-1 flex gap-1 overflow-x-auto no-scrollbar">
        {items.map((it) => (
          <a
            key={it.id}
            href={`#${it.id}`}
            aria-current={active === it.id ? "true" : undefined}
            className={`whitespace-nowrap px-3 py-1.5 rounded-lg text-[13px] transition-colors ${
              active === it.id
                ? "bg-accent-blue text-white"
                : "text-text/60 hover:text-text hover:bg-border/40"
            }`}
          >
            {it.label}
          </a>
        ))}
      </div>
    </nav>
  );
}

/** Secciones del análisis (se reusan en la página de resultado y en el detalle del ranking). */
export function AnalysisSections({
  analysis,
  mode,
  storageKey,
}: {
  analysis: Analysis;
  mode: Mode;
  storageKey?: string;
}) {
  const recruiter = mode === "reclutador";
  const match = analysis.match_objetivo && (
    <TargetMatch key="match" match={analysis.match_objetivo} mode={mode} />
  );
  const reqs = <RequisitosCheck key="reqs" items={analysis.requisitos_check} />;
  const perfil = <ProfileSummary key="perfil" analysis={analysis} />;
  const ats = <ATSCheck key="ats" ats={analysis.ats} signals={analysis.senales} />;
  const mejoras = (
    <ImprovementsList key="mejoras" items={analysis.puntos_mejora_cv} storageKey={recruiter ? undefined : storageKey} />
  );
  const rewrites = <Rewrites key="rw" items={analysis.reescrituras} />;
  const roles = <RoleMatches key="roles" roles={analysis.roles_compatibles} />;
  const plan = <SkillsRoadmap key="plan" items={analysis.habilidades_a_sumar} />;

  const order = recruiter
    ? [match, reqs, perfil, ats, roles, mejoras, rewrites, plan]
    : [perfil, match, reqs, mejoras, rewrites, ats, roles, plan];

  return <div className="space-y-5 sm:space-y-6">{order}</div>;
}

export default function AnalysisResult({
  analysis,
  fileName,
  mode,
  id,
}: {
  analysis: Analysis;
  fileName: string;
  mode: Mode;
  id: string;
}) {
  const recruiter = mode === "reclutador";
  const nav = useMemo(() => {
    const items: (NavItem | false)[] = [
      { id: "resumen", label: "Resumen" },
      !!analysis.match_objetivo && { id: "match", label: "Match" },
      analysis.requisitos_check.length > 0 && { id: "requisitos", label: "Requisitos" },
      !recruiter && { id: "mejoras", label: "Mejoras" },
      !recruiter && analysis.reescrituras.length > 0 && { id: "reescrituras", label: "Reescrituras" },
      { id: "ats", label: "ATS" },
      { id: "roles", label: "Roles" },
      recruiter && { id: "mejoras", label: "Feedback CV" },
      { id: "plan", label: "Plan" },
    ];
    return items.filter(Boolean) as NavItem[];
  }, [analysis, recruiter]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 pb-16">
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        className="no-print flex items-center justify-between gap-3 py-5 sm:py-7"
      >
        <Link href="/" className="font-display text-xl font-bold tracking-tight">
          CV<span className="text-accent-blue">ision</span>
        </Link>
        <div className="flex items-center gap-2">
          <CopyButton label="Copiar resumen" text={buildSummaryText(analysis, fileName)} className="!py-2 hidden sm:inline-flex" />
          <button type="button" onClick={() => window.print()} className={btnGhost} aria-label="Exportar a PDF">
            <Printer className="w-4 h-4" aria-hidden />
            <span className="hidden sm:inline">PDF</span>
          </button>
          <Link href="/" className={`${btnGhost} !border-accent-blue/40 !text-accent-blue`}>
            <Plus className="w-4 h-4" aria-hidden />
            <span className="hidden sm:inline">Nuevo análisis</span>
            <span className="sm:hidden">Nuevo</span>
          </Link>
        </div>
      </motion.div>

      <div className="space-y-5 sm:space-y-6">
        <ResultsHero analysis={analysis} fileName={fileName} mode={mode} />
        <SectionNav items={nav} />
        <AnalysisSections analysis={analysis} mode={mode} storageKey={id} />
      </div>

      <div className="no-print flex flex-col sm:flex-row items-center justify-center gap-3 pt-10">
        <Link href="/" className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-accent-blue text-white font-medium hover:bg-blue-500 transition-colors">
          <ArrowLeft className="w-4 h-4" aria-hidden />
          Analizar otro CV
        </Link>
        <CopyButton label="Copiar resumen" text={buildSummaryText(analysis, fileName)} className="!py-3 !px-5 sm:hidden" />
      </div>
    </div>
  );
}
