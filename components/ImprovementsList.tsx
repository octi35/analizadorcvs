"use client";

import { useEffect, useState } from "react";
import { Wrench, ArrowRight, Check } from "lucide-react";
import type { PuntoMejora, Prioridad } from "@/lib/types";
import { Section } from "./ui";

const IMPACT: Record<Prioridad, { label: string; cls: string }> = {
  Alta: { label: "Impacto alto", cls: "bg-accent-red/10 text-accent-red border-accent-red/35" },
  Media: { label: "Impacto medio", cls: "bg-accent-yellow/10 text-accent-yellow border-accent-yellow/35" },
  Baja: { label: "Impacto bajo", cls: "bg-accent-blue/10 text-accent-blue border-accent-blue/35" },
};

/** Lista de mejoras con checkboxes que se recuerdan por análisis (progreso del usuario). */
export default function ImprovementsList({
  items,
  storageKey,
}: {
  items: PuntoMejora[];
  storageKey?: string;
}) {
  const [done, setDone] = useState<number[]>([]);
  const key = storageKey ? `cvision:done:${storageKey}` : null;

  useEffect(() => {
    if (!key) return;
    try {
      const raw = localStorage.getItem(key);
      if (raw) setDone(JSON.parse(raw));
    } catch {
      /* noop */
    }
  }, [key]);

  const toggle = (i: number) => {
    setDone((prev) => {
      const next = prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i];
      if (key) {
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          /* noop */
        }
      }
      return next;
    });
  };

  if (!items.length) return null;
  const pct = Math.round((done.length / items.length) * 100);

  return (
    <Section
      id="mejoras"
      icon={Wrench}
      title="Mejoras para tu CV"
      subtitle="Ordenadas por impacto. Marcalas a medida que las resolvés."
      tone="yellow"
      right={
        storageKey ? (
          <div className="flex items-center gap-2 font-mono text-[11px] text-text/50">
            <div className="w-16 h-1.5 rounded-full bg-border/60 overflow-hidden">
              <div className="h-full bg-accent-green transition-[width] duration-500" style={{ width: `${pct}%` }} />
            </div>
            {done.length}/{items.length}
          </div>
        ) : undefined
      }
    >
      <ul className="space-y-3">
        {items.map((it, i) => {
          const isDone = done.includes(i);
          const imp = IMPACT[it.impacto];
          return (
            <li
              key={i}
              className={`rounded-xl border p-4 transition-colors ${
                isDone ? "border-accent-green/30 bg-accent-green/[0.04]" : "border-border bg-bg/40"
              }`}
            >
              <div className="flex gap-3">
                {storageKey && (
                  <button
                    type="button"
                    onClick={() => toggle(i)}
                    aria-pressed={isDone}
                    aria-label={isDone ? "Marcar como pendiente" : "Marcar como hecha"}
                    className={`no-print w-5 h-5 mt-0.5 rounded-md border flex items-center justify-center flex-shrink-0 transition-colors ${
                      isDone
                        ? "bg-accent-green border-accent-green text-bg"
                        : "border-text/25 hover:border-accent-green"
                    }`}
                  >
                    {isDone && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                  </button>
                )}
                <div className={`min-w-0 flex-1 ${isDone ? "opacity-55" : ""}`}>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-text/60">
                      {it.seccion}
                    </span>
                    <span className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${imp.cls}`}>
                      {imp.label}
                    </span>
                  </div>
                  <p className={`text-sm text-text/85 leading-relaxed ${isDone ? "line-through decoration-text/30" : ""}`}>
                    {it.problema}
                  </p>
                  {it.solucion && (
                    <div className="flex gap-2 mt-2 text-sm text-accent-green/90 leading-relaxed">
                      <ArrowRight className="w-3.5 h-3.5 mt-1 flex-shrink-0" aria-hidden />
                      <span>{it.solucion}</span>
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
