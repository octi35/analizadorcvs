export const MAX_BYTES = 5 * 1024 * 1024;
export const MAX_TEXT_CHARS = 30000;

export class ExtractError extends Error {}

export interface ExtractedCv {
  text: string;
  pages: number | null;
}

function isPdf(file: File): boolean {
  return (
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
  );
}

function isTxt(file: File): boolean {
  const name = file.name.toLowerCase();
  return file.type === "text/plain" || name.endsWith(".txt") || name.endsWith(".md");
}

function isDocx(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    file.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    name.endsWith(".docx")
  );
}

function isLegacyDoc(file: File): boolean {
  return file.name.toLowerCase().endsWith(".doc") && !isDocx(file);
}

/** Normaliza espacios y saltos para que el LLM y las heurísticas trabajen sobre texto limpio. */
export function normalizeText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/ /g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Valida texto pegado directamente por el usuario. */
export function validatePastedText(raw: string): ExtractedCv {
  const text = normalizeText(raw).slice(0, MAX_TEXT_CHARS);
  if (text.length < 120) {
    throw new ExtractError(
      "El texto pegado es muy corto. Pegá el CV completo (experiencia, educación, skills)."
    );
  }
  return { text, pages: null };
}

/**
 * Lee un File de CV (PDF / DOCX / TXT) y devuelve su texto plano.
 * Lanza ExtractError con un mensaje listo para mostrar al usuario.
 */
export async function extractCvText(file: File): Promise<ExtractedCv> {
  if (file.size === 0) {
    throw new ExtractError(`"${file.name}" está vacío`);
  }
  if (file.size > MAX_BYTES) {
    throw new ExtractError(`"${file.name}" supera el tamaño máximo de 5MB`);
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  let cvText = "";
  let pages: number | null = null;

  if (isPdf(file)) {
    try {
      const pdfParse = (await import("pdf-parse")).default;
      const parsed = await pdfParse(buffer);
      cvText = parsed.text || "";
      pages = typeof parsed.numpages === "number" ? parsed.numpages : null;
    } catch {
      throw new ExtractError(
        `No se pudo leer el PDF "${file.name}". Probá exportarlo de nuevo o pegá el texto.`
      );
    }
  } else if (isDocx(file)) {
    try {
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer });
      cvText = result.value || "";
    } catch {
      throw new ExtractError(`No se pudo leer el .docx "${file.name}"`);
    }
  } else if (isLegacyDoc(file)) {
    throw new ExtractError(
      `Formato .doc (Word 97-2003) no soportado en "${file.name}". Guardalo como .docx, PDF o TXT.`
    );
  } else if (isTxt(file)) {
    cvText = buffer.toString("utf-8");
  } else {
    throw new ExtractError(
      `Formato no soportado en "${file.name}". Subí PDF, DOCX o TXT.`
    );
  }

  cvText = normalizeText(cvText).slice(0, MAX_TEXT_CHARS);

  if (!cvText || cvText.length < 40) {
    throw new ExtractError(
      `"${file.name}" parece vacío o ilegible. Si es un PDF escaneado (imagen), pegá el texto del CV en su lugar.`
    );
  }

  return { text: cvText, pages };
}
