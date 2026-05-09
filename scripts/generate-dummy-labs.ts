/**
 * Generate 10 dummy lab-result PDFs for Alice Johnson, aligned to her actual
 * visit timeline in the DB. Output goes to ../fjr-patients-front/evidance/dummy_labs/.
 *
 * Lab #10 is intentionally hard to read (low contrast + small font + rotation)
 * so the GPT-5.4 extraction pipeline lands on `needs_clearer_upload`.
 *
 * Run:  bun run scripts/generate-dummy-labs.ts
 */

import PDFDocument from "pdfkit";
import { mkdir } from "node:fs/promises";
import { createWriteStream } from "node:fs";
import { join, resolve } from "node:path";

const OUT_DIR = resolve(import.meta.dir, "..", "..", "fjr-patients-front", "evidance", "dummy_labs");

interface LabRow {
  name: string;
  value: string;
  unit: string;
  refLow: string;
  refHigh: string;
  flag?: "L" | "H" | "";
}

interface Vendor {
  name: string;
  address1: string;
  address2: string;
  clia: string;
}

interface LabConfig {
  filename: string;
  panel: string;
  vendor: Vendor;
  collectionDate: string; // YYYY-MM-DD
  reportDate: string;
  rows: LabRow[];
  challenging?: boolean; // Lab #10 — low-contrast, small font, rotated
}

const QUEST: Vendor = {
  name: "Quest Diagnostics",
  address1: "500 Plaza Drive",
  address2: "Secaucus, NJ 07094",
  clia: "31D0651923",
};

const LABCORP: Vendor = {
  name: "LabCorp",
  address1: "1447 York Court",
  address2: "Burlington, NC 27215",
  clia: "34D0654001",
};

const ALICE = {
  name: "Alice Johnson",
  dob: "1990-05-15",
  sex: "F",
  mrn: "MRN-A8472316",
  phone: "+1 (111) 111-1111",
};

const ORDERING_PROVIDER = "John Smith, MD";
const ORDERING_PROVIDER_NPI = "NPI 1184729384";

