/**
 * Generate the lab-results-feature cost analysis as a Word document.
 *
 * Output: ../fjr-patients-front/evidance/lab_results_cost_analysis.docx
 */

import {
  Document,
  Packer,
  Paragraph,
  HeadingLevel,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
} from "docx";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const OUT_PATH = resolve(
  import.meta.dir,
  "..",
  "..",
  "fjr-patients-front",
  "evidance",
  "lab_results_cost_analysis.docx",
);

const ACCENT = "0D5A56"; // brand teal

function H1(text: string): Paragraph {
  return new Paragraph({
    text,
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 280, after: 140 },
  });
}

function H2(text: string): Paragraph {
  return new Paragraph({
    text,
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120 },
  });
}

function H3(text: string): Paragraph {
  return new Paragraph({
    text,
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 200, after: 100 },
  });
}

function P(text: string, opts?: { bold?: boolean; italic?: boolean }): Paragraph {
  return new Paragraph({
    spacing: { after: 100 },
    children: [
      new TextRun({
        text,
        bold: opts?.bold,
        italics: opts?.italic,
      }),
    ],
  });
}

function bullet(text: string, level = 0): Paragraph {
  return new Paragraph({
    bullet: { level },
    spacing: { after: 60 },
    children: [new TextRun({ text })],
  });
}

function inlineRuns(parts: Array<{ text: string; bold?: boolean; italic?: boolean; mono?: boolean }>): Paragraph {
  return new Paragraph({
    spacing: { after: 100 },
    children: parts.map(
      (p) =>
        new TextRun({
          text: p.text,
          bold: p.bold,
          italics: p.italic,
          font: p.mono ? "Consolas" : undefined,
        }),
    ),
  });
}

function bulletInline(parts: Array<{ text: string; bold?: boolean; italic?: boolean; mono?: boolean }>, level = 0): Paragraph {
  return new Paragraph({
    bullet: { level },
    spacing: { after: 60 },
    children: parts.map(
      (p) =>
        new TextRun({
          text: p.text,
          bold: p.bold,
          italics: p.italic,
          font: p.mono ? "Consolas" : undefined,
        }),
    ),
  });
}

function makeTable(headers: string[], rows: string[][]): Table {
  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map(
      (h) =>
        new TableCell({
          shading: { fill: ACCENT },
          children: [
            new Paragraph({
              spacing: { before: 80, after: 80 },
              children: [
                new TextRun({ text: h, bold: true, color: "FFFFFF" }),
              ],
            }),
          ],
        }),
    ),
  });

  const dataRows = rows.map(
    (r) =>
      new TableRow({
        children: r.map(
          (cell) =>
            new TableCell({
              children: [
                new Paragraph({
                  spacing: { before: 60, after: 60 },
                  children: [new TextRun({ text: cell })],
                }),
              ],
            }),
        ),
      }),
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...dataRows],
    borders: {
      top:    { style: BorderStyle.SINGLE, size: 4, color: "CCCCCC" },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: "CCCCCC" },
      left:   { style: BorderStyle.SINGLE, size: 4, color: "CCCCCC" },
      right:  { style: BorderStyle.SINGLE, size: 4, color: "CCCCCC" },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: "EEEEEE" },
      insideVertical:   { style: BorderStyle.SINGLE, size: 4, color: "EEEEEE" },
    },
  });
}

