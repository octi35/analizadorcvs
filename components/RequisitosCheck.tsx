"use client";

import { ClipboardCheck, Check, AlertTriangle, X } from "lucide-react";
import type { RequisitoCheck, CumpleEstado } from "@/lib/types";
import { Section } from "./ui";

export const CUMPLE_STYLE: Record<
  CumpleEstado,
  { Icon: typeof Check; pill: string; bar: string; label: string }
> = {
  Sí: {
    Icon: Check,
    pill: "bg-accent-green/10 border-accent-green/40 text-accent-green",
    bar: "bg-accent-green",
    label: "Cumple",
  },
  Parcial: {
    Icon: AlertTriangle,
    pill: "bg-accent-yellow/10 border-accent-yellow/40 text-accent-yellow",
    bar: "bg-accent-yellow",
    label: "Parcial",
  },
  No: {
    Icon: X,
    pill: "bg-accent-red/10 border-accent-red/40 text-accent-red",
    bar: "bg-accent-red",
    label: "No cumple",
  },
};

export default function RequisitosCheck({ items }: { items: RequisitoCheck[] }) {
  if (!items.length) return null;

  const counts = items.reduce<Record<CumpleEstado, number>>(
    (acc, it) => {
      acc[it.cumple] += 1;
      return acc;
    },
    { Sí: 0, Parcial: 0, No: 0 }
  );

  return (
    <Section
      id="requisitos"
      icon={ClipboardCheck}
      title="Checklist de requisitos"
      subtitle="Cada requisito del puesto contra la evidencia del CV"
    >
      {/* Barra apilada de resumen */}
      <div className="flex h-2.5 rounded-full overflow-hidden bg-border/60 mb-2" aria-hidden>
        {(["Sí", "Parcial", "No"] as CumpleEstado[]).map((k) =>
          counts[k] ? (
            <div
              key={k}
              className={CUMPLE_STYLE[k].bar}
              style={{ width: `${(counts[k] / items.length) * 100}%` }}
            />
          ) : null
        )}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-text/55 mb-5">
        <span><b className="text-accent-green">{counts["Sí"]}</b> cumple</span>
        <span><b className="text-accent-yellow">{counts.Parcial}</b> parcial</span>
        <span><b className="text-accent-red">{counts.No}</b> no cumple</span>
      </div>

      <ul className="space-y-2.5">
        {items.map((it, i) => {
          const s = CUMPLE_STYLE[it.cumple];
          return (
            <li key={i} className="flex gap-3 border border-border rounded-xl p-3 sm:p-4 bg-bg/40">
              <div
                className={`w-6 h-6 rounded-md border ${s.pill} flex items-center justify-center flex-shrink-0 mt-0.5`}
                aria-label={s.label}
              >
                <s.Icon className="w-3.5 h-3.5" aria-hidden />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span className="text-text text-sm sm:text-[15px] font-medium leading-snug">
                    {it.requisito}
                  </span>
                  <span className={`font-mono text-[10px] px-2 py-0.5 rounded-full border ${s.pill} flex-shrink-0`}>
                    {s.label}
                  </span>
                </div>
                {it.evidencia && (
                  <p className="mt-1 text-xs sm:text-[13px] text-text/55 leading-relaxed">
                    {it.evidencia}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
