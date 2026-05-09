/**
 * Canonical lab-test dictionary used by the extraction prompt and stored in
 * `patient_lab_values.canonical_test_name`. Adding a new test here is the
 * primary way to expand what the system can plot or reason about.
 *
 * The extraction prompt receives this list and is instructed to map any
 * recognized raw test name to its canonical form. Anything the model can't
 * confidently map is dropped (we don't want noisy series on the chart).
 */

export interface CanonicalTest {
  /** The name we store and key plots/queries by. */
  canonical: string;
  /** Common synonyms / abbreviations seen on real lab reports. */
  aliases: string[];
  /** Typical units (informational; we don't auto-convert). */
  typicalUnits: string[];
  /** Panel grouping — useful for prompts and UI grouping later. */
  panel: "cbc" | "cmp" | "lipid" | "hba1c" | "thyroid" | "vitamin" | "iron" | "other";
}

export const CANONICAL_TESTS: CanonicalTest[] = [
  // CBC
  { canonical: "WBC", aliases: ["White Blood Cells", "Leukocytes", "WBC Count"], typicalUnits: ["x10E3/uL", "K/uL", "10^3/uL"], panel: "cbc" },
  { canonical: "RBC", aliases: ["Red Blood Cells", "Erythrocytes", "RBC Count"], typicalUnits: ["x10E6/uL", "M/uL", "10^6/uL"], panel: "cbc" },
  { canonical: "Hemoglobin", aliases: ["Hgb", "Hb", "Haemoglobin"], typicalUnits: ["g/dL", "g/L"], panel: "cbc" },
  { canonical: "Hematocrit", aliases: ["Hct", "Haematocrit", "PCV"], typicalUnits: ["%"], panel: "cbc" },
  { canonical: "Platelets", aliases: ["PLT", "Platelet Count", "Thrombocytes"], typicalUnits: ["x10E3/uL", "K/uL"], panel: "cbc" },
  { canonical: "MCV", aliases: ["Mean Corpuscular Volume"], typicalUnits: ["fL"], panel: "cbc" },
  { canonical: "MCH", aliases: ["Mean Corpuscular Hemoglobin"], typicalUnits: ["pg"], panel: "cbc" },
  { canonical: "MCHC", aliases: ["Mean Corpuscular Hemoglobin Concentration"], typicalUnits: ["g/dL"], panel: "cbc" },
  { canonical: "Neutrophils", aliases: ["Neut", "Neutrophil %", "Neutrophils %"], typicalUnits: ["%"], panel: "cbc" },
  { canonical: "Lymphocytes", aliases: ["Lymph", "Lymphocyte %", "Lymphocytes %"], typicalUnits: ["%"], panel: "cbc" },
  { canonical: "Monocytes", aliases: ["Mono", "Monocyte %", "Monocytes %"], typicalUnits: ["%"], panel: "cbc" },
  { canonical: "Eosinophils", aliases: ["Eos", "Eosinophil %", "Eosinophils %"], typicalUnits: ["%"], panel: "cbc" },
  { canonical: "Basophils", aliases: ["Baso", "Basophil %", "Basophils %"], typicalUnits: ["%"], panel: "cbc" },

  // CMP
  { canonical: "Glucose", aliases: ["Glucose, fasting", "Fasting Glucose", "Blood Glucose", "FBG"], typicalUnits: ["mg/dL", "mmol/L"], panel: "cmp" },
  { canonical: "BUN", aliases: ["Blood Urea Nitrogen", "Urea Nitrogen"], typicalUnits: ["mg/dL", "mmol/L"], panel: "cmp" },
  { canonical: "Creatinine", aliases: ["Cr", "Serum Creatinine"], typicalUnits: ["mg/dL", "umol/L"], panel: "cmp" },
  { canonical: "eGFR", aliases: ["Estimated GFR", "GFR Estimate"], typicalUnits: ["mL/min/1.73m^2"], panel: "cmp" },
  { canonical: "Sodium", aliases: ["Na"], typicalUnits: ["mmol/L", "mEq/L"], panel: "cmp" },
  { canonical: "Potassium", aliases: ["K", "K+"], typicalUnits: ["mmol/L", "mEq/L"], panel: "cmp" },
  { canonical: "Chloride", aliases: ["Cl"], typicalUnits: ["mmol/L", "mEq/L"], panel: "cmp" },
  { canonical: "CO2", aliases: ["Bicarbonate", "HCO3", "Total CO2"], typicalUnits: ["mmol/L", "mEq/L"], panel: "cmp" },
  { canonical: "Calcium", aliases: ["Ca", "Total Calcium"], typicalUnits: ["mg/dL", "mmol/L"], panel: "cmp" },
  { canonical: "Total Protein", aliases: ["Protein, Total"], typicalUnits: ["g/dL", "g/L"], panel: "cmp" },
  { canonical: "Albumin", aliases: ["Alb"], typicalUnits: ["g/dL", "g/L"], panel: "cmp" },
  { canonical: "Bilirubin Total", aliases: ["Bilirubin, Total", "Total Bilirubin", "T Bili"], typicalUnits: ["mg/dL", "umol/L"], panel: "cmp" },
  { canonical: "Alkaline Phosphatase", aliases: ["ALP", "Alk Phos"], typicalUnits: ["U/L", "IU/L"], panel: "cmp" },
  { canonical: "AST", aliases: ["AST (SGOT)", "SGOT", "Aspartate Aminotransferase"], typicalUnits: ["U/L", "IU/L"], panel: "cmp" },
  { canonical: "ALT", aliases: ["ALT (SGPT)", "SGPT", "Alanine Aminotransferase"], typicalUnits: ["U/L", "IU/L"], panel: "cmp" },

  // Lipid
  { canonical: "Total Cholesterol", aliases: ["Cholesterol", "Cholesterol, Total", "Total Chol"], typicalUnits: ["mg/dL", "mmol/L"], panel: "lipid" },
  { canonical: "Triglycerides", aliases: ["TG", "Trigs"], typicalUnits: ["mg/dL", "mmol/L"], panel: "lipid" },
  { canonical: "HDL Cholesterol", aliases: ["HDL", "HDL-C"], typicalUnits: ["mg/dL", "mmol/L"], panel: "lipid" },
  { canonical: "LDL Cholesterol", aliases: ["LDL", "LDL-C", "LDL Calculated"], typicalUnits: ["mg/dL", "mmol/L"], panel: "lipid" },
  { canonical: "VLDL Cholesterol", aliases: ["VLDL"], typicalUnits: ["mg/dL", "mmol/L"], panel: "lipid" },
  { canonical: "Non-HDL Cholesterol", aliases: ["Non-HDL", "Non HDL"], typicalUnits: ["mg/dL", "mmol/L"], panel: "lipid" },

  // HbA1c
  { canonical: "HbA1c", aliases: ["A1C", "Hemoglobin A1c", "Glycated Hemoglobin", "Glycohemoglobin"], typicalUnits: ["%", "mmol/mol"], panel: "hba1c" },

  // Thyroid
  { canonical: "TSH", aliases: ["Thyroid Stimulating Hormone", "Thyrotropin"], typicalUnits: ["mIU/L", "uIU/mL"], panel: "thyroid" },
  { canonical: "Free T4", aliases: ["FT4", "Free Thyroxine"], typicalUnits: ["ng/dL", "pmol/L"], panel: "thyroid" },
  { canonical: "Free T3", aliases: ["FT3", "Free Triiodothyronine"], typicalUnits: ["pg/mL", "pmol/L"], panel: "thyroid" },
  { canonical: "Total T4", aliases: ["T4", "Thyroxine"], typicalUnits: ["ug/dL", "nmol/L"], panel: "thyroid" },
  { canonical: "Total T3", aliases: ["T3", "Triiodothyronine"], typicalUnits: ["ng/dL", "nmol/L"], panel: "thyroid" },

  // Vitamins
  { canonical: "Vitamin D", aliases: ["25-OH Vitamin D", "Vitamin D, 25-Hydroxy", "25(OH)D"], typicalUnits: ["ng/mL", "nmol/L"], panel: "vitamin" },
  { canonical: "Vitamin B12", aliases: ["B12", "Cobalamin"], typicalUnits: ["pg/mL", "pmol/L"], panel: "vitamin" },
  { canonical: "Folate", aliases: ["Folic Acid"], typicalUnits: ["ng/mL", "nmol/L"], panel: "vitamin" },

  // Iron studies
  { canonical: "Iron", aliases: ["Serum Iron", "Fe"], typicalUnits: ["ug/dL", "umol/L"], panel: "iron" },
  { canonical: "Ferritin", aliases: [], typicalUnits: ["ng/mL", "ug/L"], panel: "iron" },
  { canonical: "TIBC", aliases: ["Total Iron Binding Capacity"], typicalUnits: ["ug/dL", "umol/L"], panel: "iron" },
];

/** Compact list passed to the LLM in the system prompt. */
export function canonicalTestPromptList(): string {
  return CANONICAL_TESTS
    .map((t) => `- ${t.canonical}${t.aliases.length ? ` (also: ${t.aliases.join(", ")})` : ""}`)
    .join("\n");
}

/** Set of canonical names — used to filter LLM output. */
export const CANONICAL_NAMES_SET = new Set(CANONICAL_TESTS.map((t) => t.canonical));
