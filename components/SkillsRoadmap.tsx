"use client";

import { Rocket, Code2, Users } from "lucide-react";
import type { HabilidadSumar, Prioridad } from "@/lib/types";
import { Section } from "./ui";

const COLS: { prio: Prioridad; title: string; hint: string; dot: string }[] = [
  { prio: "Alta", title: "Ahora", hint: "Lo que más te acerca al próximo paso", dot: "bg-accent-red" },
  { prio: "Media", title: "Próximos meses", hint: "Te diferencia del resto", dot: "bg-accent-yellow" },
  { prio: "Baja", title: "Más adelante", hint: "Suma, pero no es urgente", dot: "bg-accent-blue" },
];

export default function SkillsRoadmap({ items }: { items: HabilidadSumar[] }) {
  if (!items.length) return null;
  const cols = COLS.map((c) => ({ ...c, items: items.filter((h) => h.prioridad === c.prio) })).filter(
    (c) => c.items.length > 0
  );

  return (
    <Section
      id="plan"
      icon={Rocket}
      title="Plan de crecimiento"
      subtitle="Habilidades para sumar, con un recurso concreto para cada una"
    >
      <div className={`grid gap-5 ${cols.length >= 3 ? "lg:grid-cols-3" : cols.length === 2 ? "md:grid-cols-2" : ""}`}>
        {cols.map((c) => (
          <div key={c.prio}>
            <div className="flex items-center gap-2 mb-1">
              <span className={`w-2 h-2 rounded-full ${c.dot}`} aria-hidden />
              <h3 className="font-display text-[15px] text-text">{c.title}</h3>
            </div>
            <p className="text-[11px] text-text/40 mb-3">{c.hint}</p>
            <ul className="space-y-2.5">
              {c.items.map((h, i) => {
                const Icon = h.tipo === "Technical" ? Code2 : Users;
                return (
                  <li key={i} className="rounded-xl border border-border bg-bg/40 p-3.5 hover:border-accent-blue/40 transition-colors">
                    <div className="flex items-center gap-2 mb-1.5">
                      <Icon className="w-3.5 h-3.5 text-accent-blue flex-shrink-0" aria-hidden />
                      <span className="text-sm font-medium text-text">{h.habilidad}</span>
                      <span className="ml-auto font-mono text-[10px] text-text/40">
                        {h.tipo === "Technical" ? "técnica" : "blanda"}
                      </span>
                    </div>
                    {h.recurso_sugerido && (
                      <p className="text-[13px] text-text/60 leading-relaxed">{h.recurso_sugerido}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}
