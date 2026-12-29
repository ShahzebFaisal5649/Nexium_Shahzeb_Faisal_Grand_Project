import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { headingKind, isBullet, stripBullet } from "./resume";
import type { Template } from "./types";

const PAGE = { width: 595.28, height: 841.89 };

const ink = rgb(0.137, 0.102, 0.18);
const STYLES = {
  classic: { regular: StandardFonts.TimesRoman, bold: StandardFonts.TimesRomanBold, size: 11, name: 20, margin: 54, heading: ink },
  modern: { regular: StandardFonts.Helvetica, bold: StandardFonts.HelveticaBold, size: 10.5, name: 22, margin: 54, heading: rgb(0.78, 0.14, 0.37) },
  compact: { regular: StandardFonts.Helvetica, bold: StandardFonts.HelveticaBold, size: 9.5, name: 16, margin: 40, heading: ink },
};

/** The built-in PDF fonts only cover Latin characters, so map or drop everything else. */
export function toPdfSafe(text: string): string {
  return text
    .replace(/[\u2018\u2019\u201B]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u2192\u21D2]/g, "->")
    .replace(/\t/g, "  ")
    .replace(/[^\x20-\x7E\u00A0-\u00FF\u2022\u20AC\n]/g, (ch) =>
      ch.normalize("NFKD").replace(/[^\x20-\x7E]/g, ""),
    );
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (let word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= width) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    // A single word wider than the page (a long link) is split.
    while (font.widthOfTextAtSize(word, size) > width) {
      let cut = word.length - 1;
      while (cut > 1 && font.widthOfTextAtSize(word.slice(0, cut), size) > width) cut--;
      lines.push(word.slice(0, cut));
      word = word.slice(cut);
    }
    line = word;
  }
  if (line) lines.push(line);
  return lines;
}

/** Single column, real selectable text, standard headings: what applicant tracking systems read best. */
export async function buildResumePdf(content: string, title: string, template: Template | "letter" = "modern"): Promise<Uint8Array> {
  const style = STYLES[template === "letter" ? "modern" : template];
  const { margin, size: body } = style;
  const doc = await PDFDocument.create();
  doc.setTitle(toPdfSafe(title));
  const regular = await doc.embedFont(style.regular);
  const bold = await doc.embedFont(style.bold);
  const width = PAGE.width - margin * 2;
  let page = doc.addPage([PAGE.width, PAGE.height]);
  let y = PAGE.height - margin;

  const space = (needed: number) => {
    if (y - needed < margin) {
      page = doc.addPage([PAGE.width, PAGE.height]);
      y = PAGE.height - margin;
    }
  };
  const write = (text: string, font: PDFFont, size: number, indent = 0, marker = "", color = ink) => {
    wrap(text, font, size, width - indent).forEach((line, i) => {
      space(size * 1.4);
      y -= size * 1.4;
      if (marker && i === 0) page.drawText(marker, { x: margin + 2, y, size, font });
      page.drawText(line, { x: margin + indent, y, size, font, color });
    });
  };

  // A letter has no name line or section headings to style.
  let seenName = template === "letter";
  for (const raw of toPdfSafe(content).split("\n")) {
    const line = raw.trim();
    if (!line) {
      y -= template === "compact" ? 3 : 5;
    } else if (template !== "letter" && headingKind(line)) {
      space(44); // keep a heading with at least one line of its section
      y -= 8;
      write(line.replace(/:$/, "").toUpperCase(), bold, body + 0.5, 0, "", style.heading);
      y -= 4;
      page.drawLine({
        start: { x: margin, y },
        end: { x: PAGE.width - margin, y },
        thickness: 0.7,
        color: rgb(0.6, 0.62, 0.68),
      });
      y -= 2;
    } else if (!seenName) {
      write(line, bold, style.name);
      y -= 3;
    } else if (isBullet(line)) {
      write(stripBullet(line), regular, body, 14, "•");
    } else {
      write(line, regular, body);
    }
    if (line) seenName = true;
  }
  return doc.save();
}
