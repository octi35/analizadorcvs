"use client";

import { UserCircle2, ThumbsUp } from "lucide-react";
import type { AnalysisResult } from "@/lib/types";
import { toneOf, TONE_BAR, TONE_TEXT } from "@/lib/score";
import { Section, Bar, Eyebrow } from "./ui";

const DIMS: { key: "impacto" | "claridad" | "estructura" | "relevancia"; label: string; hint: string }[] = [
  { key: "impacto", label: "Impacto", hint: "Logros medibles vs. lista de tareas" },
  { key: "claridad", label: "Claridad", hint: "Se entiende rápido qué hiciste y con qué" },
  { key: "estructura", label: "Estructura", hint: "Secciones, orden, fechas y largo" },
  { key: "relevancia", label: "Relevancia", hint: "Contenido alineado al rol buscado" },
];

export default function ProfileSummary({ analysis }: { analysis: AnalysisResult }) {
  const q = analysis.calidad_cv;
  return (
    <Section id="perfil" icon={UserCircle2} title="Perfil detectado" subtitle="Cómo lee tu CV un reclutador en 30 segundos">
      <p className="text-text/90 leading-relaxed text-[15px]">{analysis.perfil_resumen}</p>

      <div className="grid md:grid-cols-2 gap-6 mt-6">
        <div>
          <Eyebrow>Calidad del CV por dimensión</Eyebrow>
          <div className="space-y-3.5">
            {DIMS.map((d, i) => {
              const v = q[d.key];
              const t = toneOf(v, 75, 55);
              return (
                <div key={d.key}>
                  <div className="flex items-baseline justify-between gap-2 mb-1.5">
                    <div className="text-sm text-text/85">
                      {d.label}
                      <span className="hidden sm:inline text-text/40 text-xs ml-2">{d.hint}</span>
                    </div>
                    <span className={`font-mono text-sm font-semibold ${TONE_TEXT[t]}`}>{v}</span>
                  </div>
                  <Bar value={v} colorClass={TONE_BAR[t]} height="h-1.5" delay={120 + i * 90} />
                </div>
              );
            })}
          </div>
        </div>

        {analysis.fortalezas_cv.length > 0 && (
          <div>
            <Eyebrow>Lo que tu CV ya hace bien</Eyebrow>
            <ul className="space-y-2.5">
              {analysis.fortalezas_cv.map((f, i) => (
                <li key={i} className="flex gap-2.5 text-sm text-text/80 leading-relaxed">
                  <ThumbsUp className="w-3.5 h-3.5 text-accent-green flex-shrink-0 mt-1" aria-hidden />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Section>
  );
}
