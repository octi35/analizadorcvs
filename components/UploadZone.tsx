"use client";

import { useCallback, useRef, useState } from "react";
import { FileText, Upload, X, RefreshCw } from "lucide-react";

export const ACCEPT =
  "application/pdf,.pdf,text/plain,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx";
const MAX_BYTES = 5 * 1024 * 1024;

export function validateCvFile(f: File): string | null {
  const name = f.name.toLowerCase();
  const isPdf = f.type === "application/pdf" || name.endsWith(".pdf");
  const isTxt = f.type === "text/plain" || name.endsWith(".txt");
  const isDocx =
    f.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    name.endsWith(".docx");
  if (name.endsWith(".doc") && !isDocx) return "Formato .doc (Word 97-2003) no soportado: guardalo como .docx o PDF";
  if (!isPdf && !isTxt && !isDocx) return "Solo se aceptan archivos PDF, DOCX o TXT";
  if (f.size === 0) return "El archivo está vacío";
  if (f.size > MAX_BYTES) return "El archivo supera el máximo de 5MB";
  return null;
}

export function formatSize(bytes: number): string {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function fileKind(name: string): string {
  const ext = name.split(".").pop()?.toUpperCase();
  return ext && ext.length <= 4 ? ext : "DOC";
}

interface UploadZoneProps {
  file: File | null;
  onFile: (file: File | null) => void;
}

export default function UploadZone({ file, onFile }: UploadZoneProps) {
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const f = files[0];
      const err = validateCvFile(f);
      setError(err);
      if (!err) onFile(f);
    },
    [onFile]
  );

  const open = () => inputRef.current?.click();

  return (
    <div className="w-full">
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {file ? (
        <div className="flex items-center gap-3 rounded-2xl border border-accent-blue/40 bg-accent-blue/[0.06] px-4 py-4">
          <div className="w-11 h-11 rounded-lg bg-accent-blue/15 border border-accent-blue/30 flex flex-col items-center justify-center flex-shrink-0">
            <FileText className="w-4 h-4 text-accent-blue" aria-hidden />
            <span className="font-mono text-[8px] text-accent-blue mt-0.5">{fileKind(file.name)}</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm text-text truncate font-medium">{file.name}</div>
            <div className="text-xs text-text/50 font-mono">{formatSize(file.size)} · listo para analizar</div>
          </div>
          <button
            type="button"
            onClick={open}
            className="p-2 rounded-md text-text/60 hover:text-text hover:bg-border/50 transition-colors"
            aria-label="Cambiar archivo"
            title="Cambiar archivo"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              onFile(null);
              setError(null);
            }}
            className="p-2 rounded-md text-text/60 hover:text-accent-red hover:bg-border/50 transition-colors"
            aria-label="Quitar archivo"
            title="Quitar archivo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          aria-label="Subir CV: arrastrá un archivo o presioná Enter para elegirlo"
          className={`dashed-box ${dragActive ? "active" : ""} rounded-2xl px-4 py-9 sm:py-12 cursor-pointer flex flex-col items-center justify-center text-center`}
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
            handleFiles(e.dataTransfer.files);
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
        >
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-accent-blue/10 border border-accent-blue/30 flex items-center justify-center mb-3">
            <Upload className="w-5 h-5 sm:w-6 sm:h-6 text-accent-blue" aria-hidden />
          </div>
          <div className="font-display text-lg sm:text-xl text-text mb-1">
            {dragActive ? "Soltalo acá" : "Arrastrá tu CV o hacé clic"}
          </div>
          <div className="text-xs sm:text-sm text-text/50">PDF, DOCX o TXT · máx. 5MB</div>
        </div>
      )}

      {error && (
        <div role="alert" className="mt-3 text-sm text-accent-red">
          {error}
        </div>
      )}
    </div>
  );
}
