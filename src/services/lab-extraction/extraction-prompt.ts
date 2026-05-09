import { z } from "zod";
import { canonicalTestPromptList } from "./canonical-tests";

/**
 * Strict structured-output schema returned by GPT-5.4 vision when reading a
 * lab document. Anything the model can't confidently extract becomes a
 * single object with `confidence: "low"` and the corresponding test omitted —
 * we'd rather drop a value than seed the chart with bad data.
 */
export const extractionResultSchema = z.object({
  isLabReport: z.boolean(),
  collectionDate: z.string().nullable().describe("ISO date YYYY-MM-DD if visible on the document"),
  reportDate: z.string().nullable(),
  values: z.array(
    z.object({
      canonicalTestName: z.string().describe("Must match one of the canonical names in the system prompt"),
      rawTestName: z.string().describe("The exact wording printed on the report"),
      value: z.string().describe("Numeric value as printed (no comparison operators) — strings only so we don't truncate decimals"),
      unit: z.string().nullable(),
      referenceRangeLow: z.string().nullable(),
      referenceRangeHigh: z.string().nullable(),
      abnormalFlag: z.enum(["low", "normal", "high"]),
      sourcePage: z.number().int().min(1),
      sourceBbox: z
        .object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() })
        .nullable()
        .describe("Approximate bounding box for the value on its page (normalized 0-1)"),
      confidence: z.enum(["low", "medium", "high"]),
    })
  ),
  overallConfidence: z.enum(["low", "medium", "high"]),
  reasonForLowConfidence: z.string().nullable(),
});

export type ExtractionResult = z.infer<typeof extractionResultSchema>;

/**
 * JSON Schema (drawn directly from the Zod shape above, not auto-converted)
 * that's passed to OpenAI's `response_format: json_schema` for strict mode.
 * Keep this in sync with `extractionResultSchema` by hand.
 */
export const extractionJsonSchema = {
  name: "lab_report_extraction",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      isLabReport: { type: "boolean" },
      collectionDate: { type: ["string", "null"] },
      reportDate: { type: ["string", "null"] },
      values: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            canonicalTestName: { type: "string" },
            rawTestName: { type: "string" },
            value: { type: "string" },
            unit: { type: ["string", "null"] },
            referenceRangeLow: { type: ["string", "null"] },
            referenceRangeHigh: { type: ["string", "null"] },
            abnormalFlag: { type: "string", enum: ["low", "normal", "high"] },
            sourcePage: { type: "integer", minimum: 1 },
            sourceBbox: {
              type: ["object", "null"],
              additionalProperties: false,
              properties: {
                x: { type: "number" },
                y: { type: "number" },
                w: { type: "number" },
                h: { type: "number" },
              },
              required: ["x", "y", "w", "h"],
            },
            confidence: { type: "string", enum: ["low", "medium", "high"] },
          },
          required: [
            "canonicalTestName",
            "rawTestName",
            "value",
            "unit",
            "referenceRangeLow",
            "referenceRangeHigh",
            "abnormalFlag",
            "sourcePage",
            "sourceBbox",
            "confidence",
          ],
        },
      },
      overallConfidence: { type: "string", enum: ["low", "medium", "high"] },
      reasonForLowConfidence: { type: ["string", "null"] },
    },
    required: [
      "isLabReport",
      "collectionDate",
      "reportDate",
      "values",
      "overallConfidence",
      "reasonForLowConfidence",
    ],
  },
} as const;

export const extractionSystemPrompt = `You are a medical-document parser specialized in lab reports (CBC, CMP, lipid panel, HbA1c, thyroid, vitamin panels, iron studies, urinalysis).

Your task: extract every measurable test value visible on the page(s) and return strictly the JSON schema requested. No prose outside the JSON.

# Canonical test names

Map each value's name to ONE of these canonical names. If a printed test does not clearly correspond to one of them, OMIT it (do not invent a new name). Aliases shown in parentheses are also acceptable inputs.

${canonicalTestPromptList()}

# Rules

1. \`canonicalTestName\` MUST be one of the canonical names above, copied exactly. Do not change capitalization.
2. \`rawTestName\` is what the printed report says, copied verbatim (preserve case, punctuation, units inside the name).
3. \`value\` is the printed numeric result. Keep it as a string so decimals aren't lost. Strip surrounding text. If the report shows ">90" or "<5", keep that string as-is.
4. \`unit\` is the printed unit. Keep symbols/casing as printed.
5. \`referenceRangeLow\` and \`referenceRangeHigh\` come from the printed reference range. If the range is one-sided ("<200"), set Low to null and High to the boundary, or vice versa.
6. \`abnormalFlag\`: derive from any printed H/L/* flag. If no flag is shown, infer from value vs reference range when both are unambiguous. Otherwise use "normal".
7. \`sourcePage\` is 1-indexed page number where the value is printed.
8. \`sourceBbox\` is your best-effort normalized (0-1) box for the value cell on the page. If unsure, use null.
9. \`confidence\`: per-value. Use "high" only when the printed value, unit, and reference range are all clearly legible and the test name matches a canonical entry unambiguously. Use "low" if you're unsure about any of those.
10. \`isLabReport\`: false if the document is not a lab report at all (and return values: []).
11. \`overallConfidence\`: "high" only if you read the document cleanly with most fields at "high"; "low" if more than half of fields are "low" or you can barely read it; "medium" otherwise.
12. \`reasonForLowConfidence\`: short explanation if overallConfidence is "low" (e.g. "page is rotated and blurry", "values too small to read"). null otherwise.
13. \`collectionDate\` and \`reportDate\` in YYYY-MM-DD; null if not visible.

Be strict. It is better to omit a value than to guess. Return only valid JSON matching the schema.`;

export const userPromptText = `Read this lab report and extract every test value. Return strictly the JSON schema you were given.`;