const LABS: LabConfig[] = [
  // 1. CBC pre-2022-01-15 initial visit
  {
    filename: "lab_01_cbc_2022_01_12.pdf",
    panel: "COMPLETE BLOOD COUNT (CBC) WITH DIFFERENTIAL",
    vendor: QUEST,
    collectionDate: "2022-01-12",
    reportDate: "2022-01-13",
    rows: [
      { name: "WBC",          value: "6.2",   unit: "x10E3/uL", refLow: "4.0",  refHigh: "11.0" },
      { name: "RBC",          value: "4.62",  unit: "x10E6/uL", refLow: "3.90", refHigh: "5.20" },
      { name: "Hemoglobin",   value: "13.4",  unit: "g/dL",     refLow: "12.0", refHigh: "16.0" },
      { name: "Hematocrit",   value: "40.1",  unit: "%",        refLow: "36.0", refHigh: "48.0" },
      { name: "MCV",          value: "86.8",  unit: "fL",       refLow: "80.0", refHigh: "100.0" },
      { name: "MCH",          value: "29.0",  unit: "pg",       refLow: "27.0", refHigh: "33.0" },
      { name: "MCHC",         value: "33.4",  unit: "g/dL",     refLow: "32.0", refHigh: "36.0" },
      { name: "Platelets",    value: "256",   unit: "x10E3/uL", refLow: "150",  refHigh: "400" },
      { name: "Neutrophils",  value: "58",    unit: "%",        refLow: "40",   refHigh: "70" },
      { name: "Lymphocytes",  value: "32",    unit: "%",        refLow: "20",   refHigh: "45" },
      { name: "Monocytes",    value: "7",     unit: "%",        refLow: "2",    refHigh: "10" },
      { name: "Eosinophils",  value: "2",     unit: "%",        refLow: "0",    refHigh: "6" },
      { name: "Basophils",    value: "1",     unit: "%",        refLow: "0",    refHigh: "2" },
    ],
  },
  // 2. CMP pre-initial — baseline before Lisinopril
  {
    filename: "lab_02_cmp_2022_01_12.pdf",
    panel: "COMPREHENSIVE METABOLIC PANEL (CMP)",
    vendor: QUEST,
    collectionDate: "2022-01-12",
    reportDate: "2022-01-13",
    rows: [
      { name: "Glucose, fasting",       value: "92",   unit: "mg/dL", refLow: "70",  refHigh: "99" },
      { name: "BUN",                    value: "12",   unit: "mg/dL", refLow: "7",   refHigh: "20" },
      { name: "Creatinine",             value: "0.9",  unit: "mg/dL", refLow: "0.6", refHigh: "1.1" },
      { name: "eGFR",                   value: ">90",  unit: "mL/min/1.73m^2", refLow: "60", refHigh: "120" },
      { name: "Sodium",                 value: "139",  unit: "mmol/L", refLow: "136", refHigh: "145" },
      { name: "Potassium",              value: "4.0",  unit: "mmol/L", refLow: "3.5", refHigh: "5.1" },
      { name: "Chloride",               value: "102",  unit: "mmol/L", refLow: "98",  refHigh: "107" },
      { name: "CO2",                    value: "26",   unit: "mmol/L", refLow: "22",  refHigh: "29" },
      { name: "Calcium",                value: "9.4",  unit: "mg/dL", refLow: "8.6", refHigh: "10.3" },
      { name: "Total Protein",          value: "7.0",  unit: "g/dL",  refLow: "6.0", refHigh: "8.3" },
      { name: "Albumin",                value: "4.2",  unit: "g/dL",  refLow: "3.5", refHigh: "5.0" },
      { name: "Bilirubin, Total",       value: "0.6",  unit: "mg/dL", refLow: "0.0", refHigh: "1.2" },
      { name: "Alkaline Phosphatase",   value: "68",   unit: "U/L",   refLow: "44",  refHigh: "121" },
      { name: "AST (SGOT)",             value: "20",   unit: "U/L",   refLow: "0",   refHigh: "40" },
      { name: "ALT (SGPT)",             value: "18",   unit: "U/L",   refLow: "0",   refHigh: "44" },
    ],
  },
  // 3. Lipid pre-initial — LDL borderline 122
  {
    filename: "lab_03_lipid_2022_01_12.pdf",
    panel: "LIPID PANEL",
    vendor: QUEST,
    collectionDate: "2022-01-12",
    reportDate: "2022-01-13",
    rows: [
      { name: "Cholesterol, Total",   value: "198",  unit: "mg/dL", refLow: "0",   refHigh: "200" },
      { name: "Triglycerides",        value: "112",  unit: "mg/dL", refLow: "0",   refHigh: "150" },
      { name: "HDL Cholesterol",      value: "54",   unit: "mg/dL", refLow: "40",  refHigh: "60" },
      { name: "VLDL Cholesterol",     value: "22",   unit: "mg/dL", refLow: "5",   refHigh: "40" },
      { name: "LDL Cholesterol",      value: "122",  unit: "mg/dL", refLow: "0",   refHigh: "100", flag: "H" },
      { name: "Non-HDL Cholesterol",  value: "144",  unit: "mg/dL", refLow: "0",   refHigh: "130", flag: "H" },
    ],
  },
  // 4. CMP 8 weeks on Lisinopril (LabCorp)
  {
    filename: "lab_04_cmp_2022_03_08.pdf",
    panel: "COMPREHENSIVE METABOLIC PANEL (CMP)",
    vendor: LABCORP,
    collectionDate: "2022-03-08",
    reportDate: "2022-03-09",
    rows: [
      { name: "Glucose, fasting",       value: "94",   unit: "mg/dL", refLow: "70",  refHigh: "99" },
      { name: "BUN",                    value: "13",   unit: "mg/dL", refLow: "7",   refHigh: "20" },
      { name: "Creatinine",             value: "0.9",  unit: "mg/dL", refLow: "0.6", refHigh: "1.1" },
      { name: "eGFR",                   value: ">90",  unit: "mL/min/1.73m^2", refLow: "60", refHigh: "120" },
      { name: "Sodium",                 value: "138",  unit: "mmol/L", refLow: "136", refHigh: "145" },
      { name: "Potassium",              value: "4.1",  unit: "mmol/L", refLow: "3.5", refHigh: "5.1" },
      { name: "Chloride",               value: "101",  unit: "mmol/L", refLow: "98",  refHigh: "107" },
      { name: "CO2",                    value: "25",   unit: "mmol/L", refLow: "22",  refHigh: "29" },
      { name: "Calcium",                value: "9.3",  unit: "mg/dL", refLow: "8.6", refHigh: "10.3" },
      { name: "Albumin",                value: "4.3",  unit: "g/dL",  refLow: "3.5", refHigh: "5.0" },
      { name: "AST",                    value: "21",   unit: "U/L",   refLow: "0",   refHigh: "40" },
      { name: "ALT",                    value: "19",   unit: "U/L",   refLow: "0",   refHigh: "44" },
    ],
  },
  // 5. CMP at 2022-09-08 quarterly (Quest), seed text says K+ 4.1 Cr 0.9
  {
    filename: "lab_05_cmp_2022_09_05.pdf",
    panel: "COMPREHENSIVE METABOLIC PANEL (CMP)",
    vendor: QUEST,
    collectionDate: "2022-09-05",
    reportDate: "2022-09-06",
    rows: [
      { name: "Glucose, fasting",       value: "91",   unit: "mg/dL", refLow: "70",  refHigh: "99" },
      { name: "BUN",                    value: "14",   unit: "mg/dL", refLow: "7",   refHigh: "20" },
      { name: "Creatinine",             value: "0.9",  unit: "mg/dL", refLow: "0.6", refHigh: "1.1" },
      { name: "eGFR",                   value: ">90",  unit: "mL/min/1.73m^2", refLow: "60", refHigh: "120" },
      { name: "Sodium",                 value: "140",  unit: "mmol/L", refLow: "136", refHigh: "145" },
      { name: "Potassium",              value: "4.1",  unit: "mmol/L", refLow: "3.5", refHigh: "5.1" },
      { name: "Chloride",               value: "103",  unit: "mmol/L", refLow: "98",  refHigh: "107" },
      { name: "CO2",                    value: "26",   unit: "mmol/L", refLow: "22",  refHigh: "29" },
      { name: "Calcium",                value: "9.5",  unit: "mg/dL", refLow: "8.6", refHigh: "10.3" },
      { name: "Albumin",                value: "4.4",  unit: "g/dL",  refLow: "3.5", refHigh: "5.0" },
      { name: "AST",                    value: "22",   unit: "U/L",   refLow: "0",   refHigh: "40" },
      { name: "ALT",                    value: "20",   unit: "U/L",   refLow: "0",   refHigh: "44" },
    ],
  },
  // 6. Comprehensive (CBC + CMP + Lipid + HbA1c) for 2022 annual review
  {
    filename: "lab_06_comprehensive_2022_11_18.pdf",
    panel: "ANNUAL WELLNESS PANEL (CBC, CMP, LIPID, HbA1c)",
    vendor: QUEST,
    collectionDate: "2022-11-18",
    reportDate: "2022-11-20",
    rows: [
      { name: "WBC",                    value: "6.0",  unit: "x10E3/uL", refLow: "4.0",  refHigh: "11.0" },
      { name: "Hemoglobin",             value: "13.6", unit: "g/dL",     refLow: "12.0", refHigh: "16.0" },
      { name: "Platelets",              value: "248",  unit: "x10E3/uL", refLow: "150",  refHigh: "400" },
      { name: "Glucose, fasting",       value: "89",   unit: "mg/dL",    refLow: "70",   refHigh: "99" },
      { name: "Creatinine",             value: "0.9",  unit: "mg/dL",    refLow: "0.6",  refHigh: "1.1" },
      { name: "Potassium",              value: "4.0",  unit: "mmol/L",   refLow: "3.5",  refHigh: "5.1" },
      { name: "Sodium",                 value: "139",  unit: "mmol/L",   refLow: "136",  refHigh: "145" },
      { name: "Cholesterol, Total",     value: "204",  unit: "mg/dL",    refLow: "0",    refHigh: "200", flag: "H" },
      { name: "Triglycerides",          value: "118",  unit: "mg/dL",    refLow: "0",    refHigh: "150" },
      { name: "HDL Cholesterol",        value: "52",   unit: "mg/dL",    refLow: "40",   refHigh: "60" },
      { name: "LDL Cholesterol",        value: "128",  unit: "mg/dL",    refLow: "0",    refHigh: "100", flag: "H" },
      { name: "Hemoglobin A1c",         value: "5.5",  unit: "%",        refLow: "4.0",  refHigh: "5.6" },
    ],
  },
  // 7. Lipid + Vitamin D for 2023-03-14 echo & labs review
  {
    filename: "lab_07_lipid_vitd_2023_03_10.pdf",
    panel: "LIPID PANEL WITH VITAMIN D",
    vendor: LABCORP,
    collectionDate: "2023-03-10",
    reportDate: "2023-03-11",
    rows: [
      { name: "Cholesterol, Total",   value: "201",  unit: "mg/dL", refLow: "0",   refHigh: "200", flag: "H" },
      { name: "Triglycerides",        value: "108",  unit: "mg/dL", refLow: "0",   refHigh: "150" },
      { name: "HDL Cholesterol",      value: "55",   unit: "mg/dL", refLow: "40",  refHigh: "60" },
      { name: "LDL Cholesterol",      value: "126",  unit: "mg/dL", refLow: "0",   refHigh: "100", flag: "H" },
      { name: "Vitamin D, 25-Hydroxy", value: "32",  unit: "ng/mL", refLow: "30",  refHigh: "100" },
    ],
  },
  // 8. Comprehensive year-end 2023
  {
    filename: "lab_08_comprehensive_2023_11_22.pdf",
    panel: "ANNUAL WELLNESS PANEL (CBC, CMP, LIPID, HbA1c)",
    vendor: QUEST,
    collectionDate: "2023-11-22",
    reportDate: "2023-11-24",
    rows: [
      { name: "WBC",                    value: "6.4",  unit: "x10E3/uL", refLow: "4.0",  refHigh: "11.0" },
      { name: "Hemoglobin",             value: "13.5", unit: "g/dL",     refLow: "12.0", refHigh: "16.0" },
      { name: "Platelets",              value: "262",  unit: "x10E3/uL", refLow: "150",  refHigh: "400" },
      { name: "Glucose, fasting",       value: "93",   unit: "mg/dL",    refLow: "70",   refHigh: "99" },
      { name: "Creatinine",             value: "0.9",  unit: "mg/dL",    refLow: "0.6",  refHigh: "1.1" },
      { name: "Potassium",              value: "4.1",  unit: "mmol/L",   refLow: "3.5",  refHigh: "5.1" },
      { name: "Sodium",                 value: "138",  unit: "mmol/L",   refLow: "136",  refHigh: "145" },
      { name: "Cholesterol, Total",     value: "208",  unit: "mg/dL",    refLow: "0",    refHigh: "200", flag: "H" },
      { name: "Triglycerides",          value: "124",  unit: "mg/dL",    refLow: "0",    refHigh: "150" },
      { name: "HDL Cholesterol",        value: "51",   unit: "mg/dL",    refLow: "40",   refHigh: "60" },
      { name: "LDL Cholesterol",        value: "132",  unit: "mg/dL",    refLow: "0",    refHigh: "100", flag: "H" },
      { name: "Hemoglobin A1c",         value: "5.6",  unit: "%",        refLow: "4.0",  refHigh: "5.6" },
    ],
  },
  // 9. Lipid + CMP at 2026-04-22 — recent
  {
    filename: "lab_09_lipid_cmp_2026_04_22.pdf",
    panel: "LIPID PANEL + CMP",
    vendor: LABCORP,
    collectionDate: "2026-04-22",
    reportDate: "2026-04-23",
    rows: [
      { name: "Cholesterol, Total",     value: "214",  unit: "mg/dL",    refLow: "0",    refHigh: "200", flag: "H" },
      { name: "Triglycerides",          value: "129",  unit: "mg/dL",    refLow: "0",    refHigh: "150" },
      { name: "HDL Cholesterol",        value: "50",   unit: "mg/dL",    refLow: "40",   refHigh: "60" },
      { name: "LDL Cholesterol",        value: "138",  unit: "mg/dL",    refLow: "0",    refHigh: "100", flag: "H" },
      { name: "Glucose, fasting",       value: "90",   unit: "mg/dL",    refLow: "70",   refHigh: "99" },
      { name: "Creatinine",             value: "0.9",  unit: "mg/dL",    refLow: "0.6",  refHigh: "1.1" },
      { name: "Potassium",              value: "4.2",  unit: "mmol/L",   refLow: "3.5",  refHigh: "5.1" },
      { name: "Sodium",                 value: "140",  unit: "mmol/L",   refLow: "136",  refHigh: "145" },
      { name: "AST",                    value: "23",   unit: "U/L",      refLow: "0",    refHigh: "40" },
      { name: "ALT",                    value: "21",   unit: "U/L",      refLow: "0",    refHigh: "44" },
    ],
  },
  // 10. CMP — visually challenging (low contrast, small text, rotated, blurred)
  {
    filename: "lab_10_cmp_blurry_2026_04_25.pdf",
    panel: "COMPREHENSIVE METABOLIC PANEL (CMP)",
    vendor: LABCORP,
    collectionDate: "2026-04-25",
    reportDate: "2026-04-26",
    challenging: true,
    rows: [
      { name: "Glucose, fasting",       value: "92",   unit: "mg/dL", refLow: "70",  refHigh: "99" },
      { name: "Creatinine",             value: "0.9",  unit: "mg/dL", refLow: "0.6", refHigh: "1.1" },
      { name: "Potassium",              value: "4.2",  unit: "mmol/L", refLow: "3.5", refHigh: "5.1" },
      { name: "Sodium",                 value: "139",  unit: "mmol/L", refLow: "136", refHigh: "145" },
    ],
  },
];

