/**
 * Render PDF pages to PNG buffers using pdfjs-dist (legacy build, which does
 * not need a real DOM) plus `@napi-rs/canvas` for the 2D context.
 *
 * Renders at 2x scale by default for legible OCR.
 *
 * pdfjs-dist hits a few features that don't exist in Bun (DOMMatrix, Path2D,
 * ImageData) — `@napi-rs/canvas` exports compatible shims that we install
 * onto the `globalThis` before importing pdfjs's renderer.
 */

import { Canvas, createCanvas, DOMMatrix, ImageData, Path2D } from "@napi-rs/canvas";
import { readFile, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { createChildLogger } from "../../config/logger";

const log = createChildLogger("pdf-to-image");
const readFileAsync = promisify(readFile);

// Locate the bundled pdfjs-dist standard fonts so text renders correctly.
// Without these, pdfjs draws empty glyphs for Helvetica/Times and the model
// sees blank pages. We also can't rely on pdfjs's `standardFontDataUrl` +
// fetch() approach in Bun on Windows — it reads the response as a string
// instead of a Buffer for file:// URLs. Supply a custom factory that reads
// from disk directly.
const requireFromHere = createRequire(import.meta.url);
const pdfjsPkgPath = requireFromHere.resolve("pdfjs-dist/package.json");
const STANDARD_FONT_DIR = join(dirname(pdfjsPkgPath), "standard_fonts");
const CMAPS_DIR = join(dirname(pdfjsPkgPath), "cmaps");

class NodeStandardFontDataFactory {
  async fetch({ filename }: { filename: string }) {
    return new Uint8Array(await readFileAsync(join(STANDARD_FONT_DIR, filename)));
  }
}

class NodeCMapReaderFactory {
  fetch({ name }: { name: string }) {
    return Promise.resolve({
      cMapData: new Uint8Array(readFileSync(join(CMAPS_DIR, `${name}.bcmap`))),
      isCompressed: true,
    });
  }
}

// Patch globals pdfjs-dist expects from a browser environment.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const g = globalThis as any;
if (!g.DOMMatrix) g.DOMMatrix = DOMMatrix;
if (!g.ImageData) g.ImageData = ImageData;
if (!g.Path2D) g.Path2D = Path2D;

// pdfjs-dist v4's legacy build is the one that works in non-browser environments.
// We import it lazily so the global patches above run first.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _pdfjs: any = null;
async function getPdfjs() {
  if (_pdfjs) return _pdfjs;
  _pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  return _pdfjs;
}

const SCALE = 2.0;
const MAX_PAGES = 10; // Safety cap. Extraction over more than 10 pages is rare and very expensive.

export async function renderPdfToPngs(pdfBuffer: Buffer): Promise<Buffer[]> {
  const pdfjs = await getPdfjs();
  // pdfjs needs a Uint8Array, not a Node Buffer (the .buffer property includes
  // the entire backing memory). Slice to exactly the right length.
  const data = new Uint8Array(pdfBuffer.buffer, pdfBuffer.byteOffset, pdfBuffer.byteLength);

  const loadingTask = pdfjs.getDocument({
    data,
    StandardFontDataFactory: NodeStandardFontDataFactory,
    CMapReaderFactory: NodeCMapReaderFactory,
    useSystemFonts: false,
  });
  const doc = await loadingTask.promise;

  const pageCount = Math.min(doc.numPages, MAX_PAGES);
  const pngs: Buffer[] = [];

  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    const page = await doc.getPage(pageNum);
    const viewport = page.getViewport({ scale: SCALE });

    const canvas: Canvas = createCanvas(viewport.width, viewport.height);
    const context = canvas.getContext("2d");

    await page.render({
      // @napi-rs/canvas's 2D context is API-compatible with pdfjs's needs but
      // not declaration-compatible with the browser type pdfjs imports.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      canvasContext: context as any,
      viewport,
    }).promise;

    pngs.push(await canvas.encode("png"));
    page.cleanup();
  }

  await doc.cleanup();
  log.info({ pages: pngs.length }, "Rendered PDF to PNG buffers");
  return pngs;
}
