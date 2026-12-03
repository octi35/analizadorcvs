"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { History, Trash2, Trophy, ChevronRight } from "lucide-react";
import type { StoredAnalysis, StoredRanking } from "@/lib/types";
import { getHistory, getRanking, removeAnalysis, clearHistory, timeAgo } from "@/lib/storage";
import { computeCandidateScore, displayName, toneOf, TONE_TEXT } from "@/lib/score";

export default function RecentHistory() {
  const [items, setItems] = useState<StoredAnalysis[]>([]);
  const [ranking, setRanking] = useState<StoredRanking | null>(null);

  useEffect(() => {
    setItems(getHistory());
    setRanking(getRanking());
  }, []);

  if (!items.length && !ranking) return null;

  return (
    <section aria-labelledby="recent-title" className="mt-10">
      <div className="flex items-center justify-between mb-3 px-1">
        <h2 id="recent-title" className="flex items-center gap-2 text-sm text-text/60">
          <History className="w-4 h-4" aria-hidden />
          Tus análisis recientes
        </h2>
        {items.length > 0 && (
          <button
            type="button"
            onClick={() => {
              if (confirm("¿Borrar todo el historial de análisis de este navegador?")) {
                clearHistory();
                setItems([]);
              }
            }}
            className="text-xs text-text/40 hover:text-accent-red transition-colors"
          >
            Borrar historial
          </button>
        )}
      </div>

      <ul className="space-y-2">
        {ranking && (
          <li>
            <Link
              href="/ranking"
              className="flex items-center gap-3 px-4 py-3 rounded-xl border border-accent-yellow/25 bg-card hover:border-accent-yellow/50 transition-colors group"
            >
              <Trophy className="w-4 h-4 text-accent-yellow flex-shrink-0" aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="text-sm text-text truncate">
                  Ranking de {ranking.candidates.length} candidatos
                  {ranking.jobPosition ? ` · ${ranking.jobPosition}` : ""}
                </div>
                <div className="text-xs text-text/45">{timeAgo(ranking.analyzedAt)}</div>
              </div>
              <ChevronRight className="w-4 h-4 text-text/30 group-hover:text-text/70 transition-colors" aria-hidden />
            </Link>
          </li>
        )}
        {items.map((h) => {
          const score = computeCandidateScore(h.analysis);
          return (
            <li key={h.id} className="group relative">
              <Link
                href={`/results?id=${h.id}`}
                className="flex items-center gap-3 px-4 py-3 pr-12 rounded-xl border border-border bg-card hover:border-accent-blue/40 transition-colors"
              >
                <span className={`font-mono text-sm font-bold w-10 flex-shrink-0 ${TONE_TEXT[toneOf(score)]}`}>
                  {score}%
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm text-text truncate">{displayName(h.analysis, h.fileName)}</div>
                  <div className="text-xs text-text/45 truncate">
                    {h.jobPosition ? `vs ${h.jobPosition} · ` : ""}
                    {h.mode === "reclutador" ? "reclutador · " : ""}
                    {timeAgo(h.analyzedAt)}
                  </div>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => {
                  removeAnalysis(h.id);
                  setItems((prev) => prev.filter((x) => x.id !== h.id));
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-text/30 hover:text-accent-red hover:bg-border/50 transition-colors sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                aria-label={`Borrar análisis de ${displayName(h.analysis, h.fileName)}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
