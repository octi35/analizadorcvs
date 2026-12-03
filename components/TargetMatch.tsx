"use client";

import {
  Crosshair,
  CheckCircle2,
  MinusCircle,
  Flag,
  MessageCircleQuestion,
} from "lucide-react";
import type { MatchObjetivo, Mode } from "@/lib/types";
import { toneOf, TONE_BAR, TONE_SOFT, TONE_TEXT } from "@/lib/score";
import { Section, Bar, Eyebrow, CopyButton } from "./ui";

function List({
  items,
  Icon,
  iconClass,
}: {
  items: string[];
  Icon: typeof CheckCircle2;
  iconClass: string;
}) {
  return (
    <ul className="space-y-2">
      {items.map((it, i) => (
        <li key={i} className="flex gap-2.5 text-sm text-text/80 leading-relaxed">
          <Icon className={`w-3.5 h-3.5 ${iconClass} flex-shrink-0 mt-1`} aria-hidden />
          <span>{it}</span>
        </li>
      ))}
    </ul>
  );
}

export default function TargetMatch({
  match,
  mode,
}: {
  match: MatchObjetivo;
  mode: Mode;
}) {
  const t = toneOf(match.porcentaje_match);
  const recruiter = mode === "reclutador";

  return (
    <Section
      id="match"
      icon={Crosshair}
      title={`Match con ${match.puesto}`}
      subtitle={recruiter ? "Evaluación del candidato contra el puesto" : "Qué tan cerca estás del puesto que buscás"}
      tone={t === "good" ? "green" : t === "mid" ? "yellow" : "red"}
      right={
        <span className={`font-mono text-[11px] px-2.5 py-1 rounded-full border tracking-wider ${TONE_SOFT[t]}`}>
          {match.veredicto}
        </span>
      }
    >
      <div className="flex items-end justify-between gap-3 mb-2">
        <Eyebrow className="mb-0">Afinidad con el puesto</Eyebrow>
        <div className={`font-mono text-2xl font-semibold ${TONE_TEXT[t]}`}>
          {match.porcentaje_match}
          <span className="text-sm text-text/30 font-normal">%</span>
        </div>
      </div>
      <Bar value={match.porcentaje_match} colorClass={TONE_BAR[t]} />

      {match.resumen && (
        <p className="mt-5 text-[15px] text-text/90 leading-relaxed border-l-2 border-accent-blue/50 pl-4">
          {match.resumen}
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 mt-6">
        {match.fortalezas.length > 0 && (
          <div>
            <Eyebrow className="!text-accent-green">Fortalezas para el puesto</Eyebrow>
            <List items={match.fortalezas} Icon={CheckCircle2} iconClass="text-accent-green" />
          </div>
        )}
        {match.gaps.length > 0 && (
          <div>
            <Eyebrow className="!text-accent-yellow">
              {recruiter ? "Gaps del candidato" : "Lo que te falta demostrar"}
            </Eyebrow>
            <List items={match.gaps} Icon={MinusCircle} iconClass="text-accent-yellow" />
          </div>
        )}
        {match.red_flags.length > 0 && (
          <div>
            <Eyebrow className="!text-accent-red">
              {recruiter ? "Red flags" : "Lo que un reclutador podría cuestionar"}
            </Eyebrow>
            <List items={match.red_flags} Icon={Flag} iconClass="text-accent-red" />
          </div>
        )}
        {match.preguntas_entrevista.length > 0 && (
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <Eyebrow className="!text-accent-blue mb-0">
                {recruiter ? "Preguntas para la entrevista" : "Preguntas que te pueden hacer"}
              </Eyebrow>
              <CopyButton
                compact
                text={match.preguntas_entrevista.map((p, i) => `${i + 1}. ${p}`).join("\n")}
              />
            </div>
            <List items={match.preguntas_entrevista} Icon={MessageCircleQuestion} iconClass="text-accent-blue" />
          </div>
        )}
      </div>
    </Section>
  );
}
