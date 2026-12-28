"use client";
import type { Template } from "./types";

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const fileName = (title: string, ext: string) =>
  `${title.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "resume"}.${ext}`;

export async function downloadPdf(content: string, title: string, template?: Template | "letter") {
  // Loaded on demand so the PDF library is not part of the first page load.
  const { buildResumePdf } = await import("./pdf");
  const bytes = await buildResumePdf(content, title, template);
  save(new Blob([bytes as BlobPart], { type: "application/pdf" }), fileName(title, "pdf"));
}

export const downloadText = (content: string, name: string, type = "text/plain") =>
  save(new Blob([content], { type }), name);
