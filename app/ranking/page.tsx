"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Trophy,
  ChevronDown,
  AlertTriangle,
  Crown,
  Flag,
  Download,
  Plus,
  ArrowUpDown,
  Users,
} from "lucide-react";
import { AnalysisSections, buildSummaryText } from "@/components/AnalysisResult";
import { EmptyState, CopyButton, btnGhost, btnPrimary } from "@/components/ui";
import { getRanking, timeAgo } from "@/lib/storage";
import { displayName, requisitosRatio, toneOf, TONE_BAR, TONE_SOFT, TONE_TEXT } from "@/lib/score";
import type { RankedCandidate, StoredRanking } from "@/lib/types";

type SortKey = "score" | "req" | "ats" | "calidad" | "anios";

const COLS: { key: SortKey; label: string; title: string }[] = [
  { key: "score", label: "Match", title: "Match general con el puesto" },
  { key: "req", label: "Req.", title: "% de requisitos cumplidos" },
  { key: "ats", label: "ATS", title: "Score de filtro ATS" },
  { key: "calidad", label: "CV", title: "Calidad del CV" },
  { key: "anios", label: "Años", title: "Años de experiencia" },
];

function metric(c: RankedCandidate, key: SortKey): number | null {
  const a = c.analysis!;
  switch (key) {
    case "score":
      return c.score;
    case "req":
      return requisitosRatio(a.requisitos_check);
    case "ats":
      return a.ats.score;
    case "calidad":
      return a.calidad_cv.score;
    case "anios":
      return a.candidato.anios_experiencia;
  }
}

