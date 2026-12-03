"use client";

import { useEffect, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Check, Copy, type LucideIcon } from "lucide-react";

/** Tarjeta de sección con encabezado consistente y ancla para la navegación. */
export function Section({
  id,
  icon: Icon,
  title,
  subtitle,
  right,
  children,
  tone = "blue",
  className = "",
}: {
  id?: string;
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
  tone?: "blue" | "green" | "yellow" | "red";
  className?: string;
}) {
  const toneCls = {
    blue: "bg-accent-blue/10 border-accent-blue/30 text-accent-blue",
    green: "bg-accent-green/10 border-accent-green/30 text-accent-green",
    yellow: "bg-accent-yellow/10 border-accent-yellow/30 text-accent-yellow",
    red: "bg-accent-red/10 border-accent-red/30 text-accent-red",
  }[tone];
  return (
    <motion.section
      id={id}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.4 }}
      className={`scroll-mt-24 bg-card border border-border rounded-2xl p-5 sm:p-7 print-card ${className}`}
    >
      <header className="flex items-start justify-between gap-3 mb-5 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-9 h-9 rounded-lg border flex items-center justify-center flex-shrink-0 ${toneCls}`}
          >
            <Icon className="w-[18px] h-[18px]" aria-hidden />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl text-text leading-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-[13px] text-text/50 mt-0.5">{subtitle}</p>
            )}
          </div>
        </div>
        {right}
      </header>
      {children}
    </motion.section>
  );
}

export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`text-[11px] font-mono uppercase tracking-wider text-text/45 mb-2 ${className}`}
    >
      {children}
    </div>
  );
}

/** Barra de progreso animada. */
export function Bar({
  value,
  colorClass,
  height = "h-2",
  delay = 80,
}: {
  value: number;
  colorClass: string;
  height?: string;
  delay?: number;
}) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setW(Math.max(0, Math.min(100, value))), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return (
    <div
      className={`${height} rounded-full bg-border/60 overflow-hidden`}
      role="progressbar"
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full ${colorClass} transition-[width] duration-[1100ms] ease-out`}
        style={{ width: `${w}%` }}
      />
    </div>
  );
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fallback para contextos sin permiso de clipboard
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

export function CopyButton({
  text,
  label = "Copiar",
  className = "",
  compact = false,
}: {
  text: string;
  label?: string;
  className?: string;
  compact?: boolean;
}) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copyText(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        }
      }}
      className={`no-print inline-flex items-center gap-1.5 rounded-md border border-border bg-bg/60 text-text/70 hover:text-text hover:border-accent-blue/50 transition-colors font-mono ${
        compact ? "px-2 py-1 text-[11px]" : "px-3 py-1.5 text-xs"
      } ${className}`}
      aria-label={done ? "Copiado" : label}
    >
      {done ? (
        <Check className="w-3.5 h-3.5 text-accent-green" aria-hidden />
      ) : (
        <Copy className="w-3.5 h-3.5" aria-hidden />
      )}
      <span aria-live="polite">{done ? "Copiado" : label}</span>
    </button>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  action: ReactNode;
}) {
  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="bg-card border border-border rounded-2xl p-8 sm:p-10 max-w-md w-full text-center">
        <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-accent-blue/10 border border-accent-blue/30 flex items-center justify-center">
          <Icon className="w-5 h-5 text-accent-blue" aria-hidden />
        </div>
        <h1 className="font-display text-2xl mb-2">{title}</h1>
        <p className="text-sm text-text/60 mb-6">{text}</p>
        {action}
      </div>
    </main>
  );
}

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-accent-blue text-white font-medium hover:bg-blue-500 active:scale-[0.98] transition disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100";

export const btnGhost =
  "inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-border bg-card hover:border-accent-blue/50 hover:text-text transition-colors text-sm text-text/75";
