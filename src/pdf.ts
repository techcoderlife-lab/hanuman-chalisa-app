// Builds a downloadable PDF of the full Chalisa path, entirely on the
// device. Each page is drawn on a canvas first (so Devanagari and
// Gurmukhi shaping uses the same fonts as the page itself), then the
// page images are wrapped into a minimal, valid PDF — no library and
// no network needed, so it also works offline.

export interface PdfMeaning {
  lang: "hi" | "en" | "pa";
  label: string;
  text: string;
}

export interface PdfVerse {
  title: string; // e.g. "Chaupai 1"
  badge: string; // e.g. "1", "D1"
  section: string; // e.g. "॥ चौपाई ॥"
  hindi: [string, string] | null;
  roman: [string, string] | null;
  meanings: PdfMeaning[];
}

export interface PdfOptions {
  verses: PdfVerse[];
  imageSrc?: string;
  subtitle: string;
}

// A4 at ~150 dpi.
const PAGE_W = 1240;
const PAGE_H = 1754;
const MARGIN = 96;
const CONTENT_W = PAGE_W - MARGIN * 2;
const TEXT_X = MARGIN + 88; // verse text starts after the number badge
const TEXT_W = PAGE_W - MARGIN - TEXT_X;
const FOOTER_Y = PAGE_H - 74;
const BODY_BOTTOM = FOOTER_Y - 46;

const COLORS = {
  bg: "#fffaf0",
  text: "#3a1c07",
  dim: "#75552f",
  maroon: "#7a1f1f",
  accent: "#b45309",
  gold: "#c9a45c",
  line: "#ecd9b8",
};

const FONT_HINDI = '"Tiro Devanagari Hindi", "Noto Serif Devanagari", serif';
const FONT_PUNJABI = '"Noto Serif Gurmukhi", "Noto Sans Gurmukhi", serif';
const FONT_SERIF = 'Georgia, "Times New Roman", serif';

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : [""];
}

interface TextBlock {
  lines: string[];
  font: string;
  color: string;
  lineHeight: number;
  spaceBefore: number;
}

// Lay a verse out as stacked text blocks so its height can be measured
// before deciding whether it still fits on the current page.
function layoutVerse(
  ctx: CanvasRenderingContext2D,
  verse: PdfVerse,
): { blocks: TextBlock[]; height: number } {
  const blocks: TextBlock[] = [];
  const add = (
    text: string,
    font: string,
    color: string,
    lineHeight: number,
    spaceBefore: number,
  ) => {
    ctx.font = font;
    blocks.push({
      lines: wrapText(ctx, text, TEXT_W),
      font,
      color,
      lineHeight,
      spaceBefore,
    });
  };

  add(
    verse.title.toUpperCase(),
    `600 25px ${FONT_SERIF}`,
    COLORS.accent,
    34,
    0,
  );
  if (verse.hindi) {
    add(verse.hindi[0], `46px ${FONT_HINDI}`, COLORS.text, 64, 8);
    add(verse.hindi[1], `46px ${FONT_HINDI}`, COLORS.text, 64, 0);
  }
  if (verse.roman) {
    add(
      verse.roman[0],
      `italic 33px ${FONT_SERIF}`,
      COLORS.dim,
      45,
      verse.hindi ? 10 : 8,
    );
    add(verse.roman[1], `italic 33px ${FONT_SERIF}`, COLORS.dim, 45, 0);
  }
  for (const meaning of verse.meanings) {
    const font =
      meaning.lang === "hi"
        ? `35px ${FONT_HINDI}`
        : meaning.lang === "pa"
          ? `35px ${FONT_PUNJABI}`
          : `33px ${FONT_SERIF}`;
    add(
      `${meaning.label} ${meaning.text}`,
      font,
      COLORS.text,
      48,
      12,
    );
  }

  const height = blocks.reduce(
    (sum, block) =>
      sum + block.spaceBefore + block.lines.length * block.lineHeight,
    0,
  );
  return { blocks, height };
}

