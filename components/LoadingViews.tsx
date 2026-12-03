"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check, Loader2, X, Clock } from "lucide-react";
import { toneOf, TONE_TEXT } from "@/lib/score";

// Animación de "leyendo el CV": documento con línea de escaneo barriendo el texto.
export function ScanningCV({ multiple = false, count = 0 }: { multiple?: boolean; count?: number }) {
  const lineWidths = ["85%", "70%", "92%", "60%", "78%", "45%"];
  return (
    <div className="relative w-24 sm:w-28" aria-hidden>
      {multiple && (
        <>
          <div className="absolute -right-2 top-2 w-full h-full rounded-xl border border-border bg-card rotate-[6deg]" />
          <div className="absolute -left-2 top-1 w-full h-full rounded-xl border border-border bg-card -rotate-[5deg]" />
        </>
      )}
      <div className="relative aspect-[3/4] rounded-xl border-2 border-accent-blue/40 bg-bg/80 overflow-hidden">
        <div className="absolute top-0 right-0 w-5 h-5 bg-card border-l border-b border-accent-blue/40 rounded-bl-md" />
        <div className="p-3 pt-5 space-y-2">
          {lineWidths.map((w, i) => (
            <motion.div
              key={i}
              className="h-1.5 rounded-full bg-accent-blue/25"
              style={{ width: w }}
              animate={{ opacity: [0.25, 0.7, 0.25] }}
              transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.18, ease: "easeInOut" }}
            />
          ))}
        </div>
        <motion.div
          className="absolute left-0 right-0 h-10 bg-gradient-to-b from-transparent via-accent-blue/25 to-transparent"
          animate={{ top: ["-15%", "100%"] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute left-0 right-0 h-[2px] bg-accent-blue shadow-[0_0_10px_2px_#3b82f6]"
          animate={{ top: ["0%", "100%"] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>
      {multiple && count > 0 && (
        <div className="absolute -bottom-2 -right-2 min-w-[22px] h-[22px] px-1.5 rounded-full bg-accent-blue text-white font-mono text-[11px] flex items-center justify-center border-2 border-card">
          {count}
        </div>
      )}
    </div>
  );
}

function useElapsed(): number {
  const [s, setS] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => setS(Math.floor((Date.now() - start) / 1000)), 500);
    return () => clearInterval(id);
  }, []);
  return s;
}

const TIPS = [
  "El 75% de los CVs se filtran por un ATS antes de que los lea una persona.",
  "Un reclutador le dedica en promedio 7 segundos a la primera lectura de un CV.",
  "Los logros con números (%, tiempos, usuarios) duplican la tasa de respuesta.",
  "Adaptar el CV a cada aviso es la mejora con más impacto que podés hacer.",
  "Para perfiles IT, 1 a 2 páginas es el largo ideal.",
];

