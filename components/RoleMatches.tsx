"use client";

import { Compass } from "lucide-react";
import type { RoleMatch } from "@/lib/types";
import { toneOf, TONE_BAR, TONE_TEXT } from "@/lib/score";
import { Section, Bar } from "./ui";

export default function RoleMatches({ roles }: { roles: RoleMatch[] }) {
  if (!roles.length) return null;
  return (
    <Section
      id="roles"
      icon={Compass}
      title="Roles donde mejor encajás"
      subtitle="Puestos IT compatibles con tu experiencia actual"
    >
      <ul className="divide-y divide-border">
        {roles.map((r, i) => {
          const t = toneOf(r.porcentaje_match);
          return (
            <li key={`${r.puesto}-${i}`} className="py-4 first:pt-0 last:pb-0">
              <div className="flex items-baseline justify-between gap-3 mb-2">
                <div className="flex items-baseline gap-2.5 min-w-0">
                  <span className="font-mono text-xs text-text/35">{String(i + 1).padStart(2, "0")}</span>
                  <span className="font-display text-base sm:text-[17px] text-text">{r.puesto}</span>
                </div>
                <span className={`font-mono text-lg font-semibold ${TONE_TEXT[t]}`}>{r.porcentaje_match}%</span>
              </div>
              <Bar value={r.porcentaje_match} colorClass={TONE_BAR[t]} height="h-1.5" delay={100 + i * 80} />
              {r.motivo && <p className="mt-2 text-sm text-text/60 leading-relaxed">{r.motivo}</p>}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