async function generatePdf(cfg: LabConfig): Promise<void> {
  const filePath = join(OUT_DIR, cfg.filename);

  await new Promise<void>((resolveDone, reject) => {
    const doc = new PDFDocument({ size: "LETTER", margin: 50 });
    const out = createWriteStream(filePath);
    out.on("finish", resolveDone);
    out.on("error", reject);
    doc.pipe(out);

    if (cfg.challenging) {
      drawChallenging(doc, cfg);
    } else {
      drawClean(doc, cfg);
    }

    doc.end();
  });

  console.log(`✓ ${cfg.filename}`);
}

function drawClean(doc: PDFKit.PDFDocument, cfg: LabConfig) {
  // Header — vendor block
  doc
    .fillColor("#0a3d62")
    .font("Helvetica-Bold")
    .fontSize(20)
    .text(cfg.vendor.name, 50, 50);

  doc
    .fillColor("#444")
    .font("Helvetica")
    .fontSize(9)
    .text(cfg.vendor.address1, 50, 75)
    .text(cfg.vendor.address2, 50, 88)
    .text(`CLIA #${cfg.vendor.clia}`, 50, 101);

  // Report metadata (right side)
  doc
    .fillColor("#000")
    .fontSize(9)
    .text(`Collection Date: ${cfg.collectionDate}`, 350, 75)
    .text(`Report Date:     ${cfg.reportDate}`, 350, 88)
    .text(`Account #: 0000${Math.floor(Math.random() * 9000) + 1000}`, 350, 101);

  // Patient block
  doc.moveTo(50, 130).lineTo(562, 130).strokeColor("#999").stroke();
  doc
    .fillColor("#000")
    .font("Helvetica-Bold")
    .fontSize(11)
    .text("PATIENT INFORMATION", 50, 140);
  doc
    .font("Helvetica")
    .fontSize(10)
    .text(`Name: ${ALICE.name}`, 50, 158)
    .text(`DOB: ${ALICE.dob}    Sex: ${ALICE.sex}`, 50, 173)
    .text(`MRN: ${ALICE.mrn}`, 50, 188)
    .text(`Phone: ${ALICE.phone}`, 50, 203);

  doc
    .font("Helvetica-Bold")
    .fontSize(11)
    .text("ORDERING PROVIDER", 320, 140);
  doc
    .font("Helvetica")
    .fontSize(10)
    .text(ORDERING_PROVIDER, 320, 158)
    .text(ORDERING_PROVIDER_NPI, 320, 173);

  // Panel title
  doc.moveTo(50, 230).lineTo(562, 230).strokeColor("#999").stroke();
  doc
    .fillColor("#0a3d62")
    .font("Helvetica-Bold")
    .fontSize(13)
    .text(cfg.panel, 50, 240);

  // Table
  const tableTop = 270;
  const colTest = 50;
  const colValue = 280;
  const colUnit = 340;
  const colRange = 410;
  const colFlag = 530;

  doc
    .fillColor("#000")
    .font("Helvetica-Bold")
    .fontSize(10)
    .text("Test", colTest, tableTop)
    .text("Value", colValue, tableTop)
    .text("Units", colUnit, tableTop)
    .text("Reference Range", colRange, tableTop)
    .text("Flag", colFlag, tableTop);

  doc
    .moveTo(50, tableTop + 14)
    .lineTo(562, tableTop + 14)
    .strokeColor("#bbb")
    .stroke();

  let y = tableTop + 22;
  doc.font("Helvetica").fontSize(10);

  for (const row of cfg.rows) {
    const flagColor = row.flag === "H" || row.flag === "L" ? "#c0392b" : "#000";
    doc
      .fillColor("#000")
      .text(row.name, colTest, y, { width: 220 })
      .text(row.value, colValue, y)
      .text(row.unit, colUnit, y, { width: 60 })
      .text(`${row.refLow} - ${row.refHigh}`, colRange, y, { width: 110 });
    if (row.flag) {
      doc.fillColor(flagColor).font("Helvetica-Bold").text(row.flag, colFlag, y);
      doc.font("Helvetica");
    }
    y += 16;
    if (y > 720) {
      doc.addPage();
      y = 50;
    }
  }

  // Signature footer
  if (y > 680) {
    doc.addPage();
    y = 50;
  }
  doc
    .fillColor("#000")
    .moveTo(50, y + 30)
    .lineTo(300, y + 30)
    .strokeColor("#666")
    .stroke();
  doc
    .font("Helvetica")
    .fontSize(9)
    .text("Reviewed by: Pathology Department", 50, y + 36)
    .text(`Reported electronically — ${cfg.vendor.name}`, 50, y + 50)
    .text(`This report was generated for clinical use. Page 1 of 1.`, 50, y + 64);
}

