import { NextRequest, NextResponse } from "next/server";
import { analyzeCv, LlmError } from "@/lib/llm";
import {
  extractCvText,
  validatePastedText,
  ExtractError,
  MAX_BYTES,
  type ExtractedCv,
} from "@/lib/extract";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const pasted = (formData.get("text") as string | null) ?? "";
    const jobPosition = (formData.get("jobPosition") as string | null) ?? "";
    const jobDescription =
      (formData.get("jobDescription") as string | null) ?? "";

    let extracted: ExtractedCv;
    let fileName: string;

    try {
      if (file instanceof File) {
        if (file.size > MAX_BYTES) {
          return NextResponse.json(
            { error: "El archivo supera el tamaño máximo de 5MB" },
            { status: 400 }
          );
        }
        extracted = await extractCvText(file);
        fileName = file.name;
      } else if (pasted.trim()) {
        extracted = validatePastedText(pasted);
        fileName = "CV pegado como texto";
      } else {
        return NextResponse.json(
          { error: "Subí un archivo o pegá el texto de tu CV" },
          { status: 400 }
        );
      }
    } catch (err) {
      if (err instanceof ExtractError) {
        return NextResponse.json({ error: err.message }, { status: 400 });
      }
      throw err;
    }

    const analysis = await analyzeCv(
      extracted.text,
      jobPosition,
      jobDescription,
      extracted.pages
    );

    return NextResponse.json({ analysis, fileName });
  } catch (err) {
    if (err instanceof LlmError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[analyze]", err);
    return NextResponse.json(
      { error: "Ocurrió un error inesperado al analizar el CV. Reintentá." },
      { status: 500 }
    );
  }
}
