import { extractText } from 'unpdf';

export class PdfExtractionError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function isValidPdfBuffer(buffer: Buffer): boolean {
  if (!buffer || buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

export async function extractTextFromPdfBuffer(buffer: Buffer): Promise<string> {
  if (!isValidPdfBuffer(buffer)) {
    throw new PdfExtractionError(
      'Uploaded file is not a valid PDF document. Please upload a .pdf file.',
      400
    );
  }

  try {
    const result = await extractText(new Uint8Array(buffer), { mergePages: true });
    const rawText = Array.isArray(result.text)
      ? result.text.join('\n')
      : String(result.text ?? '');
    const normalized = rawText.replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').trim();
    return normalized;
  } catch (err) {
    throw new PdfExtractionError(
      `Failed to parse PDF document: ${err instanceof Error ? err.message : 'Corrupted PDF stream'}`,
      422
    );
  }
}