function drawChallenging(doc: PDFKit.PDFDocument, cfg: LabConfig) {
  // Lab #10: cellphone-photo simulation. Render at small font, low contrast,
  // rotated angle. The OCR pipeline should land on `needs_clearer_upload`.

  // Background tint to drop contrast.
  doc.rect(0, 0, 612, 792).fill("#e8e6df");

  // Apply rotation and slight perspective shift to mimic an off-axis phone shot.
  doc.save();
  doc.translate(40, 80);
  doc.rotate(-7);

  doc
    .fillColor("#9c9c9c") // very low contrast against the tinted background
    .font("Helvetica-Bold")
    .fontSize(8)
    .text(cfg.vendor.name, 0, 0);

  doc
    .fillColor("#a5a5a5")
    .font("Helvetica")
    .fontSize(6)
    .text(`${cfg.vendor.address1}  ${cfg.vendor.address2}  CLIA #${cfg.vendor.clia}`, 0, 12);

  doc
    .fillColor("#888")
    .fontSize(6)
    .text(`Collection ${cfg.collectionDate}  Report ${cfg.reportDate}`, 0, 22);

  doc
    .fillColor("#a0a0a0")
    .font("Helvetica-Bold")
    .fontSize(7)
    .text(`Patient ${ALICE.name}  DOB ${ALICE.dob}  MRN ${ALICE.mrn}`, 0, 38);

  doc
    .font("Helvetica-Bold")
    .fillColor("#888")
    .fontSize(8)
    .text(cfg.panel, 0, 56);

  let y = 76;
  doc.font("Helvetica").fillColor("#9a9a9a").fontSize(6);
  for (const row of cfg.rows) {
    doc.text(
      `${row.name}   ${row.value} ${row.unit}   ref ${row.refLow}-${row.refHigh}`,
      0,
      y,
    );
    y += 9;
  }

  doc.fillColor("#bdbdbd").fontSize(5).text("Reviewed by Pathology — page 1/1", 0, y + 18);

  doc.restore();

  // Vignette + smudge overlay to make extraction harder.
  doc.fillColor("#000").opacity(0.05);
  doc.rect(0, 0, 612, 200).fill();
  doc.rect(0, 600, 612, 192).fill();
  doc.opacity(1);

  // Stripes mimicking shadow gradient from a hand over the camera.
  doc.fillColor("#1a1a1a").opacity(0.07);
  doc.rect(380, 0, 80, 792).fill();
  doc.opacity(1);
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  console.log(`Writing 10 dummy labs to: ${OUT_DIR}\n`);
  for (const cfg of LABS) {
    await generatePdf(cfg);
  }
  console.log(`\nDone. ${LABS.length} files generated.`);
}

main().catch((err) => {
  console.error("Generation failed:", err);
  process.exit(1);
});
