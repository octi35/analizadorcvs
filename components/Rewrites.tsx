"use client";

import { PenLine } from "lucide-react";
import type { Reescritura } from "@/lib/types";
import { Section, CopyButton } from "./ui";

/** Resalta los placeholders [X%] para que el usuario sepa qué completar. */
function withPlaceholders(text: string) {
  const parts = text.split(/(\[[^\]]{1,30}\])/g);
  return parts.map((p, i) =>
    /^\[[^\]]+\]$/.test(p) ? (
      <mark
        key={i}
        className="bg-accent-yellow/15 text-accent-yellow rounded px-1 font-mono text-[0.85em]"
        title="Completá con tu dato real"
      >
        {p}
      </mark>
    ) : (
      <span key={i}>{p}</span>
    )
  );
}

export default function Rewrites({ items }: { items: Reescritura[] }) {
  if (!items.length) return null;
  const hasPlaceholders = items.some((it) => /\[[^\]]+\]/.test(it.mejorada));

  return (
    <Section
      id="reescrituras"
      icon={PenLine}
      title="Reescrituras listas para usar"
      subtitle="Tus viñetas más débiles, reescritas con verbo de acción + resultado"
      right={
        items.length > 1 ? (
          <CopyButton label="Copiar todas" text={items.map((it) => `• ${it.mejorada}`).join("\n")} />
        ) : undefined
      }
    >
      {hasPlaceholders && (
        <p className="text-xs text-text/50 mb-4">
          Completá los campos{" "}
          <mark className="bg-accent-yellow/15 text-accent-yellow rounded px-1 font-mono">[resaltados]</mark>{" "}
          con tus números reales: no los inventamos.
        </p>
      )}
      <ul className="space-y-3">
        {items.map((it, i) => (
          <li key={i} className="rounded-xl border border-border overflow-hidden">
            <div className="px-4 py-3 bg-accent-red/[0.04] border-b border-border">
              <div className="font-mono text-[10px] uppercase tracking-wider text-accent-red/80 mb-1">Antes</div>
              <p className="text-sm text-text/55 leading-relaxed">{it.original}</p>
            </div>
            <div className="px-4 py-3 bg-accent-green/[0.04]">
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="font-mono text-[10px] uppercase tracking-wider text-accent-green">Después</div>
                <CopyButton compact text={it.mejorada} />
              </div>
              <p className="text-sm text-text/90 leading-relaxed">{withPlaceholders(it.mejorada)}</p>
              {it.motivo && <p className="text-xs text-text/45 mt-2">{it.motivo}</p>}
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}
