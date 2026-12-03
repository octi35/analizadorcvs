"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FileSearch } from "lucide-react";
import AnalysisResult from "@/components/AnalysisResult";
import { EmptyState, btnPrimary } from "@/components/ui";
import { getAnalysis } from "@/lib/storage";
import type { StoredAnalysis } from "@/lib/types";

function Loading() {
  return (
    <main className="min-h-screen flex items-center justify-center">
      <div className="font-mono text-sm text-text/40">Cargando análisis...</div>
    </main>
  );
}

function ResultsInner() {
  const params = useSearchParams();
  const id = params.get("id");
  const [data, setData] = useState<StoredAnalysis | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setData(getAnalysis(id));
    setReady(true);
  }, [id]);

  useEffect(() => {
    if (data) {
      const name = data.analysis.candidato.nombre || data.fileName;
      document.title = `${name} — CVision`;
    }
  }, [data]);

  if (!ready) return <Loading />;

  if (!data) {
    return (
      <EmptyState
        icon={FileSearch}
        title="No encontramos ese análisis"
        text="Puede que se haya borrado del historial de este navegador. Subí el CV de nuevo para analizarlo."
        action={
          <Link href="/" className={btnPrimary}>
            Analizar un CV
          </Link>
        }
      />
    );
  }

  return (
    <main className="min-h-screen">
      <AnalysisResult
        analysis={data.analysis}
        fileName={data.fileName}
        mode={data.mode}
        id={data.id}
      />
    </main>
  );
}

export default function ResultsPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ResultsInner />
    </Suspense>
  );
}