function csvEscape(v: unknown): string {
  const s = v == null ? "" : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function exportCsv(data: StoredRanking, ranked: RankedCandidate[]) {
  const header = [
    "Puesto", "Candidato", "Archivo", "Match %", "Veredicto", "Requisitos %", "ATS", "Calidad CV",
    "Seniority", "Años exp.", "Ubicación", "Stack", "Fortalezas", "Gaps", "Red flags",
  ];
  const rows = ranked.map((c, i) => {
    const a = c.analysis!;
    const m = a.match_objetivo;
    return [
      i + 1, displayName(a, c.fileName), c.fileName, c.score, m?.veredicto ?? "",
      requisitosRatio(a.requisitos_check) ?? "", a.ats.score, a.calidad_cv.score,
      a.candidato.seniority, a.candidato.anios_experiencia ?? "", a.candidato.ubicacion ?? "",
      a.candidato.stack_principal.join(", "), m?.fortalezas.join(" | ") ?? "",
      m?.gaps.join(" | ") ?? "", m?.red_flags.join(" | ") ?? "",
    ];
  });
  const csv = "﻿" + [header, ...rows].map((r) => r.map(csvEscape).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `ranking-${(data.jobPosition || "candidatos").toLowerCase().replace(/[^a-z0-9]+/gi, "-")}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function RankBadge({ rank }: { rank: number }) {
  const cls =
    rank === 1
      ? "bg-accent-yellow/15 border-accent-yellow/50 text-accent-yellow"
      : rank <= 3
        ? "bg-accent-blue/10 border-accent-blue/40 text-accent-blue"
        : "bg-bg border-border text-text/50";
  return (
    <div className={`w-9 h-9 rounded-full border flex items-center justify-center flex-shrink-0 font-mono text-sm font-semibold ${cls}`}>
      {rank === 1 ? <Crown className="w-4 h-4" aria-label="Primer puesto" /> : rank}
    </div>
  );
}

export default function RankingPage() {
  const [data, setData] = useState<StoredRanking | null>(null);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [sort, setSort] = useState<SortKey>("score");

  useEffect(() => {
    setData(getRanking());
    setReady(true);
  }, []);

  const ok = useMemo(() => (data?.candidates ?? []).filter((c) => c.analysis), [data]);
  const failed = useMemo(() => (data?.candidates ?? []).filter((c) => !c.analysis), [data]);
  const sorted = useMemo(
    () => [...ok].sort((a, b) => (metric(b, sort) ?? -1) - (metric(a, sort) ?? -1) || b.score - a.score),
    [ok, sort]
  );
  // El puesto en el ranking siempre es por score general
  const rankOf = useMemo(() => new Map(ok.map((c, i) => [c.fileName, i + 1])), [ok]);

  if (!ready) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <div className="font-mono text-sm text-text/40">Cargando ranking...</div>
      </main>
    );
  }

  if (!data || ok.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="Sin ranking disponible"
        text="No encontramos una comparación reciente. Pasá a modo reclutador y subí 2 o más CVs."
        action={
          <Link href="/" className={btnPrimary}>
            Comparar candidatos
          </Link>
        }
      />
    );
  }

  const best = ok[0];
  const bestA = best.analysis!;
  const hasReqs = ok.some((c) => c.analysis!.requisitos_check.length > 0);
  const cols = COLS.filter((c) => c.key !== "req" || hasReqs);

  return (
    <main className="min-h-screen">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pb-16">
        <div className="no-print flex items-center justify-between gap-3 py-5 sm:py-7">
          <Link href="/" className="font-display text-xl font-bold tracking-tight">
            CV<span className="text-accent-blue">ision</span>
          </Link>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => exportCsv(data, ok)} className={btnGhost}>
              <Download className="w-4 h-4" aria-hidden />
              <span className="hidden sm:inline">Exportar CSV</span>
              <span className="sm:hidden">CSV</span>
            </button>
            <Link href="/" className={`${btnGhost} !border-accent-blue/40 !text-accent-blue`}>
              <Plus className="w-4 h-4" aria-hidden />
              <span className="hidden sm:inline">Nueva comparación</span>
              <span className="sm:hidden">Nueva</span>
            </Link>
          </div>
        </div>

        <motion.header initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
          <div className="flex items-center gap-2 text-xs font-mono text-text/45 mb-2">
            <Trophy className="w-3.5 h-3.5 text-accent-yellow" aria-hidden />
            Ranking · {timeAgo(data.analyzedAt)}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold leading-tight">
            {data.jobPosition || "Comparación de candidatos"}
          </h1>
          <p className="text-sm text-text/55 mt-2">
            {ok.length} candidato{ok.length !== 1 ? "s" : ""} analizado{ok.length !== 1 ? "s" : ""}
            {failed.length > 0 ? ` · ${failed.length} con error` : ""}
          </p>
        </motion.header>

        {/* Mejor candidato */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="rounded-2xl border border-accent-yellow/35 bg-gradient-to-br from-accent-yellow/[0.08] to-transparent p-5 sm:p-6 mb-6"
        >
          <div className="flex items-center gap-2 mb-3 text-accent-yellow">
            <Crown className="w-4 h-4" aria-hidden />
            <span className="font-mono text-xs uppercase tracking-wider">Mejor match</span>
          </div>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="font-display text-2xl text-text break-words">{displayName(bestA, best.fileName)}</div>
              <div className="text-sm text-text/60 mt-0.5">
                {[bestA.candidato.titulo, bestA.candidato.seniority !== "No determinado" && bestA.candidato.seniority, bestA.candidato.anios_experiencia !== null && `${bestA.candidato.anios_experiencia} años`]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
              {bestA.match_objetivo?.resumen && (
                <p className="text-sm text-text/80 mt-3 leading-relaxed max-w-2xl">{bestA.match_objetivo.resumen}</p>
              )}
            </div>
            <div className={`font-mono text-4xl sm:text-5xl font-bold flex-shrink-0 ${TONE_TEXT[toneOf(best.score)]}`}>
              {best.score}
              <span className="text-lg text-text/30 font-normal">%</span>
            </div>
          </div>
        </motion.div>

        {/* Tabla comparativa */}
        {ok.length > 1 && (
          <section aria-labelledby="cmp-title" className="rounded-2xl border border-border bg-card mb-6 overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
              <h2 id="cmp-title" className="font-display text-lg">Comparativa</h2>
              <span className="text-[11px] text-text/40 inline-flex items-center gap-1">
                <ArrowUpDown className="w-3 h-3" aria-hidden /> tocá una columna para ordenar
              </span>
            </div>
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-sm min-w-[560px]">
                <thead>
                  <tr className="text-left text-[11px] font-mono uppercase tracking-wider text-text/45 border-y border-border">
                    <th className="px-5 py-2.5 font-normal">Candidato</th>
                    {cols.map((c) => (
                      <th key={c.key} className="px-2 py-2.5 font-normal text-right" aria-sort={sort === c.key ? "descending" : "none"}>
                        <button
                          type="button"
                          title={c.title}
                          onClick={() => setSort(c.key)}
                          className={`inline-flex items-center gap-1 hover:text-text transition-colors ${sort === c.key ? "text-accent-blue" : ""}`}
                        >
                          {c.label}
                          {sort === c.key && <ChevronDown className="w-3 h-3" aria-hidden />}
                        </button>
                      </th>
                    ))}
                    <th className="px-5 py-2.5 font-normal text-right">Flags</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((c) => {
                    const a = c.analysis!;
                    const flags = a.match_objetivo?.red_flags.length ?? 0;
                    return (
                      <tr
                        key={c.fileName}
                        className="border-b border-border/60 last:border-0 hover:bg-bg/50 cursor-pointer"
                        onClick={() => {
                          setOpen(c.fileName);
                          setTimeout(() => document.getElementById(`cand-${rankOf.get(c.fileName)}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
                        }}
                      >
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono text-xs text-text/40 w-5">{rankOf.get(c.fileName)}</span>
                            <div className="min-w-0">
                              <div className="text-text truncate max-w-[220px]">{displayName(a, c.fileName)}</div>
                              <div className="text-[11px] text-text/45">{a.candidato.seniority}</div>
                            </div>
                          </div>
                        </td>
                        {cols.map((col) => {
                          const v = metric(c, col.key);
                          const tone = col.key === "anios" ? null : v === null ? null : toneOf(v);
                          return (
                            <td key={col.key} className={`px-2 py-3 text-right font-mono ${tone ? TONE_TEXT[tone] : "text-text/70"} ${sort === col.key ? "font-semibold" : ""}`}>
                              {v === null ? "—" : col.key === "anios" ? v : `${v}`}
                            </td>
                          );
                        })}
                        <td className="px-5 py-3 text-right">
                          {flags > 0 ? (
                            <span className="inline-flex items-center gap-1 text-accent-red font-mono text-xs">
                              <Flag className="w-3 h-3" aria-hidden />
                              {flags}
                            </span>
                          ) : (
                            <span className="text-text/30 font-mono text-xs">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Detalle por candidato */}
        <h2 className="font-display text-lg mb-3">Detalle por candidato</h2>
        <div className="space-y-3">
          {ok.map((c, i) => {
            const a = c.analysis!;
            const t = toneOf(c.score);
            const isOpen = open === c.fileName;
            const m = a.match_objetivo;
            return (
              <motion.div
                key={c.fileName}
                id={`cand-${i + 1}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: Math.min(i, 8) * 0.04 }}
                className={`scroll-mt-4 rounded-2xl border bg-card overflow-hidden transition-colors ${isOpen ? "border-accent-blue/40" : "border-border"}`}
              >
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : c.fileName)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center gap-3 sm:gap-4 p-4 sm:p-5 text-left hover:bg-bg/40 transition-colors"
                >
                  <RankBadge rank={i + 1} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] text-text font-medium truncate">{displayName(a, c.fileName)}</div>
                    <div className="text-xs text-text/50 truncate mt-0.5">
                      {[a.candidato.titulo, a.candidato.anios_experiencia !== null && `${a.candidato.anios_experiencia} años`].filter(Boolean).join(" · ")}
                    </div>
                    <div className="flex items-center gap-2 mt-2">
                      <div className="h-1.5 w-20 sm:w-36 rounded-full bg-border/60 overflow-hidden">
                        <div className={`h-full ${TONE_BAR[t]}`} style={{ width: `${c.score}%` }} />
                      </div>
                      {m && (
                        <span className={`hidden sm:inline font-mono text-[10px] px-2 py-0.5 rounded-full border ${TONE_SOFT[t]}`}>
                          {m.veredicto}
                        </span>
                      )}
                      {m && m.red_flags.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-accent-red text-[11px] font-mono">
                          <Flag className="w-3 h-3" aria-hidden />
                          {m.red_flags.length}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className={`font-mono text-2xl font-bold ${TONE_TEXT[t]} flex-shrink-0`}>
                    {c.score}
                    <span className="text-xs text-text/30 font-normal">%</span>
                  </div>
                  <ChevronDown className={`w-5 h-5 text-text/40 flex-shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="overflow-hidden"
                    >
                      <div className="px-3 sm:px-5 pb-5 pt-4 border-t border-border bg-bg/30">
                        <div className="flex justify-end mb-3">
                          <CopyButton label="Copiar resumen del candidato" text={buildSummaryText(a, c.fileName)} />
                        </div>
                        <AnalysisSections analysis={a} mode="reclutador" />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>

        {failed.length > 0 && (
          <div className="mt-6 rounded-2xl border border-border bg-card p-4 sm:p-5">
            <div className="flex items-center gap-2 mb-3 text-text/55">
              <AlertTriangle className="w-4 h-4 text-accent-yellow" aria-hidden />
              <span className="text-sm">No se pudieron analizar ({failed.length})</span>
            </div>
            <ul className="space-y-1.5">
              {failed.map((c) => (
                <li key={c.fileName} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-3 text-xs">
                  <span className="text-text/75 truncate font-mono">{c.fileName}</span>
                  <span className="text-accent-red">{c.error}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </main>
  );
}