export function SingleProgress({
  hasTarget,
  onCancel,
}: {
  hasTarget: boolean;
  onCancel: () => void;
}) {
  const elapsed = useElapsed();
  const steps = [
    { label: "Leyendo el documento", at: 0 },
    { label: "Detectando perfil, seniority y stack", at: 2 },
    { label: "Evaluando el filtro ATS", at: 4 },
    ...(hasTarget ? [{ label: "Comparando contra el puesto", at: 6 }] : []),
    { label: "Escribiendo mejoras y reescrituras", at: hasTarget ? 8 : 6 },
  ];
  const current = steps.reduce((acc, s, i) => (elapsed >= s.at ? i : acc), 0);
  const tip = TIPS[Math.floor(elapsed / 6) % TIPS.length];

  return (
    <div className="flex flex-col sm:flex-row items-center gap-8 sm:gap-10">
      <ScanningCV />
      <div className="flex-1 w-full">
        <ol className="space-y-2.5" aria-live="polite">
          {steps.map((s, i) => {
            const done = i < current;
            const active = i === current;
            return (
              <li key={s.label} className={`flex items-center gap-3 text-sm transition-colors ${done ? "text-text/50" : active ? "text-text" : "text-text/30"}`}>
                <span className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                  {done ? (
                    <Check className="w-4 h-4 text-accent-green" />
                  ) : active ? (
                    <Loader2 className="w-4 h-4 text-accent-blue animate-spin" />
                  ) : (
                    <span className="w-1.5 h-1.5 rounded-full bg-text/25" />
                  )}
                </span>
                {s.label}
              </li>
            );
          })}
        </ol>
        <div className="mt-6 flex items-center justify-between gap-3 text-xs text-text/40">
          <span className="inline-flex items-center gap-1.5 font-mono">
            <Clock className="w-3.5 h-3.5" aria-hidden /> {elapsed}s · suele tardar 10-20s
          </span>
          <button type="button" onClick={onCancel} className="text-text/50 hover:text-accent-red transition-colors">
            Cancelar
          </button>
        </div>
        <p className="mt-4 text-[13px] text-text/50 border-t border-border pt-4 min-h-[3.5rem]">
          <span className="text-accent-blue font-mono text-[11px] uppercase tracking-wider mr-2">Dato</span>
          {tip}
        </p>
      </div>
    </div>
  );
}

export type RankStatus = "pending" | "running" | "waiting" | "done" | "error";

export interface RankItem {
  name: string;
  status: RankStatus;
  score?: number;
  error?: string;
}

export function RankProgress({ items, onCancel }: { items: RankItem[]; onCancel: () => void }) {
  const elapsed = useElapsed();
  const finished = items.filter((i) => i.status === "done" || i.status === "error").length;
  const pct = Math.round((finished / Math.max(1, items.length)) * 100);

  return (
    <div>
      <div className="flex items-center gap-6 mb-6">
        <ScanningCV multiple count={items.length} />
        <div className="flex-1 min-w-0">
          <div className="font-display text-xl text-text">Analizando candidatos</div>
          <div className="text-sm text-text/55 mt-1">
            {finished} de {items.length} listos · {elapsed}s
          </div>
          <div className="h-2 rounded-full bg-border/60 overflow-hidden mt-3">
            <div className="h-full bg-accent-blue transition-[width] duration-500" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>
      <ul className="space-y-1.5 max-h-72 overflow-y-auto scrollbar-thin pr-1" aria-live="polite">
        {items.map((it) => (
          <li key={it.name} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-bg border border-border text-[13px]">
            <span className="w-4 h-4 flex items-center justify-center flex-shrink-0">
              {it.status === "done" ? (
                <Check className="w-4 h-4 text-accent-green" />
              ) : it.status === "error" ? (
                <X className="w-4 h-4 text-accent-red" />
              ) : it.status === "running" ? (
                <Loader2 className="w-4 h-4 text-accent-blue animate-spin" />
              ) : it.status === "waiting" ? (
                <Clock className="w-4 h-4 text-accent-yellow" />
              ) : (
                <span className="w-1.5 h-1.5 rounded-full bg-text/25" />
              )}
            </span>
            <span className={`min-w-0 flex-1 truncate ${it.status === "pending" ? "text-text/40" : "text-text/85"}`}>
              {it.name}
            </span>
            {it.status === "done" && typeof it.score === "number" && (
              <span className={`font-mono font-semibold ${TONE_TEXT[toneOf(it.score)]}`}>{it.score}%</span>
            )}
            {it.status === "waiting" && (
              <span className="text-accent-yellow text-xs">esperando cupo de la IA…</span>
            )}
            {it.status === "error" && (
              <span className="text-accent-red text-xs truncate max-w-[45%]" title={it.error}>
                {it.error}
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex justify-end">
        <button type="button" onClick={onCancel} className="text-xs text-text/50 hover:text-accent-red transition-colors">
          Cancelar
        </button>
      </div>
    </div>
  );
}
