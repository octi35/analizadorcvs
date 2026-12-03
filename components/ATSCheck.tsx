"use client";

import { ScanSearch, AlertCircle, CheckCircle2, Check, X, Plus } from "lucide-react";
import type { AtsCheck, CvSignals } from "@/lib/types";
import { toneOf, TONE_BAR, TONE_SOFT, TONE_TEXT } from "@/lib/score";
import { Section, Bar, Eyebrow, CopyButton } from "./ui";

function Check_({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2 text-[13px]">
      <span
        className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 ${
          ok ? "bg-accent-green/15 text-accent-green" : "bg-accent-red/15 text-accent-red"
        }`}
        aria-label={ok ? "Sí" : "No"}
      >
        {ok ? <Check className="w-2.5 h-2.5" strokeWidth={3} /> : <X className="w-2.5 h-2.5" strokeWidth={3} />}
      </span>
      <span className={ok ? "text-text/80" : "text-text/55"}>{label}</span>
    </li>
  );
}

export default function ATSCheck({ ats, signals }: { ats: AtsCheck; signals: CvSignals }) {
  const t = toneOf(ats.score);
  const s = signals.secciones;
  const lengthOk = signals.palabras >= 300 && signals.palabras <= 1300;

  return (
    <Section
      id="ats"
      icon={ScanSearch}
      title="Filtro ATS"
      subtitle="Cómo te leen los sistemas de selección automática antes que una persona"
      tone={t === "good" ? "green" : t === "mid" ? "yellow" : "red"}
      right={
        <span className={`font-mono text-[11px] px-2.5 py-1 rounded-full border tracking-wider ${TONE_SOFT[t]}`}>
          {ats.estado}
        </span>
      }
    >
      <div className="flex items-end justify-between gap-3 mb-2">
        <Eyebrow className="mb-0">Score de compatibilidad ATS</Eyebrow>
        <div className={`font-mono text-2xl font-semibold ${TONE_TEXT[t]}`}>
          {ats.score}
          <span className="text-sm text-text/30 font-normal">/100</span>
        </div>
      </div>
      <Bar value={ats.score} colorClass={TONE_BAR[t]} />

      {/* Checklist objetivo */}
      <div className="mt-6 rounded-xl border border-border bg-bg/40 p-4">
        <Eyebrow>Checklist automático</Eyebrow>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
          <Check_ ok={signals.email} label="Email de contacto" />
          <Check_ ok={signals.telefono} label="Teléfono" />
          <Check_ ok={signals.linkedin} label="Perfil de LinkedIn" />
          <Check_ ok={signals.github || signals.portfolio} label="GitHub o portfolio" />
          <Check_ ok={s.experiencia} label='Sección "Experiencia"' />
          <Check_ ok={s.educacion} label='Sección "Educación"' />
          <Check_ ok={s.habilidades} label='Sección "Habilidades / Skills"' />
          <Check_ ok={signals.logros_cuantificados >= 3} label={`Logros cuantificados (${signals.logros_cuantificados})`} />
          <Check_ ok={lengthOk} label={`Largo adecuado (${signals.palabras} palabras)`} />
          <Check_ ok={signals.calidad_texto >= 75} label="Texto legible para máquinas" />
        </ul>
      </div>

      {/* Keywords */}
      {(ats.keywords_presentes.length > 0 || ats.keywords_faltantes.length > 0) && (
        <div className="grid md:grid-cols-2 gap-5 mt-6">
          {ats.keywords_presentes.length > 0 && (
            <div>
              <Eyebrow>Keywords que el ATS encuentra</Eyebrow>
              <div className="flex flex-wrap gap-1.5">
                {ats.keywords_presentes.map((k) => (
                  <span key={k} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-accent-green/30 bg-accent-green/[0.07] text-accent-green font-mono text-[11px]">
                    <Check className="w-3 h-3" aria-hidden />
                    {k}
                  </span>
                ))}
              </div>
            </div>
          )}
          {ats.keywords_faltantes.length > 0 && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-2">
                <Eyebrow className="mb-0">Keywords que faltan</Eyebrow>
                <CopyButton compact text={ats.keywords_faltantes.join(", ")} />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ats.keywords_faltantes.map((k) => (
                  <span key={k} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-dashed border-accent-yellow/40 bg-accent-yellow/[0.06] text-accent-yellow font-mono text-[11px]">
                    <Plus className="w-3 h-3" aria-hidden />
                    {k}
                  </span>
                ))}
              </div>
              <p className="text-[11px] text-text/40 mt-2">
                Sumalas solo si realmente tenés esa experiencia; si no, están en tu plan de crecimiento.
              </p>
            </div>
          )}
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6 mt-6">
        {ats.problemas.length > 0 && (
          <div>
            <Eyebrow>Problemas detectados</Eyebrow>
            <ul className="space-y-2">
              {ats.problemas.map((p, i) => (
                <li key={i} className="flex gap-2.5 text-sm text-text/80 leading-relaxed">
                  <AlertCircle className="w-3.5 h-3.5 text-accent-red flex-shrink-0 mt-1" aria-hidden />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {ats.recomendaciones.length > 0 && (
          <div>
            <Eyebrow>Cómo mejorarlo</Eyebrow>
            <ul className="space-y-2">
              {ats.recomendaciones.map((p, i) => (
                <li key={i} className="flex gap-2.5 text-sm text-text/80 leading-relaxed">
                  <CheckCircle2 className="w-3.5 h-3.5 text-accent-green flex-shrink-0 mt-1" aria-hidden />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Section>
  );
}
