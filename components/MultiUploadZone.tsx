"use client";

import { useCallback, useRef, useState } from "react";
import { FileText, Upload, X, Layers } from "lucide-react";
import { ACCEPT, validateCvFile, formatSize } from "./UploadZone";

interface MultiUploadZoneProps {
  files: File[];
  onChange: (files: File[]) => void;
  maxFiles?: number;
}

export default function MultiUploadZone({ files, onChange, maxFiles = 15 }: MultiUploadZoneProps) {
  const [dragActive, setDragActive] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = useCallback(
    (list: FileList | null) => {
      if (!list || list.length === 0) return;
      const errs: string[] = [];
      const key = (f: File) => `${f.name}__${f.size}`;
      const existing = new Set(files.map(key));
      const merged = [...files];
      Array.from(list).forEach((f) => {
        const err = validateCvFile(f);
        if (err) errs.push(`${f.name}: ${err}`);
        else if (!existing.has(key(f))) {
          existing.add(key(f));
          merged.push(f);
        }
      });
      if (merged.length > maxFiles) {
        errs.push(`Máximo ${maxFiles} CVs por comparación: se ignoraron ${merged.length - maxFiles}.`);
        merged.length = maxFiles;
      }
      setErrors(errs);
      onChange(merged);
    },
    [files, maxFiles, onChange]
  );

  const open = () => inputRef.current?.click();

  return (
    <div className="w-full">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <div
        role="button"
        tabIndex={0}
        aria-label="Subir CVs: arrastrá varios archivos o presioná Enter para elegirlos"
        className={`dashed-box ${dragActive ? "active" : ""} rounded-2xl px-4 ${
          files.length ? "py-5" : "py-9 sm:py-11"
        } cursor-pointer flex flex-col items-center justify-center text-center`}
        onClick={open}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            open();
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          addFiles(e.dataTransfer.files);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
      >
        {files.length === 0 ? (
          <>
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-accent-blue/10 border border-accent-blue/30 flex items-center justify-center mb-3">
              <Layers className="w-5 h-5 sm:w-6 sm:h-6 text-accent-blue" aria-hidden />
            </div>
            <div className="font-display text-lg sm:text-xl text-text mb-1">
              {dragActive ? "Soltalos acá" : "Arrastrá los CVs de tus candidatos"}
            </div>
            <div className="text-xs sm:text-sm text-text/50">
              Hasta {maxFiles} archivos · PDF, DOCX o TXT · 1 CV = análisis, 2+ = ranking
            </div>
          </>
        ) : (
          <div className="flex items-center gap-2 text-sm text-text/70">
            <Upload className="w-4 h-4 text-accent-blue" aria-hidden />
            {dragActive ? "Soltalos acá" : "Agregar más CVs"}
            <span className="text-text/40 font-mono text-xs">
              ({files.length}/{maxFiles})
            </span>
          </div>
        )}
      </div>

      {errors.length > 0 && (
        <ul role="alert" className="mt-3 space-y-1 text-sm text-accent-red">
          {errors.slice(0, 3).map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}

      {files.length > 0 && (
        <div className="mt-3">
          <div className="flex items-center justify-between px-1 mb-2">
            <span className="text-xs text-text/55">
              {files.length} CV{files.length !== 1 ? "s" : ""} {files.length > 1 ? "para rankear" : "para analizar"}
            </span>
            <button
              type="button"
              onClick={() => {
                onChange([]);
                setErrors([]);
              }}
              className="text-xs text-text/45 hover:text-accent-red transition-colors"
            >
              Quitar todos
            </button>
          </div>
          <ul className="space-y-1.5 max-h-60 overflow-y-auto scrollbar-thin pr-1">
            {files.map((f, i) => (
              <li key={`${f.name}-${f.size}`} className="flex items-center gap-3 px-3 py-2 rounded-lg bg-bg border border-border">
                <FileText className="w-4 h-4 text-accent-blue flex-shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 text-[13px] truncate">{f.name}</span>
                <span className="text-[10px] font-mono text-text/40 flex-shrink-0">{formatSize(f.size)}</span>
                <button
                  type="button"
                  onClick={() => onChange(files.filter((_, idx) => idx !== i))}
                  className="p-1 rounded text-text/50 hover:text-accent-red hover:bg-border/50 transition-colors flex-shrink-0"
                  aria-label={`Quitar ${f.name}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