function drawVerse(
  ctx: CanvasRenderingContext2D,
  verse: PdfVerse,
  blocks: TextBlock[],
  top: number,
): number {
  // Number badge, like the circles in the app.
  ctx.beginPath();
  ctx.arc(MARGIN + 34, top + 34, 34, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.maroon;
  ctx.fill();
  ctx.fillStyle = "#fff7ea";
  ctx.font = `600 ${verse.badge.length > 1 ? 27 : 31}px ${FONT_SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(verse.badge, MARGIN + 34, top + 36);

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  let y = top;
  for (const block of blocks) {
    y += block.spaceBefore;
    ctx.font = block.font;
    ctx.fillStyle = block.color;
    for (const line of block.lines) {
      y += block.lineHeight;
      // Sit the glyphs on a baseline a little above the line box bottom.
      ctx.fillText(line, TEXT_X, y - Math.round(block.lineHeight * 0.22));
    }
  }
  return y;
}

function drawSectionHeading(
  ctx: CanvasRenderingContext2D,
  section: string,
  top: number,
): number {
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `44px ${FONT_HINDI}`;
  ctx.fillStyle = COLORS.maroon;
  ctx.fillText(section, PAGE_W / 2, top + 48);
  return top + 84;
}

function newPageCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available on this device.");
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  // Slim gold frame.
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 42, PAGE_W - 84, PAGE_H - 84);
  ctx.lineWidth = 1;
  ctx.strokeRect(54, 54, PAGE_W - 108, PAGE_H - 108);
  return [canvas, ctx];
}

function drawRunningHeader(ctx: CanvasRenderingContext2D): number {
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `38px ${FONT_HINDI}`;
  ctx.fillStyle = COLORS.maroon;
  ctx.fillText("॥ श्री हनुमान चालीसा ॥", PAGE_W / 2, MARGIN + 30);
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN, MARGIN + 58);
  ctx.lineTo(PAGE_W - MARGIN, MARGIN + 58);
  ctx.stroke();
  return MARGIN + 96;
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  page: number,
  totalPages: number,
) {
  ctx.textBaseline = "alphabetic";
  ctx.font = `30px ${FONT_HINDI}`;
  ctx.fillStyle = COLORS.dim;
  ctx.textAlign = "left";
  ctx.fillText("जय श्री राम · जय हनुमान", MARGIN, FOOTER_Y);
  ctx.font = `28px ${FONT_SERIF}`;
  ctx.textAlign = "right";
  ctx.fillText(`Page ${page} of ${totalPages}`, PAGE_W - MARGIN, FOOTER_Y);
}

async function loadImage(src: string): Promise<HTMLImageElement | null> {
  try {
    const img = new Image();
    img.src = src;
    await img.decode();
    return img;
  } catch {
    return null;
  }
}

function drawCoverHeader(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement | null,
  subtitle: string,
): number {
  let y = MARGIN - 8;
  if (image) {
    const size = 330;
    const x = (PAGE_W - size) / 2;
    // Centre-crop the painting into a square, favouring the top.
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const sx = (image.naturalWidth - side) / 2;
    const sy = Math.max(0, (image.naturalHeight - side) * 0.18);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 28);
    ctx.clip();
    ctx.drawImage(image, sx, sy, side, side, x, y, size, size);
    ctx.restore();
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 28);
    ctx.stroke();
    y += size + 56;
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.font = `68px ${FONT_HINDI}`;
  ctx.fillStyle = COLORS.maroon;
  ctx.fillText("॥ श्री हनुमान चालीसा ॥", PAGE_W / 2, y);
  y += 52;
  ctx.font = `32px ${FONT_SERIF}`;
  ctx.fillStyle = COLORS.dim;
  for (const line of wrapText(ctx, subtitle, CONTENT_W - 80)) {
    ctx.fillText(line, PAGE_W / 2, y);
    y += 44;
  }
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAGE_W / 2 - 170, y + 6);
  ctx.lineTo(PAGE_W / 2 + 170, y + 6);
  ctx.stroke();
  return y + 52;
}

async function renderPages(options: PdfOptions): Promise<HTMLCanvasElement[]> {
  // Make sure the Devanagari / Gurmukhi webfonts are ready so the PDF
  // shapes exactly like the screen does.
  try {
    await Promise.all([
      document.fonts.load(`46px ${FONT_HINDI}`, "श्री हनुमान चालीसा"),
      document.fonts.load(`35px ${FONT_PUNJABI}`, "ਅਰਥ"),
      document.fonts.ready,
    ]);
  } catch {
    // Fall back to system fonts; shaping still works.
  }
  const image = options.imageSrc ? await loadImage(options.imageSrc) : null;

  const pages: HTMLCanvasElement[] = [];
  let [canvas, ctx] = newPageCanvas();
  pages.push(canvas);
  let y = drawCoverHeader(ctx, image, options.subtitle);
  let previousSection = "";

  const startNewPage = () => {
    [canvas, ctx] = newPageCanvas();
    pages.push(canvas);
    y = drawRunningHeader(ctx);
  };

  for (const verse of options.verses) {
    const { blocks, height } = layoutVerse(ctx, verse);
    const headingHeight = verse.section !== previousSection ? 84 : 0;
    if (y + headingHeight + height > BODY_BOTTOM && y > MARGIN + 120) {
      startNewPage();
      // The section heading still belongs at the top of the new page.
      if (verse.section !== previousSection) {
        y = drawSectionHeading(ctx, verse.section, y);
      }
    } else if (verse.section !== previousSection) {
      y = drawSectionHeading(ctx, verse.section, y);
    }
    previousSection = verse.section;
    y = drawVerse(ctx, verse, blocks, y);
    y += 30;
    // Light rule between verses.
    if (y < BODY_BOTTOM) {
      ctx.strokeStyle = COLORS.line;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(TEXT_X, y);
      ctx.lineTo(PAGE_W - MARGIN, y);
      ctx.stroke();
      y += 34;
    }
  }

  // Closing line, on the last page if it fits.
  if (y + 110 > BODY_BOTTOM) startNewPage();
  ctx.textAlign = "center";
  ctx.font = `46px ${FONT_HINDI}`;
  ctx.fillStyle = COLORS.accent;
  ctx.fillText("जय श्री राम 🙏 जय हनुमान", PAGE_W / 2, y + 70);

  pages.forEach((pageCanvas, index) => {
    const pageCtx = pageCanvas.getContext("2d");
    if (pageCtx) drawFooter(pageCtx, index + 1, pages.length);
  });
  return pages;
}

function canvasToJpegBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Could not create the PDF page image."));
          return;
        }
        blob
          .arrayBuffer()
          .then((buffer) => resolve(new Uint8Array(buffer)))
          .catch(reject);
      },
      "image/jpeg",
      0.85,
    );
  });
}

export interface PdfPageImage {
  bytes: Uint8Array;
  width: number;
  height: number;
}

// Wrap JPEG page images into a minimal PDF 1.4 file (A4 pages).
export function buildPdfFromJpegs(pages: PdfPageImage[]): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (data: Uint8Array) => {
    chunks.push(data);
    length += data.length;
  };
  const pushText = (text: string) => push(encoder.encode(text));

  // Object layout: 1 = catalog, 2 = pages, then per page:
  // page object, content stream, image XObject.
  const pageObject = (i: number) => 3 + i * 3;
  const totalObjects = 2 + pages.length * 3;

  pushText("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
  const beginObject = (id: number) => {
    offsets[id] = length;
    pushText(`${id} 0 obj\n`);
  };

  beginObject(1);
  pushText("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");

  beginObject(2);
  const kids = pages.map((_, i) => `${pageObject(i)} 0 R`).join(" ");
  pushText(
    `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>\nendobj\n`,
  );

  pages.forEach((page, i) => {
    const pageId = pageObject(i);
    const contentId = pageId + 1;
    const imageId = pageId + 2;
    // A4 in points.
    const widthPt = 595.28;
    const heightPt = 841.89;

    beginObject(pageId);
    pushText(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${widthPt} ${heightPt}] ` +
        `/Resources << /XObject << /Im${i} ${imageId} 0 R >> >> ` +
        `/Contents ${contentId} 0 R >>\nendobj\n`,
    );

    const content = `q\n${widthPt} 0 0 ${heightPt} 0 0 cm\n/Im${i} Do\nQ\n`;
    beginObject(contentId);
    pushText(`<< /Length ${content.length} >>\nstream\n`);
    pushText(content);
    pushText("endstream\nendobj\n");

    beginObject(imageId);
    pushText(
      `<< /Type /XObject /Subtype /Image /Width ${page.width} ` +
        `/Height ${page.height} /ColorSpace /DeviceRGB ` +
        `/BitsPerComponent 8 /Filter /DCTDecode ` +
        `/Length ${page.bytes.length} >>\nstream\n`,
    );
    push(page.bytes);
    pushText("\nendstream\nendobj\n");
  });

  const xrefOffset = length;
  pushText(`xref\n0 ${totalObjects + 1}\n`);
  pushText("0000000000 65535 f \n");
  for (let id = 1; id <= totalObjects; id += 1) {
    pushText(`${String(offsets[id] ?? 0).padStart(10, "0")} 00000 n \n`);
  }
  pushText(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\n` +
      `startxref\n${xrefOffset}\n%%EOF\n`,
  );

  const pdf = new Uint8Array(length);
  let position = 0;
  for (const chunk of chunks) {
    pdf.set(chunk, position);
    position += chunk.length;
  }
  return pdf;
}

export async function generateChalisaPdf(
  options: PdfOptions,
): Promise<Blob> {
  const canvases = await renderPages(options);
  const pages: PdfPageImage[] = [];
  for (const canvas of canvases) {
    pages.push({
      bytes: await canvasToJpegBytes(canvas),
      width: canvas.width,
      height: canvas.height,
    });
  }
  const pdfBytes = buildPdfFromJpegs(pages);
  return new Blob([pdfBytes.buffer as ArrayBuffer], {
    type: "application/pdf",
  });
}