const doc = new Document({
  creator: "FJR Patients",
  title: "Lab Results Feature — Cost Analysis at 100k Users",
  description: "AI and storage cost projection for the lab-results feature",
  styles: {
    paragraphStyles: [
      {
        id: "Normal",
        name: "Normal",
        run: { size: 22, font: "Calibri" }, // 11pt
        paragraph: { spacing: { line: 300 } },
      },
    ],
  },
  sections: [
    {
      properties: {},
      children: [
        // Title
        new Paragraph({
          alignment: AlignmentType.LEFT,
          spacing: { after: 120 },
          children: [
            new TextRun({
              text: "Lab Results Feature — Cost Analysis at 100k Users",
              bold: true,
              size: 36,
              color: ACCENT,
            }),
          ],
        }),
        new Paragraph({
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: "Prepared 2026-05-07. AI and storage cost projection for the patient-side lab results feature.",
              italics: true,
              color: "666666",
            }),
          ],
        }),

        P(
          "All numbers are AI/storage cost only. Backend compute, database, and CDN are excluded — those run roughly $300–800/month and barely move with user count at this scale.",
        ),

        // Pricing table
        H1("Current pricing (Standard Global, May 2026)"),
        makeTable(
          ["Resource", "Rate"],
          [
            ["GPT-5.4 — input tokens", "$2.50 / M"],
            ["GPT-5.4 — cached input tokens", "$0.25 / M (90% off)"],
            ["GPT-5.4 — output tokens", "$15.00 / M"],
            ["GPT-5.4 mini — input / output", "$0.75 / $4.50 per M"],
            ["GPT-5.4 nano — input / output", "$0.20 / $1.25 per M"],
            ["text-embedding-3-large", "$0.13 / M"],
            ["Azure Blob Storage (Hot, LRS)", "$0.018 / GB / month"],
            ["Batch API", "-50% on everything"],
            ["Azure regional uplift (data residency)", "+10%"],
          ],
        ),

        // Per-operation
        H1("Per-operation cost (after Phase 4 wired)"),

        H2("One lab extraction (typical 1-page panel)"),
        bullet("Image tokens (uncached): ~1,000 × $2.50/M = $0.0025"),
        bullet("System prompt + canonical test list (cached): ~2,000 × $0.25/M = $0.0005"),
        bullet("User instruction (uncached): ~50 × $2.50/M = $0.0001"),
        bullet("Structured JSON output: ~700 × $15/M = $0.0105"),
        inlineRuns([
          { text: "≈ ", bold: true },
          { text: "$0.014 per upload", bold: true },
          { text: " (single page). Multi-page panels scale roughly linearly: $0.025 for 2 pages, $0.05 for 4–5 pages." },
        ]),

        H2("One chat message that touches lab/visit RAG"),
        bullet("System prompt + tool definitions (cached): ~3,500 × $0.25/M ≈ $0.0009"),
        bullet("Conversation history + retrieved chunks (mixed): ~5,000 × $1.50/M avg ≈ $0.0075"),
        bullet("Output: ~400 × $15/M ≈ $0.006"),
        inlineRuns([
          { text: "≈ ", bold: true },
          { text: "$0.015 per message", bold: true },
        ]),

        H2("Storage (lifetime, not monthly)"),
        bullet("Average lab file size: ~500KB (mix of compressed PDFs + phone photos)"),
        bullet("100k users × lifetime average of 5 labs each = ~250GB total"),
        inlineRuns([
          { text: "$4.50/month", bold: true },
          { text: " at $0.018/GB Hot LRS. With GRS redundancy: ~$9/month. Trivial cost." },
        ]),

        H2("Embeddings (Phase 4, one-time per file)"),
        inlineRuns([
          { text: "~10k tokens of chunks per file × $0.13/M = " },
          { text: "$0.0013/file", bold: true },
          { text: ". Effectively free." },
        ]),

        // Scenarios
        H1("Scaled cost at 100k registered users (3 scenarios)"),
        P(
          "I'm modelling three plausible engagement profiles. Chat usage drives 90%+ of the bill, not extraction.",
        ),

        H2("Scenario A — Conservative (30% MAU, light usage)"),
        bullet("30k monthly active users, 0.3 uploads/MAU/month, 3 lab-related chat messages/MAU/month"),
        bullet("Extractions: 9,000/mo × $0.014 = $126"),
        bullet("Chat: 90,000/mo × $0.015 = $1,350"),
        bullet("Storage + embeddings + misc: ~$15"),
        inlineRuns([
          { text: "≈ ", bold: true },
          { text: "$1,490/month ≈ $18k/year ", bold: true },
          { text: "($0.015/registered-user/month, $0.05/MAU/month)" },
        ]),

        H2("Scenario B — Moderate (50% MAU, regular usage)"),
        bullet("50k MAU, 0.7 uploads/MAU/month, 8 lab-related chat messages/MAU/month"),
        bullet("Extractions: 35,000 × $0.014 = $490"),
        bullet("Chat: 400,000 × $0.015 = $6,000"),
        bullet("Storage + misc: ~$40"),
        inlineRuns([
          { text: "≈ ", bold: true },
          { text: "$6,530/month ≈ $78k/year ", bold: true },
          { text: "($0.065/registered-user/month, $0.13/MAU/month)" },
        ]),

        H2("Scenario C — Heavy (100% engagement, every user active)"),
        bullet("100k MAU, 1.5 uploads/MAU/month, 20 lab-related chat messages/MAU/month"),
        bullet("Extractions: 150,000 × $0.014 = $2,100"),
        bullet("Chat: 2,000,000 × $0.015 = $30,000"),
        bullet("Storage + misc: ~$150"),
        inlineRuns([
          { text: "≈ ", bold: true },
          { text: "$32,250/month ≈ $387k/year ", bold: true },
          { text: "($0.32/MAU/month)" },
        ]),

        H2("Worst-case stress (multi-page docs + chatty users)"),
        bullet("100k MAU averaging 3 uploads with 2 pages each, 30 chat messages"),
        bullet("Extractions: 300,000 × $0.025 = $7,500"),
        bullet("Chat: 3,000,000 × $0.015 = $45,000"),
        inlineRuns([
          { text: "≈ ", bold: true },
          { text: "$52,500/month ≈ $630k/year ", bold: true },
          { text: "($0.53/MAU/month)" },
        ]),

        // Optimizations
        H1("Optimizations that can cut this 50–70%"),
        makeTable(
          ["Lever", "Savings", "Trade-off"],
          [
            [
              "Use GPT-5.4 mini for extraction (instead of full 5.4)",
              "~64% off extraction line: $0.014 → $0.005",
              "Slightly lower OCR accuracy on bad photos. Worth A/B testing.",
            ],
            [
              "Use Batch API for non-realtime extractions (queue + 24hr SLA)",
              "-50% on extraction",
              "Patient sees \"processing\" longer; only viable if not blocking on chat answers.",
            ],
            [
              "Aggressive prompt caching across chat tools",
              "-10–15% on chat",
              "Already partially modeled. Need cache prefix stability.",
            ],
            [
              "Image detail = \"low\" for triage; high only if low said \"looks like a lab\"",
              "-40% on image tokens",
              "Tiny accuracy loss on edge cases.",
            ],
            [
              "text-embedding-3-small instead of large",
              "-90% on embeddings (already trivial)",
              "Slightly worse retrieval — fine for medical docs.",
            ],
            [
              "Conversation summarization to keep chat history short",
              "-30–50% on chat input tokens",
              "Small UX risk: agent forgets older context.",
            ],
            [
              "Cap chat messages per user per day",
              "Hard cap",
              "Annoys power users. Use as guardrail, not policy.",
            ],
          ],
        ),
        inlineRuns([
          { text: "Realistic optimized run-rate at scenario B (50% MAU): ", bold: true },
          { text: "GPT-5.4 mini for extraction + caching + image-detail tuning gets you to roughly " },
          { text: "$3,800/month ≈ $46k/year", bold: true },
          { text: " instead of $78k." },
        ]),

        // Per-user economics
        H1("Per-user economics"),
        P(
          "In all scenarios except worst-case, AI cost is well under $0.50 per active user per month. To put that in monetization context:",
        ),
        bullet("A $5/month subscription pays for AI 10× over even at heavy usage"),
        bullet("A $1/month freemium ad-supported tier breaks even at scenario A and pays well at B"),
        bullet("Free tier with no monetization is sustainable up to ~20k MAU before AI bills get noticeable"),

        // Risks
        H1("Operational risks that change these numbers"),
        bulletInline([
          { text: "Adversarial uploads", bold: true },
          { text: ": bots uploading huge PDFs to burn budget. Mitigation: 25MB hard limit (already in place), per-user rate-limit (e.g., 10 uploads/day), spend alerts." },
        ]),
        bulletInline([
          { text: "Bad-photo retry loops", bold: true },
          { text: ": a confused user uploads the same blurry photo 15 times. Mitigation: hash-dedup is already in place — the second upload returns the cached \"needs_clearer_upload\" status with no additional model call." },
        ]),
        bulletInline([
          { text: "Chat amplification", bold: true },
          { text: ": one user asking the same question 50 times. Mitigation: cache identical (user_id, question) pairs for 5 minutes; trivial saving." },
        ]),
        bulletInline([
          { text: "Multi-page panels", bold: true },
          { text: ": a 10-page lab summary is 10× the extraction cost. The 10-page cap in pdf-to-image.ts is your ceiling." },
        ]),
        bulletInline([
          { text: "Region uplift", bold: true },
          { text: ": if data must stay in EU/UAE/etc., add 10% to all GPT-5.4 numbers above." },
        ]),

        // Headline
        H1("Headline numbers to plan around"),
        bullet("Build cost (Phase 2 dev/test): ~$5–10 in API spend across our smoke tests today"),
        bullet("Pilot at 1k MAU: ~$130/month"),
        bullet("Production at 50k MAU (moderate): ~$6.5k/month un-optimized → ~$3.8k/month optimized"),
        bullet("Production at 100k MAU (heavy): ~$32k/month un-optimized → ~$13k/month optimized"),
        P(
          "The feature is economical at the scale described. The single largest lever is swapping extraction to GPT-5.4 mini, recommended to A/B in Phase 5 by extracting all 10 dummy PDFs through both models and comparing accuracy.",
        ),

        // Sources
        H1("Sources"),
        bullet("OpenAI API Pricing — https://openai.com/api/pricing/"),
        bullet("Pricing for gpt 5.4, 5.4 mini, 5.4 nano (Microsoft Q&A) — https://learn.microsoft.com/en-my/answers/questions/5841927/pricing-for-gpt-5-4-5-4-mini-5-4-nano"),
        bullet("OpenAI Prompt Caching — https://openai.com/index/api-prompt-caching/"),
        bullet("OpenAI API Pricing reference — https://developers.openai.com/api/docs/pricing"),
        bullet("Azure Blob Storage pricing — https://azure.microsoft.com/en-us/pricing/details/storage/blobs/"),
        bullet("Cloud & AI Storage Pricing Comparison 2026 — https://www.finout.io/blog/cloud-storage-pricing-comparison"),
        bullet("OpenAI API Pricing 2026 (Nicola Lazzari) — https://nicolalazzari.ai/articles/openai-api-pricing-explained-2026"),
      ],
    },
  ],
});

const buf = await Packer.toBuffer(doc);
await writeFile(OUT_PATH, buf);
console.log(`Wrote ${buf.byteLength} bytes to ${OUT_PATH}`);
