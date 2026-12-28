// Server only: pulls plain text out of an uploaded resume.
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import { LIMITS } from "./types";

export class ExtractError extends Error {}

export async function extractResumeText(name: string, bytes: Uint8Array): Promise<string> {
  const ext = name.toLowerCase().split(".").pop();
  const startsWith = (sig: string) => Buffer.from(bytes.subarray(0, sig.length)).toString("latin1") === sig;
  let text: string;
  try {
    if (ext === "pdf") {
      if (!startsWith("%PDF")) throw new ExtractError("That file is not a valid PDF.");
      const pdf = await getDocumentProxy(new Uint8Array(bytes));
      if (pdf.numPages > 10) throw new ExtractError("The PDF has more than 10 pages.");
      const result = await extractText(pdf, { mergePages: false });
      text = result.text.join("\n");
    } else if (ext === "docx") {
      if (!startsWith("PK")) throw new ExtractError("That file is not a valid DOCX document.");
      text = (await mammoth.extractRawText({ buffer: Buffer.from(bytes) })).value.replace(/\n\n/g, "\n");
    } else if (ext === "txt" || ext === "md") {
      text = new TextDecoder().decode(bytes);
    } else {
      throw new ExtractError("Upload a PDF, DOCX, TXT or MD file.");
    }
  } catch (error) {
    if (error instanceof ExtractError) throw error;
    throw new ExtractError("The file could not be read. It may be damaged or password protected.");
  }
  text = text.replace(/\r\n?/g, "\n").replace(/\u0000/g, "").trim();
  if (!text) throw new ExtractError("No text found. Scanned images are not supported.");
  return text.slice(0, LIMITS.resume);
}
