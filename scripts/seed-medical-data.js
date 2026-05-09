// scripts/seed-medical-data.js
import postgres from 'postgres';

const sql = postgres({
  host: 'localhost', port: 5432, database: 'fjraidb',
  username: 'postgres', password: 'fjrpatients', ssl: false, max: 1,
});

// ── IDs ──────────────────────────────────────────────────────────────────────
const ALICE    = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const BOB      = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const CAROL    = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
const DR_SMITH = '11111111-1111-1111-1111-111111111111';
const DR_JONES = '22222222-2222-2222-2222-222222222222';
const ALICE_PU = '54bc58f8-550e-408f-812a-db47c04d656e';
const BOB_PU   = 'b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1';
const CAROL_PU = 'ca40ca40-ca40-ca40-ca40-ca40ca40ca40';
const DDDD     = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
const EEEE     = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
const SEED_PW  = '$2b$10$7Qw8eRtYuIoP9aSlDfGhJk3zXcVbNmQwErTyUiOpAsDfGhJkLzXcV';

const n = (idx, pfx) => `${pfx}${String(idx).padStart(5,'0')}-0000-0000-0000-${pfx}000000000`;
const A_SESS  = Array.from({length:8},(_,i)=>n(i+1,'a0a'));
const B_SESS  = Array.from({length:8},(_,i)=>n(i+1,'b0b'));
const C_SESS  = Array.from({length:8},(_,i)=>n(i+1,'c0c'));
const VS_IDS  = Array.from({length:24},(_,i)=>n(i+1,'vs0'));
const EA_IDS  = Array.from({length:26},(_,i)=>n(i+1,'ea0'));
const PM_IDS  = Array.from({length:11},(_,i)=>n(i+1,'pm0'));
const PA_IDS  = Array.from({length:6}, (_,i)=>n(i+1,'pa0'));
const PN_IDS  = Array.from({length:21},(_,i)=>n(i+1,'pn0'));
const CV_IDS  = Array.from({length:12},(_,i)=>n(i+1,'cv0'));

// ── 1. Patient profile updates ────────────────────────────────────────────────
const PATIENT_UPDATES = [
  {
    id: ALICE,
    allergies: [{name:'Penicillin',severity:'severe',reaction:'anaphylaxis'},{name:'Shellfish',severity:'moderate',reaction:'hives'}],
    conditions: [{name:'Hypertension',diagnosed:'2022-03',status:'managed'},{name:'Mitral Valve Prolapse',diagnosed:'2021-06',status:'stable'},{name:'Anxiety Disorder',diagnosed:'2023-01',status:'treated'}],
    medications: [{name:'Lisinopril',dosage:'10mg',frequency:'once daily'},{name:'Metoprolol',dosage:'25mg',frequency:'twice daily'},{name:'Escitalopram',dosage:'10mg',frequency:'once daily'}],
    medical_history: 'Essential hypertension diagnosed 2022. Echo 2021 confirmed mitral valve prolapse with trace regurgitation. Anxiety disorder 2023, started SSRI. No hospitalizations. Non-smoker. Family history: hypertension (mother), cardiac disease (father).',
    patient_summary: '35-year-old female with hypertension, MVP, and anxiety disorder. BP well-controlled on Lisinopril and Metoprolol. Escitalopram 10mg for anxiety.',
    total_notes: 7,
    last_visit_at: '2025-03-14T10:00:00+00:00',
  },
  {
    id: BOB,
    allergies: [{name:'Sulfonamides',severity:'moderate',reaction:'rash'},{name:'Latex',severity:'mild',reaction:'contact dermatitis'}],
    conditions: [{name:'Coronary Artery Disease',diagnosed:'2020-11',status:'managed'},{name:'Type 2 Diabetes',diagnosed:'2019-05',status:'controlled'},{name:'Hyperlipidemia',diagnosed:'2020-11',status:'treated'}],
    medications: [{name:'Aspirin',dosage:'81mg',frequency:'once daily'},{name:'Atorvastatin',dosage:'40mg',frequency:'nightly'},{name:'Metformin',dosage:'1000mg',frequency:'twice daily'},{name:'Lisinopril',dosage:'5mg',frequency:'once daily'}],
    medical_history: 'CAD diagnosed Nov 2020 after catheterization showing 70% LAD stenosis — managed medically. T2DM since 2019. Hyperlipidemia. Former smoker (quit 2018). Family history: MI in father at 58, T2DM in both parents.',
    patient_summary: '40-year-old male with CAD, T2DM, and hyperlipidemia. HbA1c 6.9%, LDL 76 on Atorvastatin. Stress test stable 9 METs.',
    total_notes: 7,
    last_visit_at: '2025-04-02T09:00:00+00:00',
  },
  {
    id: CAROL,
    allergies: [{name:'Aspirin',severity:'mild',reaction:'GI upset'},{name:'Codeine',severity:'moderate',reaction:'nausea and vomiting'}],
    conditions: [{name:'Hypothyroidism',diagnosed:'2018-03',status:'managed'},{name:'Osteoarthritis',diagnosed:'2021-07',status:'managed',site:'bilateral knees'},{name:'GERD',diagnosed:'2020-09',status:'controlled'}],
    medications: [{name:'Levothyroxine',dosage:'75mcg',frequency:'daily fasting'},{name:'Omeprazole',dosage:'20mg',frequency:'once daily'},{name:'Calcium + Vitamin D3',dosage:'600mg/400IU',frequency:'twice daily'},{name:'Ibuprofen',dosage:'400mg',frequency:'PRN pain'}],
    medical_history: 'Hypothyroidism 2018, on Levothyroxine 75mcg. GERD 2020, managed with PPI. Bilateral knee OA confirmed by X-ray 2021. Aspirin intolerance (GI upset). Codeine allergy (nausea). Perimenopausal. Family history: thyroid disease (sister), osteoporosis (mother).',
    patient_summary: '48-year-old female with hypothyroidism, bilateral knee OA, and GERD. TSH 1.8, optimal on Levothyroxine. GI symptoms controlled on Omeprazole.',
    total_notes: 7,
    last_visit_at: '2025-03-25T11:00:00+00:00',
  },
];

// ── 2. Sessions (24 new rows) ─────────────────────────────────────────────────
function s(id, userId, patientId, name, date, transcript, soap) {
  return { id, user_id: userId, patient_id: patientId, note_name: name, status: 'completed',
    raw_transcript: transcript, final_note: soap,
    completed_at: `${date}T12:00:00+00:00`, created_at: `${date}T08:00:00+00:00` };
}

const SESSIONS = [
  // Alice (8)
  s(A_SESS[0], DR_SMITH, ALICE, 'Initial Cardiology Consultation', '2024-01-15',
    'Patient is a 33-year-old female presenting for initial cardiology consult. Chief complaint: elevated home BP readings. BP today 148/92, HR 78 regular. Reports occasional palpitations lasting seconds, no syncope. Echo 2021 shows MVP with trace regurgitation. Starting Lisinopril 10mg and Metoprolol 25mg BID. Follow-up 8 weeks.',
    {subjective:'33F, elevated BP, occasional brief palpitations',objective:'BP 148/92, HR 78, MVP on echo with trace MR',assessment:'Essential hypertension, mitral valve prolapse',plan:'Start Lisinopril 10mg QD, Metoprolol 25mg BID, home BP log, f/u 8 wks'}),
  s(A_SESS[1], DR_SMITH, ALICE, 'Hypertension Follow-up', '2024-03-20',
    'Eight-week follow-up. Home BP log averages 132/84 — improved on Lisinopril. No ACE cough. Palpitations once per week, reduced. Weight stable. Continue current regimen.',
    {subjective:'Improved BP on home monitoring, palpitations less frequent',objective:'BP 130/82, HR 72, no peripheral edema',assessment:'Hypertension improving, MVP stable',plan:'Continue Lisinopril 10mg, Metoprolol 25mg BID, recheck labs 3 months'}),
  s(A_SESS[2], DR_SMITH, ALICE, 'MVP Review and Echo Results', '2024-05-08',
    'Echo follow-up. Repeat echo stable MVP, trace MR, EF 62%, no progression. LV function preserved. Patient reports increased anxiety affecting sleep. Escitalopram initiated after discussion.',
    {subjective:'Echo f/u for MVP, increased anxiety affecting sleep',objective:'BP 128/80, echo EF 62% trace MR stable, no LV dilation',assessment:'MVP stable, new anxiety symptoms meeting DSM criteria',plan:'Continue cardiac meds, add Escitalopram 10mg QD, psychology referral offered, f/u 8 wks'}),
  s(A_SESS[3], DR_SMITH, ALICE, 'Anxiety Medication Check', '2024-07-22',
    'Two-month Escitalopram follow-up. Significant anxiety improvement — sleeping well, less rumination. BP maintained. Mild initial nausea resolved at 2 weeks. No other side effects. Continue current regimen.',
    {subjective:'Anxiety much improved on Escitalopram, mild nausea resolved',objective:'BP 126/78, HR 68, mood euthymic, affect appropriate',assessment:'Anxiety disorder responding well to SSRI, hypertension controlled',plan:'Continue Escitalopram 10mg, all cardiac meds unchanged, f/u 3 months'}),
  s(A_SESS[4], DR_SMITH, ALICE, 'Quarterly Medication Review', '2024-09-10',
    'Quarterly review. Patient notes mild dry cough for 6 weeks — possibly ACE-induced. BP excellent. Patient prefers to continue Lisinopril as BP is well controlled and cough is mild. BMP checked: K+ 4.1, Cr 0.9, normal.',
    {subjective:'Mild dry cough 6 weeks, BP well controlled, prefers to continue',objective:'BP 122/76, mild dry cough, K+ 4.1, Cr 0.9',assessment:'Hypertension controlled, possible ACE inhibitor cough — watchful waiting',plan:'Continue Lisinopril 10mg, monitor cough, labs recheck 3 months'}),
  s(A_SESS[5], DR_SMITH, ALICE, 'Annual Cardiac Assessment', '2024-11-05',
    'Annual assessment. ECG normal sinus rhythm, unchanged. Resting HR 66. BP excellent at 120/74. Cough has resolved. Echo repeat planned January. Anxiety in remission. All three medications well tolerated.',
    {subjective:'Annual review, cough resolved, anxiety in remission, feeling well',objective:'BP 120/74, HR 66, ECG normal sinus, no murmur change',assessment:'Hypertension excellent control, MVP stable, anxiety remission',plan:'Continue all meds, repeat echo Jan 2025, annual labs, f/u 3 months'}),
  s(A_SESS[6], DR_SMITH, ALICE, 'Echo Review and BP Check', '2025-01-30',
    'Echo reviewed: MVP unchanged, EF 64%, no progression over 18 months. Home BP averaging 118/72. TSH checked incidentally — normal. Patient feels the best she has in years. Continue all medications unchanged.',
    {subjective:'Echo reviewed, BP excellent on home monitoring, feels very well',objective:'BP 116/72, HR 64, echo EF 64% MVP unchanged',assessment:'Hypertension optimally controlled, MVP stable, anxiety stable',plan:'Continue all medications, f/u 6 months or sooner if symptoms'}),
  s(A_SESS[7], DR_SMITH, ALICE, 'Spring Wellness Visit', '2025-03-14',
    'Spring wellness. No palpitations in 4 months. BP consistently 115–125 systolic. Annual labs: CBC, BMP, lipid panel all normal. Anxiety well managed. Discussing Metoprolol dose reduction trial given excellent control.',
    {subjective:'Excellent health, no palpitations, stable anxiety, BP consistently good',objective:'BP 118/74, HR 62, all labs normal, lipid panel unremarkable',assessment:'Hypertension excellent control, MVP asymptomatic, anxiety stable',plan:'Trial Metoprolol 12.5mg reduction, continue other meds, f/u 3 months'}),

  // Bob (8)
  s(B_SESS[0], DR_SMITH, BOB, 'CAD and Diabetes Initial Workup', '2024-01-20',
    'New patient, 38M with CAD from 2020 cath showing 70% LAD stenosis, T2DM HbA1c 8.1%, hyperlipidemia. Current meds: Aspirin, Atorvastatin 40mg, Metformin 500mg BID. BP 142/88. Adding Lisinopril 5mg for cardio-renal protection. Increasing Metformin to 1000mg BID.',
    {subjective:'New patient, CAD medically managed, T2DM HbA1c 8.1%',objective:'BP 142/88, HR 76, BMI 28.4, BGL 184 mg/dL, LDL 112',assessment:'CAD medically managed, T2DM suboptimally controlled, hyperlipidemia on statin',plan:'Add Lisinopril 5mg QD, increase Metformin to 1000mg BID, target HbA1c<7.5%, f/u 6 wks'}),
  s(B_SESS[1], DR_SMITH, BOB, 'Diabetes Management Review', '2024-03-05',
    'Six-week follow-up. Metformin 1000mg well tolerated, initial GI upset resolved. HbA1c pending. Fasting BGL averaging 148 on home monitoring. BP improved to 130/82 on Lisinopril. LDL 98 — at goal on Atorvastatin. Dietary counseling referral placed.',
    {subjective:'GI upset from Metformin resolved, fasting BGL 148 avg',objective:'BP 130/82, HR 74, LDL 98, no edema, weight stable',assessment:'T2DM improving, CAD stable, hyperlipidemia at LDL goal',plan:'Continue all meds, await HbA1c result, dietary counseling, f/u 6 wks'}),
  s(B_SESS[2], DR_SMITH, BOB, 'Lipid Panel and HbA1c Review', '2024-05-15',
    'HbA1c returned 7.4 — significant improvement from 8.1. LDL 88, excellent. TG 142, HDL 42. Patient reports decreased exertional dyspnea. Mild symptoms only on stairs. Scheduling treadmill stress test.',
    {subjective:'HbA1c improved to 7.4, LDL at goal, mild exertional dyspnea on stairs',objective:'BP 128/80, HbA1c 7.4, LDL 88, TG 142, HDL 42',assessment:'T2DM improving markedly, hyperlipidemia at goal, CAD — needs stress test',plan:'Schedule treadmill stress test, continue all meds, dietary review'}),
  s(B_SESS[3], DR_SMITH, BOB, 'Post-Stress Test Consultation', '2024-07-08',
    'Treadmill stress test review. Patient achieved 8 METs, no ST changes, no angina, normal chronotropic response. Reassuring for LAD stenosis stability. BP 126/78 today. Continue medical management — no intervention indicated.',
    {subjective:'Stress test completed, no chest pain, good exercise tolerance',objective:'BP 126/78, stress test 8 METs no ST changes no arrhythmia',assessment:'CAD stable — stress test negative for ischemia, LAD medically managed',plan:'Continue all medications, repeat annual stress test, f/u 4 months'}),
  s(B_SESS[4], DR_SMITH, BOB, 'Metformin Optimization Visit', '2024-09-20',
    'Quarterly diabetes review. HbA1c 7.0 — at target. Fasting glucose averaging 122. Weight down 4 lbs since January. Foot exam normal. Microalbumin negative. Excellent progress on lifestyle modification.',
    {subjective:'HbA1c at target 7.0, weight loss 4 lbs, improved energy',objective:'BP 124/76, HbA1c 7.0, fasting BGL 122, microalbumin neg, foot exam normal',assessment:'T2DM at goal on Metformin, hyperlipidemia controlled, CAD stable',plan:'Continue all meds, annual eye exam, podiatry referral, f/u 3 months'}),
  s(B_SESS[5], DR_SMITH, BOB, 'Q4 Cardiac and Diabetes Check', '2024-11-12',
    'Q4 review. HbA1c 7.1, maintained. LDL 82. BP 122/76. No chest pain or dyspnea. Annual ECG normal sinus, no new changes. GFR 78, stable. All conditions excellently managed.',
    {subjective:'Stable, no chest pain, HbA1c maintained, no dyspnea',objective:'BP 122/76, HbA1c 7.1, LDL 82, GFR 78, ECG normal sinus',assessment:'T2DM, CAD, hyperlipidemia all well managed',plan:'Continue all meds, ophthalmology referral, f/u 3 months'}),
  s(B_SESS[6], DR_SMITH, BOB, 'Annual Cardiovascular Review', '2025-01-25',
    'Annual review. Full panel: HbA1c 6.9, TC 158, LDL 76. BP averaging 120/72 on home logs. No angina or dyspnea. Cardiology very pleased with progress since initial visit. Stress test results from July remain reassuring. ECG unchanged.',
    {subjective:'Annual review, all parameters excellent, no symptoms',objective:'BP 120/72, HbA1c 6.9, TC 158, LDL 76, ECG unchanged',assessment:'Excellent management of CAD, T2DM, hyperlipidemia — all at goal',plan:'Continue all meds, annual stress test planned April 2025, f/u 6 months'}),
  s(B_SESS[7], DR_SMITH, BOB, 'Spring Cardiac Wellness', '2025-04-02',
    'Annual stress test completed — 9 METs, no ST changes. HbA1c 7.0. Patient resumed spring cycling, 20 miles per week. BP excellent at 118/74. Remarkable progress since starting comprehensive management in Jan 2024.',
    {subjective:'Annual stress test done, cycling resumed 20mi/wk, feeling excellent',objective:'BP 118/74, HR 64, stress test 9 METs no ST changes, HbA1c 7.0',assessment:'CAD medically stable, T2DM at goal, hyperlipidemia controlled',plan:'Continue all meds, next annual review Jan 2026, f/u PRN'}),

  // Carol (8)
  s(C_SESS[0], DR_JONES, CAROL, 'Hypothyroidism Initial Consultation', '2024-01-10',
    'New patient, 45F with hypothyroidism since 2018 on Levothyroxine 50mcg. TSH last checked 2 years ago at 4.2. Reports fatigue, cold intolerance, 6 lb weight gain past year. BP 128/82. Knee discomfort bilaterally with stairs. TSH/free T4 ordered. Increasing Levothyroxine to 75mcg.',
    {subjective:'Fatigue, cold intolerance, weight gain 6 lbs, bilateral knee pain on stairs',objective:'BP 128/82, HR 68, BMI 27.3, dry skin, cool extremities',assessment:'Hypothyroidism likely underdosed on 50mcg, bilateral knee pain to investigate',plan:'Increase Levothyroxine to 75mcg, order TSH free T4, bilateral knee X-rays, f/u 6 wks'}),
  s(C_SESS[1], DR_JONES, CAROL, 'Knee Osteoarthritis Evaluation', '2024-02-28',
    'TSH returned 5.8 — Levothyroxine increased at last visit. Knee X-rays show bilateral grade II OA, medial compartment joint space narrowing. PT referral placed. Calcium+D3 started. Adding Omeprazole for GI protection with NSAIDs.',
    {subjective:'Knee pain worsening on activity, TSH elevated — Levothyroxine recently increased',objective:'Knee X-rays bilateral grade II OA medial compartments, BP 126/80',assessment:'Bilateral knee OA confirmed, hypothyroidism — TSH recheck pending',plan:'PT referral, Calcium+D3 600mg/400IU BID, Omeprazole 20mg QD, Ibuprofen 400mg PRN, recheck TSH 6 wks'}),
  s(C_SESS[2], DR_JONES, CAROL, 'GERD Management Review', '2024-04-15',
    'TSH now 2.4 on Levothyroxine 75mcg — optimal. Energy much improved. Knee PT progressing well. Heartburn 3x/week, especially post-NSAIDs. GERD diagnosis confirmed. Continue Omeprazole 20mg. Advised to take Ibuprofen with food.',
    {subjective:'Heartburn 3x/week post-NSAIDs, energy improved, knee pain reducing',objective:'BP 124/78, TSH 2.4, mild epigastric tenderness, weight stable',assessment:'GERD likely NSAID-induced, hypothyroidism optimal, OA improving',plan:'Continue Omeprazole 20mg QD, Ibuprofen with food, dietary GERD modifications, f/u 3 months'}),
  s(C_SESS[3], DR_JONES, CAROL, 'Thyroid Level Check', '2024-06-20',
    'Quarterly thyroid follow-up. TSH 2.1 — excellent control on 75mcg. Energy excellent, no cold intolerance. Heartburn well controlled. PT completed 8 sessions, knee pain improved from 7/10 to 3/10. Weight stable at 68kg.',
    {subjective:'Feeling much better, TSH stable, GERD controlled, knee pain reducing',objective:'BP 122/76, TSH 2.1, weight 68kg stable, knee ROM improved',assessment:'Hypothyroidism well controlled, GERD managed, OA improving with PT',plan:'Continue all meds unchanged, home knee exercises, 3-month f/u'}),
  s(C_SESS[4], DR_JONES, CAROL, 'Joint Pain Management Follow-up', '2024-08-05',
    'PT completed. Knee pain now 2–3/10 with activity. Using Ibuprofen once or twice weekly PRN. Morning stiffness managed with heating pad. Bone density screening discussed given perimenopausal status. DEXA scan ordered.',
    {subjective:'Knee pain 2-3/10, Ibuprofen 1-2x/wk, morning stiffness with heating pad',objective:'BP 120/74, knee exam crepitus bilateral, no effusion, good ROM',assessment:'OA well managed, hypothyroidism stable, GERD controlled',plan:'Order DEXA scan, continue supplements, PRN Ibuprofen, f/u 3 months'}),
  s(C_SESS[5], DR_JONES, CAROL, 'Annual Comprehensive Review', '2024-10-18',
    'Annual review. DEXA shows T-score -1.2, osteopenia. Ca+D3 supplementation appropriate. TSH 1.9, optimal. Lipid panel TC 198, LDL 118, HDL 58. BP 120/76. GERD controlled. Doing very well overall.',
    {subjective:'Annual review, DEXA completed, all conditions stable',objective:'BP 120/76, TSH 1.9, DEXA T-score -1.2 osteopenia, LDL 118',assessment:'Hypothyroidism optimal, OA stable, GERD controlled, osteopenia noted',plan:'Continue all meds, increase weight-bearing exercise, DEXA repeat 2 years, f/u 3 months'}),
  s(C_SESS[6], DR_JONES, CAROL, 'New Year Health Assessment', '2025-01-12',
    'New year assessment. TSH 2.0, stable. Knee pain 2/10, walking 30 min daily. GERD minimal on Omeprazole. Started yoga. BP excellent. Patient very engaged in self-management. Continue regimen unchanged.',
    {subjective:'Feeling well, yoga started, knee pain minimal, GERD controlled',objective:'BP 118/74, HR 66, TSH 2.0, weight 67kg',assessment:'All conditions stable and well managed',plan:'Continue all medications unchanged, f/u 3 months, annual labs April'}),
  s(C_SESS[7], DR_JONES, CAROL, 'Spring Wellness Visit', '2025-03-25',
    'Spring visit. Annual labs all normal. TSH 1.8. Cholesterol normal range. BP consistently excellent. Yoga 3x/week, walking daily. Knee pain 1–2/10 — best ever. Very pleased with trajectory since joining practice.',
    {subjective:'Best health in years, minimal knee pain 1-2/10, yoga routine, excellent BP',objective:'BP 116/72, TSH 1.8, labs all normal, knee pain minimal',assessment:'All conditions optimally managed — hypothyroidism, OA, GERD',plan:'Continue all meds, DEXA 2026, annual review Jan 2026, f/u PRN'}),
];

// ── 3. Visit summaries (24 new rows) ─────────────────────────────────────────
function vs(vsId, sessId, patId, docName, date, summary, recs) {
  return { id: vsId, session_id: sessId, patient_id: patId, doctor_name: docName,
    visit_date: date, summary_text: summary, recommendations: recs,
    created_at: `${date}T13:00:00+00:00` };
}

const VISIT_SUMMARIES = [
  // Alice
  vs(VS_IDS[0], A_SESS[0], ALICE, 'Dr. John Smith', '2024-01-15',
    'Initial cardiology evaluation. Hypertension confirmed BP 148/92. MVP noted on prior echo. Initiated dual antihypertensive therapy.',
    ['Start Lisinopril 10mg daily','Start Metoprolol 25mg twice daily','Daily home BP monitoring','Return in 8 weeks']),
  vs(VS_IDS[1], A_SESS[1], ALICE, 'Dr. John Smith', '2024-03-20',
    'BP improved to 130/82 on Lisinopril. Palpitations reduced. MVP stable. Continue current antihypertensive regimen.',
    ['Continue Lisinopril 10mg and Metoprolol 25mg','Maintain BP log','Labs in 3 months']),
  vs(VS_IDS[2], A_SESS[2], ALICE, 'Dr. John Smith', '2024-05-08',
    'Echo confirms MVP stable EF 62%, no progression. New anxiety symptoms. Escitalopram initiated.',
    ['Add Escitalopram 10mg daily','Continue cardiac medications','Consider psychology referral','F/u 8 weeks']),
  vs(VS_IDS[3], A_SESS[3], ALICE, 'Dr. John Smith', '2024-07-22',
    'Anxiety well controlled on Escitalopram. No cardiac concerns. BP maintained excellently.',
    ['Continue Escitalopram 10mg and all cardiac meds','Monitor mood quarterly','F/u 3 months']),
  vs(VS_IDS[4], A_SESS[4], ALICE, 'Dr. John Smith', '2024-09-10',
    'Mild ACE cough noted, patient elects to continue Lisinopril. BP excellent. Electrolytes normal.',
    ['Continue Lisinopril 10mg — monitor cough','Recheck BMP in 3 months','Continue Metoprolol and Escitalopram']),
  vs(VS_IDS[5], A_SESS[5], ALICE, 'Dr. John Smith', '2024-11-05',
    'Annual assessment. All conditions stable. Cough resolved. ECG normal. Excellent therapeutic response.',
    ['Continue all three medications','Repeat echo January 2025','Annual laboratory work','F/u 3 months']),
  vs(VS_IDS[6], A_SESS[6], ALICE, 'Dr. John Smith', '2025-01-30',
    'Echo unchanged, MVP stable EF 64%. Home BP 118/72, optimal. TSH normal. All conditions well managed.',
    ['Continue all medications unchanged','Next f/u in 6 months','Return sooner if palpitations recur']),
  vs(VS_IDS[7], A_SESS[7], ALICE, 'Dr. John Smith', '2025-03-14',
    'Spring wellness — excellent health, no palpitations, normal labs. Metoprolol dose reduction trial planned.',
    ['Trial Metoprolol dose reduction to 12.5mg','Continue Lisinopril and Escitalopram','BP check in 4 weeks','F/u 3 months']),

  // Bob
  vs(VS_IDS[8],  B_SESS[0], BOB, 'Dr. John Smith', '2024-01-20',
    'New patient with CAD, T2DM (HbA1c 8.1%), hyperlipidemia. Optimizing medical management across all three diagnoses.',
    ['Add Lisinopril 5mg','Increase Metformin to 1000mg BID','Dietary counseling referral','F/u 6 weeks']),
  vs(VS_IDS[9],  B_SESS[1], BOB, 'Dr. John Smith', '2024-03-05',
    'Metformin uptitration well tolerated. BP improving on Lisinopril. LDL at goal. HbA1c recheck pending.',
    ['Continue Metformin 1000mg BID','Await HbA1c result','Dietary counseling confirmed','Continue Lisinopril and Atorvastatin']),
  vs(VS_IDS[10], B_SESS[2], BOB, 'Dr. John Smith', '2024-05-15',
    'HbA1c improved to 7.4. Lipids at goal. Mild exertional dyspnea — scheduling stress test.',
    ['Schedule treadmill stress test','Continue all current medications','Reinforce dietary modifications']),
  vs(VS_IDS[11], B_SESS[3], BOB, 'Dr. John Smith', '2024-07-08',
    'Stress test negative — 8 METs, no ischemia. CAD medically stable. Excellent exercise capacity.',
    ['Continue medical management — no intervention needed','Annual stress test','Continue all medications','F/u 4 months']),
  vs(VS_IDS[12], B_SESS[4], BOB, 'Dr. John Smith', '2024-09-20',
    'HbA1c at goal 7.0. Weight loss 4 lbs. Microalbumin negative. Foot exam normal.',
    ['Continue all medications unchanged','Annual ophthalmology referral','Podiatry referral','F/u 3 months']),
  vs(VS_IDS[13], B_SESS[5], BOB, 'Dr. John Smith', '2024-11-12',
    'Q4 review. HbA1c 7.1, LDL 82, GFR 78. All conditions well managed. ECG stable.',
    ['Continue all meds','Ophthalmology appointment confirmed','F/u 3 months']),
  vs(VS_IDS[14], B_SESS[6], BOB, 'Dr. John Smith', '2025-01-25',
    'Annual review — HbA1c 6.9, LDL 76. Remarkable progress from HbA1c 8.1 at intake. All conditions at goal.',
    ['Continue all current medications','Annual stress test April 2025','F/u 6 months']),
  vs(VS_IDS[15], B_SESS[7], BOB, 'Dr. John Smith', '2025-04-02',
    'Annual stress test excellent — 9 METs. HbA1c 7.0. Cycling activity beneficial. All goals met.',
    ['Continue all medications unchanged','Annual review January 2026','Return sooner if chest pain or dyspnea']),

  // Carol
  vs(VS_IDS[16], C_SESS[0], CAROL, 'Dr. Sarah Jones', '2024-01-10',
    'New patient with hypothyroidism, likely underdosed. Fatigue, weight gain, cold intolerance. Knee pain bilateral. Levothyroxine increased.',
    ['Increase Levothyroxine to 75mcg','Order TSH and free T4','Bilateral knee X-rays','F/u 6 weeks']),
  vs(VS_IDS[17], C_SESS[1], CAROL, 'Dr. Sarah Jones', '2024-02-28',
    'Knee X-rays confirm bilateral grade II OA. TSH elevated, dose increase appropriate. PT referral placed.',
    ['Physical therapy referral','Start Calcium+D3 600mg/400IU BID','Start Omeprazole 20mg','Ibuprofen 400mg PRN','Recheck TSH 6 weeks']),
  vs(VS_IDS[18], C_SESS[2], CAROL, 'Dr. Sarah Jones', '2024-04-15',
    'TSH optimal at 2.4. GERD confirmed, likely NSAID-induced. Knee improving with PT.',
    ['Continue Omeprazole 20mg daily','Take Ibuprofen with food','GERD dietary modifications','F/u 3 months']),
  vs(VS_IDS[19], C_SESS[3], CAROL, 'Dr. Sarah Jones', '2024-06-20',
    'TSH 2.1, excellent control. Knee pain improved 7/10 to 3/10 after PT. GERD controlled.',
    ['Continue all medications unchanged','Home knee exercise program','3-month f/u']),
  vs(VS_IDS[20], C_SESS[4], CAROL, 'Dr. Sarah Jones', '2024-08-05',
    'Knee pain well managed at 2-3/10. PT course completed. DEXA scan ordered for bone density.',
    ['Order DEXA scan','Continue Calcium+D3 and Ibuprofen PRN','Weight-bearing exercise recommended','F/u 3 months']),
  vs(VS_IDS[21], C_SESS[5], CAROL, 'Dr. Sarah Jones', '2024-10-18',
    'Annual review. DEXA T-score -1.2 (osteopenia). All three conditions stable. Lipids normal.',
    ['Continue all medications','Increase weight-bearing exercise','DEXA repeat in 2 years','F/u 3 months']),
  vs(VS_IDS[22], C_SESS[6], CAROL, 'Dr. Sarah Jones', '2025-01-12',
    'New year assessment. TSH 2.0, knee pain minimal, GERD under control. Yoga beneficial for joint health.',
    ['Continue all medications unchanged','Annual labs April','F/u 3 months']),
  vs(VS_IDS[23], C_SESS[7], CAROL, 'Dr. Sarah Jones', '2025-03-25',
    'Spring wellness — all labs normal, TSH 1.8, BP optimal, knee pain at best ever. Excellent overall health.',
    ['Continue all medications','DEXA scan 2026','Annual review January 2026','Return PRN']),
];

// ── 4. Encounter analyses (26 rows — includes dddd and eeee) ──────────────────
function ea(eaId, sessId, dxs, allgs, meds) {
  return { id: eaId, session_id: sessId, status: 'completed',
    differential_diagnoses: dxs, extracted_allergies: allgs,
    extracted_medications: meds, created_at: new Date().toISOString() };
}

const ENCOUNTER_ANALYSES = [
  // Existing sessions
  ea(EA_IDS[0], DDDD,
    [{diagnosis:'Essential Hypertension',confidence:0.95},{diagnosis:'Mitral Valve Prolapse',confidence:0.90}],
    [{name:'Penicillin',severity:'severe'},{name:'Shellfish',severity:'moderate'}],
    [{name:'Lisinopril',dosage:'10mg'},{name:'Metoprolol',dosage:'25mg'}]),
  ea(EA_IDS[1], EEEE,
    [{diagnosis:'Hypothyroidism',confidence:0.97},{diagnosis:'GERD',confidence:0.85}],
    [{name:'Aspirin',severity:'mild'},{name:'Codeine',severity:'moderate'}],
    [{name:'Levothyroxine',dosage:'75mcg'},{name:'Omeprazole',dosage:'20mg'}]),
  // Alice new sessions
  ea(EA_IDS[2],  A_SESS[0],[{diagnosis:'Essential Hypertension',confidence:0.95},{diagnosis:'Mitral Valve Prolapse',confidence:0.88}],[{name:'Penicillin',severity:'severe'},{name:'Shellfish',severity:'moderate'}],[{name:'Lisinopril',dosage:'10mg'},{name:'Metoprolol',dosage:'25mg'}]),
  ea(EA_IDS[3],  A_SESS[1],[{diagnosis:'Essential Hypertension',confidence:0.96}],[{name:'Penicillin',severity:'severe'}],[{name:'Lisinopril',dosage:'10mg'},{name:'Metoprolol',dosage:'25mg'}]),
  ea(EA_IDS[4],  A_SESS[2],[{diagnosis:'Mitral Valve Prolapse',confidence:0.93},{diagnosis:'Anxiety Disorder',confidence:0.87}],[{name:'Penicillin',severity:'severe'},{name:'Shellfish',severity:'moderate'}],[{name:'Lisinopril',dosage:'10mg'},{name:'Metoprolol',dosage:'25mg'},{name:'Escitalopram',dosage:'10mg'}]),
  ea(EA_IDS[5],  A_SESS[3],[{diagnosis:'Anxiety Disorder',confidence:0.92},{diagnosis:'Essential Hypertension',confidence:0.95}],[{name:'Penicillin',severity:'severe'}],[{name:'Escitalopram',dosage:'10mg'},{name:'Lisinopril',dosage:'10mg'},{name:'Metoprolol',dosage:'25mg'}]),
  ea(EA_IDS[6],  A_SESS[4],[{diagnosis:'Essential Hypertension',confidence:0.96},{diagnosis:'ACE Inhibitor Cough',confidence:0.78}],[{name:'Penicillin',severity:'severe'}],[{name:'Lisinopril',dosage:'10mg'},{name:'Metoprolol',dosage:'25mg'},{name:'Escitalopram',dosage:'10mg'}]),
  ea(EA_IDS[7],  A_SESS[5],[{diagnosis:'Essential Hypertension',confidence:0.97},{diagnosis:'Mitral Valve Prolapse',confidence:0.91}],[{name:'Penicillin',severity:'severe'},{name:'Shellfish',severity:'moderate'}],[{name:'Lisinopril',dosage:'10mg'},{name:'Metoprolol',dosage:'25mg'},{name:'Escitalopram',dosage:'10mg'}]),
  ea(EA_IDS[8],  A_SESS[6],[{diagnosis:'Essential Hypertension',confidence:0.97},{diagnosis:'Mitral Valve Prolapse',confidence:0.92}],[{name:'Penicillin',severity:'severe'}],[{name:'Lisinopril',dosage:'10mg'},{name:'Metoprolol',dosage:'25mg'},{name:'Escitalopram',dosage:'10mg'}]),
  ea(EA_IDS[9],  A_SESS[7],[{diagnosis:'Essential Hypertension',confidence:0.97},{diagnosis:'Anxiety Disorder in Remission',confidence:0.89}],[{name:'Penicillin',severity:'severe'},{name:'Shellfish',severity:'moderate'}],[{name:'Lisinopril',dosage:'10mg'},{name:'Metoprolol',dosage:'12.5mg (trial)'},{name:'Escitalopram',dosage:'10mg'}]),
  // Bob new sessions
  ea(EA_IDS[10], B_SESS[0],[{diagnosis:'Coronary Artery Disease',confidence:0.97},{diagnosis:'Type 2 Diabetes Mellitus',confidence:0.96},{diagnosis:'Hyperlipidemia',confidence:0.95}],[{name:'Sulfonamides',severity:'moderate'},{name:'Latex',severity:'mild'}],[{name:'Aspirin',dosage:'81mg'},{name:'Atorvastatin',dosage:'40mg'},{name:'Metformin',dosage:'1000mg'},{name:'Lisinopril',dosage:'5mg'}]),
  ea(EA_IDS[11], B_SESS[1],[{diagnosis:'Type 2 Diabetes Mellitus',confidence:0.96},{diagnosis:'Coronary Artery Disease',confidence:0.97}],[{name:'Sulfonamides',severity:'moderate'}],[{name:'Metformin',dosage:'1000mg'},{name:'Lisinopril',dosage:'5mg'},{name:'Atorvastatin',dosage:'40mg'}]),
  ea(EA_IDS[12], B_SESS[2],[{diagnosis:'Type 2 Diabetes Mellitus',confidence:0.96},{diagnosis:'Hyperlipidemia',confidence:0.95},{diagnosis:'Coronary Artery Disease',confidence:0.97}],[{name:'Sulfonamides',severity:'moderate'},{name:'Latex',severity:'mild'}],[{name:'Metformin',dosage:'1000mg'},{name:'Atorvastatin',dosage:'40mg'},{name:'Aspirin',dosage:'81mg'}]),
  ea(EA_IDS[13], B_SESS[3],[{diagnosis:'Coronary Artery Disease',confidence:0.97},{diagnosis:'Stable Angina',confidence:0.62}],[{name:'Latex',severity:'mild'}],[{name:'Aspirin',dosage:'81mg'},{name:'Atorvastatin',dosage:'40mg'},{name:'Lisinopril',dosage:'5mg'}]),
  ea(EA_IDS[14], B_SESS[4],[{diagnosis:'Type 2 Diabetes Mellitus',confidence:0.97},{diagnosis:'Coronary Artery Disease',confidence:0.97}],[{name:'Sulfonamides',severity:'moderate'}],[{name:'Metformin',dosage:'1000mg'},{name:'Aspirin',dosage:'81mg'},{name:'Atorvastatin',dosage:'40mg'},{name:'Lisinopril',dosage:'5mg'}]),
  ea(EA_IDS[15], B_SESS[5],[{diagnosis:'Type 2 Diabetes Mellitus',confidence:0.97},{diagnosis:'Coronary Artery Disease',confidence:0.97},{diagnosis:'Hyperlipidemia',confidence:0.96}],[{name:'Sulfonamides',severity:'moderate'},{name:'Latex',severity:'mild'}],[{name:'Metformin',dosage:'1000mg'},{name:'Atorvastatin',dosage:'40mg'},{name:'Aspirin',dosage:'81mg'},{name:'Lisinopril',dosage:'5mg'}]),
  ea(EA_IDS[16], B_SESS[6],[{diagnosis:'Coronary Artery Disease',confidence:0.98},{diagnosis:'Type 2 Diabetes Mellitus',confidence:0.97},{diagnosis:'Hyperlipidemia',confidence:0.97}],[{name:'Sulfonamides',severity:'moderate'}],[{name:'Aspirin',dosage:'81mg'},{name:'Atorvastatin',dosage:'40mg'},{name:'Metformin',dosage:'1000mg'},{name:'Lisinopril',dosage:'5mg'}]),
  ea(EA_IDS[17], B_SESS[7],[{diagnosis:'Coronary Artery Disease',confidence:0.98},{diagnosis:'Type 2 Diabetes Mellitus',confidence:0.97}],[{name:'Sulfonamides',severity:'moderate'},{name:'Latex',severity:'mild'}],[{name:'Aspirin',dosage:'81mg'},{name:'Atorvastatin',dosage:'40mg'},{name:'Metformin',dosage:'1000mg'},{name:'Lisinopril',dosage:'5mg'}]),
  // Carol new sessions
  ea(EA_IDS[18], C_SESS[0],[{diagnosis:'Hypothyroidism',confidence:0.97},{diagnosis:'Bilateral Knee Pain',confidence:0.85}],[{name:'Aspirin',severity:'mild'},{name:'Codeine',severity:'moderate'}],[{name:'Levothyroxine',dosage:'75mcg'}]),
  ea(EA_IDS[19], C_SESS[1],[{diagnosis:'Bilateral Knee Osteoarthritis',confidence:0.94},{diagnosis:'Hypothyroidism',confidence:0.97}],[{name:'Aspirin',severity:'mild'},{name:'Codeine',severity:'moderate'}],[{name:'Levothyroxine',dosage:'75mcg'},{name:'Omeprazole',dosage:'20mg'},{name:'Ibuprofen',dosage:'400mg PRN'}]),
  ea(EA_IDS[20], C_SESS[2],[{diagnosis:'GERD',confidence:0.91},{diagnosis:'Hypothyroidism',confidence:0.97},{diagnosis:'Osteoarthritis',confidence:0.94}],[{name:'Aspirin',severity:'mild'},{name:'Codeine',severity:'moderate'}],[{name:'Levothyroxine',dosage:'75mcg'},{name:'Omeprazole',dosage:'20mg'},{name:'Ibuprofen',dosage:'400mg PRN'},{name:'Calcium+D3',dosage:'600mg/400IU'}]),
  ea(EA_IDS[21], C_SESS[3],[{diagnosis:'Hypothyroidism',confidence:0.98},{diagnosis:'GERD',confidence:0.91},{diagnosis:'Osteoarthritis',confidence:0.94}],[{name:'Aspirin',severity:'mild'}],[{name:'Levothyroxine',dosage:'75mcg'},{name:'Omeprazole',dosage:'20mg'},{name:'Calcium+D3',dosage:'600mg/400IU'}]),
  ea(EA_IDS[22], C_SESS[4],[{diagnosis:'Osteoarthritis',confidence:0.95},{diagnosis:'Hypothyroidism',confidence:0.98},{diagnosis:'Osteopenia',confidence:0.76}],[{name:'Aspirin',severity:'mild'},{name:'Codeine',severity:'moderate'}],[{name:'Levothyroxine',dosage:'75mcg'},{name:'Omeprazole',dosage:'20mg'},{name:'Ibuprofen',dosage:'400mg PRN'},{name:'Calcium+D3',dosage:'600mg/400IU'}]),
  ea(EA_IDS[23], C_SESS[5],[{diagnosis:'Osteopenia',confidence:0.92},{diagnosis:'Hypothyroidism',confidence:0.98},{diagnosis:'GERD',confidence:0.91}],[{name:'Aspirin',severity:'mild'},{name:'Codeine',severity:'moderate'}],[{name:'Levothyroxine',dosage:'75mcg'},{name:'Omeprazole',dosage:'20mg'},{name:'Calcium+D3',dosage:'600mg/400IU'},{name:'Ibuprofen',dosage:'400mg PRN'}]),
  ea(EA_IDS[24], C_SESS[6],[{diagnosis:'Hypothyroidism',confidence:0.98},{diagnosis:'Osteoarthritis',confidence:0.95},{diagnosis:'GERD',confidence:0.91}],[{name:'Aspirin',severity:'mild'}],[{name:'Levothyroxine',dosage:'75mcg'},{name:'Omeprazole',dosage:'20mg'},{name:'Calcium+D3',dosage:'600mg/400IU'}]),
  ea(EA_IDS[25], C_SESS[7],[{diagnosis:'Hypothyroidism',confidence:0.98},{diagnosis:'Osteoarthritis',confidence:0.95},{diagnosis:'GERD',confidence:0.92}],[{name:'Aspirin',severity:'mild'},{name:'Codeine',severity:'moderate'}],[{name:'Levothyroxine',dosage:'75mcg'},{name:'Omeprazole',dosage:'20mg'},{name:'Calcium+D3',dosage:'600mg/400IU'},{name:'Ibuprofen',dosage:'400mg PRN'}]),
];

// ── 5. Patient users (Bob + Carol) ───────────────────────────────────────────
const PATIENT_USERS = [
  { id: BOB_PU,   email: 'bob@example.com',   password_hash: SEED_PW, full_name: 'Bob Williams',
    signup_method: 'email', status: 'active', is_verified: true,
    created_at: '2024-01-05T10:00:00+00:00', updated_at: '2024-01-05T10:00:00+00:00' },
  { id: CAROL_PU, email: 'carol@example.com', password_hash: SEED_PW, full_name: 'Carol Davis',
    signup_method: 'email', status: 'active', is_verified: true,
    created_at: '2024-01-06T10:00:00+00:00', updated_at: '2024-01-06T10:00:00+00:00' },
];

// ── 6. Patient doctor links (Bob + Carol) ────────────────────────────────────
const DOCTOR_LINKS = [
  { id: 'b0b1d0c0-b0b1-b0b1-b0b1-b0b1d0c00001', patient_user_id: BOB_PU,
    patient_record_id: BOB, doctor_id: DR_SMITH,
    status: 'active', linked_via: 'manual',
    linked_at: '2024-01-20T08:00:00+00:00', created_at: '2024-01-20T08:00:00+00:00' },
  { id: 'ca40d0c0-ca40-ca40-ca40-ca40d0c00001', patient_user_id: CAROL_PU,
    patient_record_id: CAROL, doctor_id: DR_JONES,
    status: 'active', linked_via: 'manual',
    linked_at: '2024-01-10T08:00:00+00:00', created_at: '2024-01-10T08:00:00+00:00' },
];

// ── 7. Patient medications (11 rows) ─────────────────────────────────────────
const MEDICATIONS = [
  // Alice (3)
  { id: PM_IDS[0],  patient_user_id: ALICE_PU, name: 'Lisinopril 10mg',    notes: 'Once daily for blood pressure and cardiac protection. Take in the morning.', is_active: true, created_at: '2024-01-15T12:00:00+00:00', updated_at: '2024-01-15T12:00:00+00:00' },
  { id: PM_IDS[1],  patient_user_id: ALICE_PU, name: 'Metoprolol 25mg',    notes: 'Twice daily for heart rate control and MVP management. Do not stop abruptly.', is_active: true, created_at: '2024-01-15T12:00:00+00:00', updated_at: '2024-01-15T12:00:00+00:00' },
  { id: PM_IDS[2],  patient_user_id: ALICE_PU, name: 'Escitalopram 10mg',  notes: 'Once daily for anxiety disorder. Take consistently, effects build over 2-4 weeks.', is_active: true, created_at: '2024-05-08T12:00:00+00:00', updated_at: '2024-05-08T12:00:00+00:00' },
  // Bob (4)
  { id: PM_IDS[3],  patient_user_id: BOB_PU,   name: 'Aspirin 81mg',       notes: 'Once daily for cardiovascular protection in CAD. Take with food.', is_active: true, created_at: '2024-01-20T12:00:00+00:00', updated_at: '2024-01-20T12:00:00+00:00' },
  { id: PM_IDS[4],  patient_user_id: BOB_PU,   name: 'Atorvastatin 40mg',  notes: 'Once nightly for cholesterol management. Take at bedtime for best effect.', is_active: true, created_at: '2024-01-20T12:00:00+00:00', updated_at: '2024-01-20T12:00:00+00:00' },
  { id: PM_IDS[5],  patient_user_id: BOB_PU,   name: 'Metformin 1000mg',   notes: 'Twice daily with meals for Type 2 diabetes. Reduces GI side effects when taken with food.', is_active: true, created_at: '2024-01-20T12:00:00+00:00', updated_at: '2024-01-20T12:00:00+00:00' },
  { id: PM_IDS[6],  patient_user_id: BOB_PU,   name: 'Lisinopril 5mg',     notes: 'Once daily for blood pressure and kidney protection in diabetes.', is_active: true, created_at: '2024-01-20T12:00:00+00:00', updated_at: '2024-01-20T12:00:00+00:00' },
  // Carol (4)
  { id: PM_IDS[7],  patient_user_id: CAROL_PU, name: 'Levothyroxine 75mcg',    notes: 'Once daily on empty stomach for hypothyroidism. Take 30-60 min before breakfast.', is_active: true, created_at: '2024-01-10T12:00:00+00:00', updated_at: '2024-01-10T12:00:00+00:00' },
  { id: PM_IDS[8],  patient_user_id: CAROL_PU, name: 'Omeprazole 20mg',        notes: 'Once daily before breakfast for GERD. Reduces stomach acid production.', is_active: true, created_at: '2024-02-28T12:00:00+00:00', updated_at: '2024-02-28T12:00:00+00:00' },
  { id: PM_IDS[9],  patient_user_id: CAROL_PU, name: 'Calcium + Vitamin D3 600mg/400IU', notes: 'Twice daily with meals for bone health. Important for osteopenia prevention.', is_active: true, created_at: '2024-02-28T12:00:00+00:00', updated_at: '2024-02-28T12:00:00+00:00' },
  { id: PM_IDS[10], patient_user_id: CAROL_PU, name: 'Ibuprofen 400mg',         notes: 'As needed for knee pain. Always take with food. Maximum 3 times daily.', is_active: true, created_at: '2024-02-28T12:00:00+00:00', updated_at: '2024-02-28T12:00:00+00:00' },
];

// ── 8. Patient allergies (6 rows) ────────────────────────────────────────────
const ALLERGIES = [
  // Alice (2)
  { id: PA_IDS[0], patient_user_id: ALICE_PU, name: 'Penicillin',  severity: 'severe',   reaction: 'Anaphylaxis — requires immediate epinephrine. Carry EpiPen.',     is_active: true, created_at: '2024-01-15T12:00:00+00:00', updated_at: '2024-01-15T12:00:00+00:00' },
  { id: PA_IDS[1], patient_user_id: ALICE_PU, name: 'Shellfish',   severity: 'moderate', reaction: 'Hives and urticaria within 30 minutes of ingestion.',              is_active: true, created_at: '2024-01-15T12:00:00+00:00', updated_at: '2024-01-15T12:00:00+00:00' },
  // Bob (2)
  { id: PA_IDS[2], patient_user_id: BOB_PU,   name: 'Sulfonamides',severity: 'moderate', reaction: 'Generalized maculopapular rash appearing within 24-48 hours.',      is_active: true, created_at: '2024-01-20T12:00:00+00:00', updated_at: '2024-01-20T12:00:00+00:00' },
  { id: PA_IDS[3], patient_user_id: BOB_PU,   name: 'Latex',       severity: 'mild',     reaction: 'Contact dermatitis and localized redness with latex exposure.',      is_active: true, created_at: '2024-01-20T12:00:00+00:00', updated_at: '2024-01-20T12:00:00+00:00' },
  // Carol (2)
  { id: PA_IDS[4], patient_user_id: CAROL_PU, name: 'Aspirin',     severity: 'mild',     reaction: 'GI upset, nausea, and stomach pain. Avoid all aspirin-containing products.', is_active: true, created_at: '2024-01-10T12:00:00+00:00', updated_at: '2024-01-10T12:00:00+00:00' },
  { id: PA_IDS[5], patient_user_id: CAROL_PU, name: 'Codeine',     severity: 'moderate', reaction: 'Significant nausea and vomiting. Avoid all opioids without specialist review.', is_active: true, created_at: '2024-01-10T12:00:00+00:00', updated_at: '2024-01-10T12:00:00+00:00' },
];

// ── 9. Patient notes (21 rows) ───────────────────────────────────────────────
function note(id, puId, date, dur, title, transcript, summary) {
  const wc = transcript.split(/\s+/).length;
  return { id, patient_user_id: puId, duration_seconds: dur, status: 'completed',
    progress: 100, title, raw_transcript: transcript, summary, language: 'en',
    word_count: wc, created_at: `${date}T09:00:00+00:00`, updated_at: `${date}T09:05:00+00:00` };
}

const NOTES = [
  // Alice (7)
  note(PN_IDS[0],  ALICE_PU, '2024-02-10', 180, 'Blood Pressure Log Review',
    'Reviewing my blood pressure log from the past three weeks. Most readings are in the 128 to 135 systolic range which feels better than before I started the medication. Had a couple of higher readings around 145 when I was stressed about a work presentation. Dr Smith said stress can temporarily raise blood pressure so I am trying breathing exercises. Going to continue logging daily and bring the chart to my next appointment.',
    'Home BP readings averaging 128-135 systolic, with stress-related spikes to 145. Implementing breathing exercises for stress management. Continuing daily BP log for next appointment.'),
  note(PN_IDS[1],  ALICE_PU, '2024-04-05', 240, 'Palpitation Episode Recording',
    'Had a brief palpitation episode this afternoon around 3pm. Lasted maybe 10 seconds, felt like a fluttering in my chest. I was sitting at my desk, not exerting myself. No chest pain, no dizziness, no shortness of breath. It resolved on its own. This is the third time this month. I know Dr Smith said the MVP can cause these but I want to mention it at my next visit. Took my Metoprolol on time this morning.',
    'Brief 10-second palpitation episode at rest, third occurrence this month. No associated chest pain, dizziness, or dyspnea. Resolved spontaneously. MVP-related, to discuss at next cardiology visit.'),
  note(PN_IDS[2],  ALICE_PU, '2024-06-15', 210, 'Anxiety Symptoms Update',
    'Two months on Escitalopram and I feel significantly better. Sleep has improved a lot — falling asleep faster and not waking up at 3am with anxious thoughts. The constant worry about my heart condition has reduced. I still have moments of anxiety but they are manageable now. No major side effects except mild headache in the first week which resolved. Planning to continue the medication as prescribed.',
    'Two months on Escitalopram with significant improvement. Sleep quality improved, reduced health anxiety about cardiac condition. Mild headache resolved in week one. Continuing as prescribed.'),
  note(PN_IDS[3],  ALICE_PU, '2024-08-20', 155, 'Medication Side Effects Note',
    'Noticing a dry tickly cough that has been present for about 6 weeks. It is worse in the morning and at night. No mucus, just a persistent irritating tickle. Researching online and it seems this can be a side effect of Lisinopril. Going to mention this to Dr Smith at my September appointment. Not severe enough to stop the medication but definitely bothersome.',
    'Dry tickly cough for 6 weeks, worse morning and evening. Suspected ACE inhibitor (Lisinopril) side effect. Manageable but bothersome. To discuss with Dr. Smith at September appointment.'),
  note(PN_IDS[4],  ALICE_PU, '2024-12-28', 300, 'Annual Health Goals',
    'Reflecting on this year and setting health goals for 2025. This year I started Escitalopram and my anxiety is so much better. Blood pressure is well controlled. The dry cough resolved which was a relief. Goals for next year: keep BP under 125 systolic consistently, continue anxiety management, try to reduce stress at work, eat less sodium, and exercise three times per week. Also want to follow up on the echo results in January.',
    'Year-end reflection on 2024 health progress. BP well controlled, anxiety improved on Escitalopram, cough resolved. 2025 goals: consistent BP <125, exercise 3x/week, reduce sodium intake, follow up on January echo.'),
  note(PN_IDS[5],  ALICE_PU, '2025-02-05', 195, 'Echo Results Review',
    'Got the echo results back and Dr Smith says everything is stable. MVP unchanged with trace regurgitation, EF is 64 percent which is good. No progression over the last 18 months. Really relieved to hear this. The MVP is not getting worse which is what I was worried about. Anxiety has been much better since I stopped focusing on worst-case scenarios. Next echo will be in about a year.',
    'Echo results: MVP stable, EF 64%, trace MR, no progression over 18 months. Reassuring results reducing health anxiety. Next echo in approximately 12 months.'),
  note(PN_IDS[6],  ALICE_PU, '2025-04-10', 220, 'Spring Health Summary',
    'Spring check-in note. Feeling great overall. Blood pressure readings this week were 115, 118, 120, 116 — all excellent. No palpitations in about four months now. Anxiety is well managed with the Escitalopram. Started walking 30 minutes after dinner three times a week which helps with both blood pressure and anxiety. Dr Smith is considering reducing my Metoprolol dose which feels like a positive milestone.',
    'Spring summary: BP readings 115-120, no palpitations in 4 months, anxiety well managed. Started regular evening walks. Metoprolol dose reduction being considered as positive health milestone.'),

  // Bob (7)
  note(PN_IDS[7],  BOB_PU, '2024-02-01', 165, 'Post-Appointment Notes',
    'Just got back from my first appointment with Dr Smith. Lots to take in. He increased my Metformin to 1000 mg twice daily and added Lisinopril 5mg for my kidneys and heart. My HbA1c was 8.1 which is higher than I realized. The goal is to get it under 7.5. Need to be more careful with my diet, especially cutting back on refined carbs and sugar. Going to buy a home blood glucose monitor this week.',
    'Post-appointment: HbA1c 8.1%, target <7.5%. Metformin increased to 1000mg BID, Lisinopril 5mg added. Diet modification needed, particularly reducing refined carbohydrates. Purchasing home glucose monitor.'),
  note(PN_IDS[8],  BOB_PU, '2024-04-20', 285, 'Diabetes Food Journal Summary',
    'Three months into tracking my food and blood sugar. Biggest discovery is that white rice and bread spike my glucose more than anything else. Switched to brown rice and whole grain bread two weeks ago and my fasting numbers have come down from around 165 to 135. Also cutting out sugary drinks completely. Started walking 20 minutes after dinner which I read helps with post-meal glucose. Feeling more in control of my diabetes management.',
    'Three-month food diary summary: identified white rice and bread as major glucose spikes. Switched to whole grains, eliminated sugary drinks. Post-dinner walking added. Fasting glucose improved from 165 to 135 mg/dL.'),
  note(PN_IDS[9],  BOB_PU, '2024-06-25', 200, 'Stress Test Preparation',
    'Stress test scheduled for July 8th. A bit nervous about it. Dr Smith explained they will monitor my heart while I walk on a treadmill that gradually gets faster and steeper. They are looking for any signs that my heart is not getting enough blood during exercise. Given my LAD stenosis I understand why this is important. Going to avoid caffeine the day before as instructed. Hoping for good results.',
    'Treadmill stress test scheduled July 8th. Anxiety about procedure managed with education from Dr. Smith. Avoiding caffeine day prior as instructed. Purpose: assess for exercise-induced ischemia related to 70% LAD stenosis.'),
  note(PN_IDS[10], BOB_PU, '2024-09-01', 175, 'Medication Adherence Tracking',
    'Reviewing my medication adherence for the past month. Taking all four medications consistently — aspirin, Atorvastatin at night, Metformin with breakfast and dinner, Lisinopril in the morning. Set phone reminders and it has been working well. HbA1c down to 7.0 at the last check which is really encouraging. Blood pressure averaging 122 over 74. The lifestyle changes are making a real difference.',
    'One-month medication adherence review: 100% compliance using phone reminders. HbA1c at 7.0% (goal achieved), BP averaging 122/74. Lifestyle changes demonstrably effective.'),
  note(PN_IDS[11], BOB_PU, '2024-11-28', 260, 'Exercise Progress Note',
    'Exercise update. Started cycling in September and have built up to 15 miles per week. Heart rate stays around 120 to 130 during rides which feels comfortable. No chest pain or unusual shortness of breath. The stress test results from July gave me confidence to exercise more. Also doing a 20 minute walk most evenings. Weight is down 7 pounds since January. Dr Smith said the exercise is helping my heart health and blood sugar control.',
    'Exercise progress: cycling 15 miles/week, evening walks 20 minutes daily. HR 120-130 during exercise, no chest pain. Weight loss 7 lbs since January. Improved by stress test clearance. Benefits for cardiac health and glycemic control.'),
  note(PN_IDS[12], BOB_PU, '2025-01-05', 210, 'New Year Health Goals 2025',
    'Health goals for 2025. Last year was transformative for my health. HbA1c went from 8.1 to 6.9, started exercising regularly, lost 7 pounds, and my stress test was negative. For 2025 I want to get to cycling 25 miles per week, maintain HbA1c under 7.0, lose another 5 pounds, and have another clean stress test. Also want to finally book that ophthalmology appointment for diabetic eye screening.',
    '2025 health goals: increase cycling to 25 miles/week, maintain HbA1c <7.0%, lose additional 5 lbs, book ophthalmology appointment for diabetic screening. Building on strong 2024 progress.'),

  // Carol (7)
  note(PN_IDS[13], CAROL_PU, '2024-02-15', 240, 'Knee Pain Daily Diary',
    'Keeping track of my knee pain this week. Monday was bad — went up stairs at work and had sharp pain in both knees, maybe a 7 out of 10. Used the elevator after that. Tuesday and Wednesday were better, more of an ache, 4 out of 10. Thursday took an Ibuprofen which helped a lot, got down to a 2. The worst is mornings when everything is stiff. Heating pad helps. Looking forward to starting physical therapy next week.',
    'Knee pain diary: stairs trigger worst pain (7/10), improving through week (4/10). Ibuprofen effective (reduces to 2/10). Morning stiffness main complaint, managed with heating pad. Physical therapy starting next week.'),
  note(PN_IDS[14], CAROL_PU, '2024-04-25', 270, 'Physical Therapy Progress',
    'Finished my fourth week of PT out of eight. The exercises are really helping. Doing quad strengthening, hip abductor exercises, and stationary bike for 15 minutes each session. Pain has gone from a consistent 7 out of 10 to about 3 to 4 out of 10 during activities. The PT said my quad muscles were very weak which was making my knees work harder. Also learned about proper body mechanics for going up and down stairs.',
    'Week 4 of 8 PT sessions: significant improvement from 7/10 to 3-4/10 pain. Quad strengthening and hip abductor exercises most beneficial. Identified weak quads as contributing factor. Learning proper stair mechanics.'),
  note(PN_IDS[15], CAROL_PU, '2024-07-08', 185, 'GERD Trigger Foods',
    'Tracking my GERD triggers after Dr Jones confirmed the diagnosis. Worst offenders so far are: coffee (immediate heartburn), tomato sauce (heartburn 30 minutes later), spicy food, and chocolate. Having a big meal less than 3 hours before bed is also a problem. Switched to decaf coffee which helps. Taking Omeprazole 30 minutes before breakfast every morning. Heartburn is down from three times per week to maybe once every 10 days now.',
    'GERD trigger identification: coffee, tomato sauce, spicy food, chocolate, late large meals. Switched to decaf coffee. Omeprazole compliance improved. Heartburn frequency reduced from 3x/week to once per 10 days.'),
  note(PN_IDS[16], CAROL_PU, '2024-09-15', 155, 'Thyroid Medication Timing',
    'Reminder to myself about Levothyroxine timing. Dr Jones emphasized taking it on an empty stomach, 30 to 60 minutes before breakfast. I had been sometimes taking it with breakfast and my TSH was 5.8. Now taking it as soon as I wake up, then waiting an hour before eating. TSH at last check was 2.1 which is much better. Also important not to take calcium supplements within 4 hours as they can reduce absorption.',
    'Levothyroxine timing optimization: taking on empty stomach 30-60 min before breakfast after poor TSH on 5.8 with food. TSH improved to 2.1. Note: calcium supplements must be separated by 4+ hours to avoid absorption interference.'),
  note(PN_IDS[17], CAROL_PU, '2024-11-01', 195, 'DEXA Scan Questions',
    'Preparing questions for Dr Jones before the DEXA scan. What does T-score mean and what is normal? What is the difference between osteopenia and osteoporosis? Will my calcium supplements help? Should I be doing more weight-bearing exercise? Can Ibuprofen affect my bones? Also wondering if my perimenopausal status affects bone density. Going to write these all down and bring them to the appointment.',
    'Pre-DEXA appointment preparation. Questions compiled: T-score interpretation, osteopenia vs osteoporosis distinction, supplement efficacy, exercise recommendations, NSAID bone effects, perimenopause impact on bone density.'),
  note(PN_IDS[18], CAROL_PU, '2025-02-20', 230, 'Yoga and Joint Health',
    'Been doing yoga three times a week for 6 weeks now. My knees are responding really well. Morning stiffness has reduced significantly — what used to take 20 minutes of moving around is now gone in about 5 minutes. The balance and flexibility exercises are particularly helpful. Pain is down to a 1 to 2 out of 10 most days. I only take Ibuprofen once or twice a month now versus once or twice a week before. Very happy with the progress.',
    '6 weeks of yoga 3x/week: significant improvement in knee function. Morning stiffness reduced from 20 minutes to 5 minutes. Pain 1-2/10 most days (from 7/10 at baseline). Ibuprofen use reduced from 1-2x/week to 1-2x/month.'),
  note(PN_IDS[19], CAROL_PU, '2025-04-15', 210, 'Spring Wellness Summary',
    'Spring wellness check. TSH 1.8 — optimal. Knee pain is the best it has ever been, typically 1 out of 10 or nothing at all. No heartburn in the past two weeks on Omeprazole. Walking 45 minutes daily and yoga three times a week. Energy levels are excellent compared to when I first saw Dr Jones with fatigue and cold intolerance. Annual labs all came back normal last month. Feeling the best I have in years.',
    'Spring summary: TSH 1.8, knee pain minimal (1/10), no heartburn in 2 weeks. Walking 45 min daily, yoga 3x/week. All annual labs normal. Energy levels excellent compared to baseline fatigue at initial presentation.'),
];

// ── 10. Chat conversations (12 rows) ─────────────────────────────────────────
function conv(id, puId, mode, title, msgCount, lastMsgAt, createdAt) {
  return { id, patient_user_id: puId, mode, title, status: 'active',
    message_count: msgCount, last_message_at: lastMsgAt,
    context_summary_ids: [], created_at: createdAt, updated_at: lastMsgAt };
}

const CONVERSATIONS = [
  // Alice (4)
  conv(CV_IDS[0],  ALICE_PU, 'personalized', 'Understanding My Heart Condition',    8, '2024-02-21T14:30:00+00:00', '2024-02-20T10:00:00+00:00'),
  conv(CV_IDS[1],  ALICE_PU, 'personalized', 'Managing Blood Pressure at Home',     7, '2024-06-11T11:15:00+00:00', '2024-06-10T09:00:00+00:00'),
  conv(CV_IDS[2],  ALICE_PU, 'general',      'Anxiety and Heart Health',             8, '2024-10-06T16:00:00+00:00', '2024-10-05T13:00:00+00:00'),
  conv(CV_IDS[3],  ALICE_PU, 'personalized', 'My Medications Explained',             7, '2025-02-16T10:45:00+00:00', '2025-02-15T08:00:00+00:00'),
  // Bob (4)
  conv(CV_IDS[4],  BOB_PU,   'personalized', 'Living With Coronary Artery Disease', 8, '2024-02-16T15:00:00+00:00', '2024-02-15T09:00:00+00:00'),
  conv(CV_IDS[5],  BOB_PU,   'personalized', 'Diabetes Management Tips',             8, '2024-05-21T12:30:00+00:00', '2024-05-20T08:00:00+00:00'),
  conv(CV_IDS[6],  BOB_PU,   'general',      'Heart-Healthy Diet Guidance',          7, '2024-09-11T17:00:00+00:00', '2024-09-10T14:00:00+00:00'),
  conv(CV_IDS[7],  BOB_PU,   'personalized', 'Exercise After CAD Diagnosis',         8, '2025-03-06T11:00:00+00:00', '2025-03-05T09:00:00+00:00'),
  // Carol (4)
  conv(CV_IDS[8],  CAROL_PU, 'personalized', 'Managing Knee Osteoarthritis',         8, '2024-03-11T14:00:00+00:00', '2024-03-10T10:00:00+00:00'),
  conv(CV_IDS[9],  CAROL_PU, 'personalized', 'Hypothyroidism and Energy Levels',    7, '2024-07-06T16:30:00+00:00', '2024-07-05T11:00:00+00:00'),
  conv(CV_IDS[10], CAROL_PU, 'general',      'GERD Diet and Lifestyle',              8, '2024-11-16T13:00:00+00:00', '2024-11-15T10:00:00+00:00'),
  conv(CV_IDS[11], CAROL_PU, 'personalized', 'Bone Health and Calcium Supplements', 7, '2025-01-21T15:00:00+00:00', '2025-01-20T09:00:00+00:00'),
];

// ── 11. Chat messages ─────────────────────────────────────────────────────────
let msgCounter = 0;
function msgId() {
  msgCounter++;
  return `ff${String(msgCounter).padStart(6,'0')}-ff00-ff00-ff00-ff000000ff00`;
}
function msg(convId, role, content, ts) {
  return { id: msgId(), conversation_id: convId, role, content, created_at: ts };
}

const MESSAGES = [
  // CV_IDS[0] — Alice: Understanding My Heart Condition (8 msgs)
  msg(CV_IDS[0],'user',      'Hi, I was recently told I have something called mitral valve prolapse. Can you help me understand what that means?','2024-02-20T10:00:00+00:00'),
  msg(CV_IDS[0],'assistant', 'Mitral valve prolapse (MVP) means one or both leaflets of your mitral valve bulge slightly back into the left atrium when your heart beats. Most people with MVP live completely normal, healthy lives. In your case, Dr. Smith found trace regurgitation — a very small amount of blood leaking back — which is common and generally not concerning. The main thing to watch is whether it progresses over time, which is why annual echos are recommended.','2024-02-20T10:02:00+00:00'),
  msg(CV_IDS[0],'user',      'Is the fluttering I feel in my chest related to MVP? It happens a few times a week.','2024-02-20T10:05:00+00:00'),
  msg(CV_IDS[0],'assistant', 'Yes, those palpitations are very commonly associated with MVP. The valve anatomy can trigger extra heartbeats or brief arrhythmias that feel like a flutter or skip. They are usually harmless, especially when they last only seconds and happen without chest pain, dizziness, or fainting — which matches what you have described. Your Metoprolol helps reduce their frequency. Always let Dr. Smith know if they become more frequent or prolonged.','2024-02-20T10:08:00+00:00'),
  msg(CV_IDS[0],'user',      'Do I need to restrict any activities because of MVP?','2024-02-20T10:15:00+00:00'),
  msg(CV_IDS[0],'assistant', 'For mild MVP with trace regurgitation like yours, most normal and recreational activities are perfectly fine. Walking, swimming, yoga, cycling — all appropriate. High-intensity competitive sports would be assessed case-by-case with Dr. Smith, but there are no restrictions for typical day-to-day activities. Staying well hydrated is especially important for MVP patients, as dehydration can temporarily worsen palpitations.','2024-02-20T10:18:00+00:00'),
  msg(CV_IDS[0],'user',      'Should I be worried that MVP will get worse over time?','2024-02-21T14:25:00+00:00'),
  msg(CV_IDS[0],'assistant', 'The majority of MVP cases remain stable for decades. Your echo has been stable for 18 months with no progression, which is a very reassuring sign. Dr. Smith will monitor you with periodic echocardiograms to track any changes. The small percentage of cases that do progress slowly are caught early through this monitoring. Your current regimen — Lisinopril and Metoprolol — is also protective. There is every reason for optimism here.','2024-02-21T14:30:00+00:00'),

  // CV_IDS[1] — Alice: Managing Blood Pressure at Home (7 msgs)
  msg(CV_IDS[1],'user',      'What is the best way to measure blood pressure at home accurately? I want to make sure I am doing it right.','2024-06-10T09:00:00+00:00'),
  msg(CV_IDS[1],'assistant', 'For accurate home BP readings: sit quietly for 5 minutes before measuring, feet flat on the floor, back supported. Place the cuff on your upper arm at heart level. Take two readings 1-2 minutes apart and record the average. Avoid caffeine, exercise, or smoking 30 minutes beforehand. Measure at the same time each day — morning before medications is ideal. A validated upper-arm automatic cuff is more reliable than wrist devices.','2024-06-10T09:03:00+00:00'),
  msg(CV_IDS[1],'user',      'My readings are usually higher in the morning than in the evening. Is that normal?','2024-06-10T09:10:00+00:00'),
  msg(CV_IDS[1],'assistant', 'Yes, that is completely normal and expected. Blood pressure follows a circadian rhythm — it rises in the morning as cortisol and activity increase, peaks in the late morning, then typically drops in the afternoon and evening. This morning surge is actually why your Lisinopril is taken in the morning — to blunt it. What matters most to Dr. Smith is the trend over time and the average values, not any single high reading.','2024-06-10T09:13:00+00:00'),
  msg(CV_IDS[1],'user',      'My reading was 148 yesterday after an argument at work. Should I be concerned?','2024-06-10T09:20:00+00:00'),
  msg(CV_IDS[1],'assistant', 'A single elevated reading of 148 after a stressful event is not concerning on its own — stress triggers a temporary surge in adrenaline that raises BP. This is normal physiology. What matters is your resting baseline over many readings. If you consistently see readings above 140/90 at rest on multiple occasions, that would warrant a call to Dr. Smith. Your stress observations are actually useful data — note the context in your log so the pattern is clear.','2024-06-11T11:10:00+00:00'),
  msg(CV_IDS[1],'user',      'Are there lifestyle changes that can help lower my blood pressure alongside the medication?','2024-06-11T11:15:00+00:00'),
  msg(CV_IDS[1],'assistant', 'Absolutely. The DASH diet — high in fruits, vegetables, whole grains, low-fat dairy — can reduce systolic BP by 8-14 mmHg. Reducing sodium to under 2,300mg daily is very effective. Regular aerobic exercise (30 minutes, 5 days a week) adds another 5-8 mmHg reduction. Limiting alcohol, maintaining healthy weight, and stress management (breathing exercises, meditation) all contribute. These work synergistically with your Lisinopril and Metoprolol for the best control.','2024-06-11T11:15:00+00:00'),

  // CV_IDS[2] — Alice: Anxiety and Heart Health (8 msgs)
  msg(CV_IDS[2],'user',      'I have anxiety and I also have a heart condition. Sometimes I cannot tell if my racing heart is anxiety or a cardiac symptom. How do I know the difference?','2024-10-05T13:00:00+00:00'),
  msg(CV_IDS[2],'assistant', 'This is a very common and genuinely difficult challenge. Both can cause racing heart, chest tightness, and breathlessness. Key distinguishing features: anxiety-related palpitations often come with worry, a trigger, or during stress, and resolve with relaxation. Cardiac symptoms more often appear with exertion, are accompanied by dizziness or actual chest pain that radiates, or occur at rest without an emotional trigger. Since you have a known cardiac history, always err on the side of mentioning new or different symptoms to Dr. Smith.','2024-10-05T13:03:00+00:00'),
  msg(CV_IDS[2],'user',      'Does anxiety actually harm the heart physically, or is it just uncomfortable?','2024-10-05T13:10:00+00:00'),
  msg(CV_IDS[2],'assistant', 'Chronic untreated anxiety does have real physiological effects on the heart. Persistent stress hormones (cortisol, adrenaline) can raise heart rate and blood pressure over time, increase inflammation, and contribute to arterial stiffness. Short-term anxiety episodes are generally harmless but very unpleasant. This is actually one reason why treating your anxiety with Escitalopram is cardioprotective as well as quality-of-life improving. Well-managed anxiety = better heart health outcomes.','2024-10-05T13:14:00+00:00'),
  msg(CV_IDS[2],'user',      'Are there techniques I can use in the moment when I feel anxious and my heart is racing?','2024-10-05T13:25:00+00:00'),
  msg(CV_IDS[2],'assistant', 'Yes. Box breathing is highly effective: inhale for 4 counts, hold for 4, exhale for 4, hold for 4 — repeat 4 times. This activates the parasympathetic nervous system and physically slows the heart rate. Cold water on the face (diving reflex) also quickly reduces heart rate. Progressive muscle relaxation and grounding techniques (5-4-3-2-1 senses) help break the anxiety cycle. These complement your Escitalopram well for acute episodes.','2024-10-05T13:28:00+00:00'),
  msg(CV_IDS[2],'user',      'My Escitalopram seems to be working well. How long will I need to take it?','2024-10-06T15:55:00+00:00'),
  msg(CV_IDS[2],'assistant', 'That is great to hear. For anxiety disorders, guidelines typically recommend continuing medication for at least 12 months after achieving good response, as this significantly reduces relapse risk. After that, the decision to taper is made with your prescribing doctor based on how you feel, your life circumstances, and symptom stability. Many people continue longer-term if the benefits are clear and side effects minimal — which seems to be your situation. Never stop Escitalopram abruptly; always taper slowly with medical guidance.','2024-10-06T16:00:00+00:00'),

  // CV_IDS[3] — Alice: My Medications Explained (7 msgs)
  msg(CV_IDS[3],'user',      'Can you explain what Lisinopril does and why I am taking it?','2025-02-15T08:00:00+00:00'),
  msg(CV_IDS[3],'assistant', 'Lisinopril is an ACE inhibitor — it blocks an enzyme that makes angiotensin II, a hormone that constricts blood vessels. By blocking this, it relaxes blood vessel walls, reducing the pressure your heart pumps against. For you, it addresses hypertension directly and also provides some protective benefit for your mitral valve by reducing the workload on your heart. It is taken once daily in the morning and works continuously throughout the day.','2025-02-15T08:03:00+00:00'),
  msg(CV_IDS[3],'user',      'What about Metoprolol? I know it is a beta blocker but what does that actually mean?','2025-02-15T08:10:00+00:00'),
  msg(CV_IDS[3],'assistant', 'Beta blockers work by blocking the effects of adrenaline (epinephrine) on beta receptors in your heart. This slows your heart rate and reduces the force of contraction — both of which lower blood pressure. For your MVP specifically, Metoprolol also reduces the likelihood of palpitations and arrhythmias because it steadies the electrical conduction. An important note: never stop Metoprolol suddenly — always taper under Dr. Smith\'s guidance, as abrupt discontinuation can cause rebound tachycardia.','2025-02-15T08:14:00+00:00'),
  msg(CV_IDS[3],'user',      'Is it safe to take all three of my medications together long-term?','2025-02-15T08:25:00+00:00'),
  msg(CV_IDS[3],'assistant', 'Yes, your combination of Lisinopril, Metoprolol, and Escitalopram is a well-established and safe combination. Lisinopril and Metoprolol actually complement each other — they lower blood pressure through different mechanisms, providing better control than either alone. Escitalopram has minimal cardiac interaction at your 10mg dose. Dr. Smith reviews your labs and ECG periodically precisely to confirm ongoing safety. The key monitoring items are potassium levels (Lisinopril) and heart rate (Metoprolol).','2025-02-16T10:45:00+00:00'),

  // CV_IDS[4] — Bob: Living With CAD (8 msgs)
  msg(CV_IDS[4],'user',      'I was just diagnosed with coronary artery disease. I am scared. What does this actually mean for my life?','2024-02-15T09:00:00+00:00'),
  msg(CV_IDS[4],'assistant', 'A CAD diagnosis is serious but manageable, and many people live long, active lives with it. Your 70% LAD stenosis means one coronary artery has significant narrowing, reducing blood flow to part of your heart muscle. Dr. Smith has chosen medical management over intervention right now because your symptoms are stable and your stress test showed good exercise capacity. The medications you are taking — aspirin, Atorvastatin, Lisinopril — directly protect your heart and slow progression. This is a condition you can actively manage.','2024-02-15T09:03:00+00:00'),
  msg(CV_IDS[4],'user',      'What symptoms should I watch for that would mean I need to go to the emergency room?','2024-02-15T09:10:00+00:00'),
  msg(CV_IDS[4],'assistant', 'Call 911 immediately for: chest pain or pressure lasting more than a few minutes or spreading to your arm, jaw, or back; sudden severe shortness of breath at rest; fainting or near-fainting; palpitations with dizziness or chest pain. These can signal a heart attack or unstable angina requiring urgent intervention. For stable, predictable mild exertional discomfort, contact Dr. Smith urgently but 911 is not always needed. When in doubt, call 911 — false alarms are far preferable to delayed treatment.','2024-02-15T09:14:00+00:00'),
  msg(CV_IDS[4],'user',      'My father had a heart attack at 58. I am 38 now. Am I heading for the same fate?','2024-02-15T09:25:00+00:00'),
  msg(CV_IDS[4],'assistant', 'Your family history is a real risk factor — but it is not destiny. Your father likely did not have the medical knowledge or treatments available today. You are already ahead of him: you have been diagnosed early, your medications are proven to reduce MI risk significantly (Aspirin reduces clotting, Atorvastatin stabilizes plaques, Lisinopril reduces cardiac stress), and you are making lifestyle changes. Studies show aggressive risk factor management in people like you can dramatically alter the trajectory from what happened to their parents.','2024-02-16T14:55:00+00:00'),
  msg(CV_IDS[4],'user',      'Is aspirin really necessary every single day?','2024-02-16T15:00:00+00:00'),
  msg(CV_IDS[4],'assistant', 'For someone with established CAD like yours, yes — daily low-dose aspirin is a cornerstone of treatment. It works by inhibiting platelet aggregation, making your blood less likely to form clots at vulnerable plaques. Stopping it abruptly can actually increase clotting risk temporarily. The 81mg dose provides maximum clot prevention benefit while minimizing GI side effects. Do not stop it without discussing with Dr. Smith, even if you read mixed headlines about aspirin — those debates primarily concern people without known CAD.','2024-02-16T15:00:00+00:00'),

  // CV_IDS[5] — Bob: Diabetes Management Tips (8 msgs)
  msg(CV_IDS[5],'user',      'My HbA1c was 8.1 when I started. How does HbA1c actually work and why does it matter so much?','2024-05-20T08:00:00+00:00'),
  msg(CV_IDS[5],'assistant', 'HbA1c measures the percentage of haemoglobin in your blood that has glucose attached to it. Since red blood cells live about 90 days, the HbA1c reflects your average blood glucose over roughly 3 months. At 8.1%, your average glucose was around 186 mg/dL — consistently higher than ideal. High glucose over time damages small blood vessels (eyes, kidneys, nerves) and large vessels (heart, brain). Getting to your current 6.9% means average glucose around 152 mg/dL — a major improvement that directly reduces complication risk.','2024-05-20T08:03:00+00:00'),
  msg(CV_IDS[5],'user',      'What foods spike blood sugar the most that I should know about?','2024-05-20T08:12:00+00:00'),
  msg(CV_IDS[5],'assistant', 'The biggest culprits are refined carbohydrates and sugars: white bread, white rice, pasta, sugary drinks (soda, juice, sports drinks), candy, and most processed snacks. These cause rapid glucose spikes because they are absorbed quickly. More moderate spikers include most tropical fruits, white potatoes, and high-glycaemic cereals. Lower-impact choices include whole grains, legumes, most vegetables, nuts, and protein. A practical rule: if it is white and starchy or sweet and liquid, it likely spikes glucose significantly.','2024-05-20T08:16:00+00:00'),
  msg(CV_IDS[5],'user',      'Does exercise really help blood sugar control?','2024-05-20T08:25:00+00:00'),
  msg(CV_IDS[5],'assistant', 'Exercise is one of the most powerful tools for T2DM management. During exercise, muscles use glucose for fuel directly — without needing insulin — lowering blood sugar in real time. After exercise, insulin sensitivity improves for 24-48 hours, meaning your cells respond better to insulin. A 20-30 minute walk after meals is especially effective at blunting post-meal glucose spikes. Long-term, regular exercise can reduce HbA1c by 0.5-1.0% independently — equivalent to a medication dose.','2024-05-20T08:29:00+00:00'),
  msg(CV_IDS[5],'user',      'Is Metformin safe for the long term? I have read some concerning things online.','2024-05-21T12:25:00+00:00'),
  msg(CV_IDS[5],'assistant', 'Metformin has one of the longest and best safety records of any diabetes medication — it has been used for over 60 years with an excellent profile. The main concern you may have read about is a rare risk of lactic acidosis in people with severely impaired kidneys (GFR below 30) — your GFR is 78, well above that threshold. A common but minor issue is GI upset, which typically resolves within a few weeks (as yours did). Metformin also has data suggesting possible cardiovascular and even longevity benefits beyond glucose control.','2024-05-21T12:30:00+00:00'),

  // CV_IDS[6] — Bob: Heart-Healthy Diet (7 msgs)
  msg(CV_IDS[6],'user',      'What does a heart-healthy diet actually look like in practice? I find a lot of general advice contradictory.','2024-09-10T14:00:00+00:00'),
  msg(CV_IDS[6],'assistant', 'The most evidence-backed pattern for CAD is the Mediterranean diet: abundant vegetables, legumes, whole grains, fruit, nuts, and olive oil as the primary fat. Fish 2-3 times weekly. Moderate poultry and dairy. Limited red meat, processed foods, and added sugar. This is not about perfection — research shows even 60-70% adherence provides significant cardiovascular benefit. The PREDIMED trial specifically showed it reduced major cardiac events by about 30% in high-risk patients.','2024-09-10T14:04:00+00:00'),
  msg(CV_IDS[6],'user',      'I love red meat. How much is too much for someone with CAD?','2024-09-10T14:12:00+00:00'),
  msg(CV_IDS[6],'assistant', 'Current cardiac guidelines suggest limiting unprocessed red meat to 1-2 servings per week for high cardiovascular risk patients. Processed red meat (sausages, deli meats, bacon) is more concerning and should be minimized — it contains nitrates and high sodium that independently raise cardiovascular risk. When you do have red meat, leaner cuts (sirloin, tenderloin) are better than fatty cuts. Swapping some red meat meals for oily fish (salmon, mackerel, sardines) provides anti-inflammatory omega-3s that actively benefit your coronary arteries.','2024-09-11T16:55:00+00:00'),
  msg(CV_IDS[6],'user',      'What about alcohol? I enjoy a glass of wine most evenings.','2024-09-11T17:00:00+00:00'),
  msg(CV_IDS[6],'assistant', 'For someone with CAD and T2DM, the guidance is to keep alcohol minimal — ideally no more than one standard drink per day for men, with some alcohol-free days each week. A small glass of red wine (not a large pour) is probably the least concerning choice given some evidence for resveratrol, but the cardioprotective effect of light drinking is debated. Alcohol raises triglycerides, can affect blood glucose, and adds empty calories that work against your weight goals. If you enjoy it, moderation is key — not elimination unless Dr. Smith advises otherwise.','2024-09-11T17:00:00+00:00'),

  // CV_IDS[7] — Bob: Exercise After CAD (8 msgs)
  msg(CV_IDS[7],'user',      'I want to increase my exercise but I am nervous about pushing my heart too hard with CAD. What is the safe approach?','2024-03-05T09:00:00+00:00'),  // wait, this conv was created 2025-03-05
  msg(CV_IDS[7],'user',      'I am currently cycling 20 miles per week and it feels great. Is it safe to push toward 30 miles?','2025-03-05T09:00:00+00:00'),
  msg(CV_IDS[7],'assistant', 'Based on your recent stress test achieving 9 METs with no ST changes, you have excellent exercise capacity and no signs of exercise-induced ischemia. Gradually increasing to 30 miles per week is very reasonable. The key principle is progressive overload — increase your weekly mileage by no more than 10% per week to allow adaptation. At your fitness level, moderate-intensity cycling (where you can hold a conversation but feel the effort) is ideal for cardiovascular benefit.','2025-03-05T09:03:00+00:00'),
  msg(CV_IDS[7],'user',      'What heart rate zone should I be exercising in?','2025-03-05T09:10:00+00:00'),
  msg(CV_IDS[7],'assistant', 'For cardiovascular benefit with your CAD, aim for 60-75% of your maximum heart rate for most sessions — this is zone 2 or moderate intensity. Your estimated max HR (220 minus age of 40) is 180 bpm, so target 108-135 bpm. Note that Metoprolol lowers your heart rate response, so your actual max during exercise will be lower than the formula predicts. Work by perceived exertion: "somewhat hard but sustainable" is the right zone. Your 120-130 range while cycling sounds appropriate.','2025-03-05T09:14:00+00:00'),
  msg(CV_IDS[7],'user',      'When should I stop exercising and seek help during a workout?','2025-03-05T09:25:00+00:00'),
  msg(CV_IDS[7],'assistant', 'Stop immediately and seek medical attention if you experience: chest pain, pressure, or tightness during exercise; unusual shortness of breath beyond expected exertion; dizziness, lightheadedness, or feeling faint; heart palpitations that are sustained (more than 30 seconds) or rapid; unusual fatigue significantly beyond your normal effort level. Predictable, mild breathlessness and effort discomfort that completely resolves with rest within 5 minutes is normal exertion. The key word is "unusual" — trust your body when something feels different from your baseline.','2025-03-06T11:00:00+00:00'),

  // CV_IDS[8] — Carol: Managing Knee OA (8 msgs)
  msg(CV_IDS[8],'user',      'I have been diagnosed with osteoarthritis in both knees. What can I expect going forward?','2024-03-10T10:00:00+00:00'),
  msg(CV_IDS[8],'assistant', 'Bilateral knee osteoarthritis means the cartilage cushioning your knee joints has worn down over time, causing bone-on-bone friction that produces pain, stiffness, and inflammation. The good news is that grade II OA (your level) is moderate — many people manage it well for years or decades with the right approach. OA does not inevitably progress to disability. Key factors in your favour: you are physically active, your weight is healthy, and you are starting PT early. There is no cure, but excellent symptom management is very achievable.','2024-03-10T10:03:00+00:00'),
  msg(CV_IDS[8],'user',      'Will I eventually need knee replacement surgery?','2024-03-10T10:10:00+00:00'),
  msg(CV_IDS[8],'assistant', 'Not necessarily, and certainly not any time soon. Knee replacement (total knee arthroplasty) is considered when conservative management — PT, weight management, medications, injections — fails to provide acceptable quality of life, typically with grade IV OA. You are at grade II. Many patients maintain good function for 10-15+ years with appropriate management. Dr. Jones will monitor your progression with periodic assessments. Maintaining strong quads (your PT\'s focus), healthy weight, and staying active actually slows OA progression significantly.','2024-03-10T10:15:00+00:00'),
  msg(CV_IDS[8],'user',      'Are there specific exercises I should do or avoid with knee OA?','2024-03-10T10:25:00+00:00'),
  msg(CV_IDS[8],'assistant', 'Best exercises for knee OA: swimming and water aerobics (minimal joint loading), cycling (strengthens quads without impact), quad sets and straight leg raises, side-lying hip abductions, and yoga (particularly chair yoga). The aquatic environment is especially kind to OA knees. Exercises to approach cautiously: running on hard surfaces, high-impact aerobics, deep squats and lunges (for now — as your strength builds, modified versions are fine). Walking is excellent; start on flat soft surfaces and progress gradually.','2024-03-10T10:29:00+00:00'),
  msg(CV_IDS[8],'user',      'I cannot take aspirin due to an allergy. What pain relief options do I have?','2024-03-11T13:55:00+00:00'),
  msg(CV_IDS[8],'assistant', 'Given your aspirin allergy (GI intolerance), your current approach of Ibuprofen 400mg PRN with Omeprazole for gastroprotection is appropriate. Other options include: topical diclofenac gel applied directly to the knees (excellent local effect, minimal systemic absorption, very few GI issues), paracetamol/acetaminophen for milder days, and heat/cold therapy. For flare-ups, corticosteroid injections administered by Dr. Jones are highly effective for short-term relief. Avoid codeine given your documented allergy to it.','2024-03-11T14:00:00+00:00'),

  // CV_IDS[9] — Carol: Hypothyroidism and Energy (7 msgs)
  msg(CV_IDS[9],'user',      'I have been on Levothyroxine for 6 years but still feel tired sometimes. Why does this happen?','2024-07-05T11:00:00+00:00'),
  msg(CV_IDS[9],'assistant', 'Levothyroxine replaces T4, which your body converts to the active thyroid hormone T3. Some people — particularly those with Hashimoto\'s thyroiditis — have reduced ability to convert T4 to T3, meaning standard Levothyroxine alone may not fully resolve fatigue even when TSH is normal. Other factors: TSH being "normal" covers a wide range (0.4-4.0), and many patients feel better in the lower half of that range. Your TSH of 2.0 is good but worth discussing with Dr. Jones if fatigue persists, as some patients feel optimal around 1.0.','2024-07-05T11:04:00+00:00'),
  msg(CV_IDS[9],'user',      'Does timing really matter for when I take my Levothyroxine?','2024-07-05T11:12:00+00:00'),
  msg(CV_IDS[9],'assistant', 'Yes, timing matters significantly for absorption. Levothyroxine is best absorbed on an empty stomach — ideally first thing in the morning, 30-60 minutes before eating. Several things reduce absorption: food (especially high-fibre), calcium supplements, iron supplements, antacids, and coffee. Your calcium and D3 should be taken at least 4 hours after your Levothyroxine. This is likely why your TSH improved when you changed your timing from with-breakfast to first-thing-in-the-morning.','2024-07-05T11:16:00+00:00'),
  msg(CV_IDS[9],'user',      'Are there foods that affect thyroid function that I should know about?','2024-07-05T11:30:00+00:00'),
  msg(CV_IDS[9],'assistant', 'Goitrogenic foods can mildly interfere with thyroid hormone production in very large amounts: raw cruciferous vegetables (broccoli, cabbage, kale, cauliflower), soy products, and millet. Importantly, cooking largely neutralises this effect, and normal portions of these foods do not affect thyroid function in someone taking replacement therapy. Selenium-rich foods (Brazil nuts, tuna, eggs) support thyroid hormone conversion. Iodine from a balanced diet is adequate — extra iodine supplementation is not needed and can sometimes be counterproductive.','2024-07-06T16:25:00+00:00'),
  msg(CV_IDS[9],'user',      'How will I know if my dose needs to be adjusted?','2024-07-06T16:30:00+00:00'),
  msg(CV_IDS[9],'assistant', 'Symptoms of undertreatment (too low a dose): persistent fatigue, feeling cold, brain fog, constipation, weight gain, dry skin, slow heart rate. Symptoms of overtreatment (too high): heart palpitations, heat intolerance, anxiety, insomnia, tremors, unexplained weight loss. Your regular TSH monitoring with Dr. Jones is the objective guide — it is more reliable than symptoms alone, though symptoms matter too. If you notice any of those symptom clusters between appointments, mention them to Dr. Jones rather than waiting for the scheduled check.','2024-07-06T16:30:00+00:00'),

  // CV_IDS[10] — Carol: GERD Diet and Lifestyle (8 msgs)
  msg(CV_IDS[10],'user',     'I have GERD and want to understand what dietary changes will make the biggest difference.','2024-11-15T10:00:00+00:00'),
  msg(CV_IDS[10],'assistant','The most impactful GERD dietary changes: avoid the classic triggers — coffee and caffeine, alcohol, chocolate, tomato-based products, citrus fruits, spicy foods, and fatty/fried foods. Meal timing is equally important: eat smaller, more frequent meals rather than large ones, and avoid eating within 3 hours of lying down. Elevating the head of your bed 15-20cm (placing books under the bedposts, not just extra pillows) helps enormously at night. Tight clothing around the abdomen also increases reflux pressure.','2024-11-15T10:04:00+00:00'),
  msg(CV_IDS[10],'user',     'I already switched to decaf coffee. Are there any other drinks I can have?','2024-11-15T10:12:00+00:00'),
  msg(CV_IDS[10],'assistant','Decaf is a great swap. Other safe options: herbal teas (chamomile, ginger, and liquorice root are actually soothing for reflux), water, low-fat milk in moderation. Ginger has mild anti-nausea and pro-motility properties that can help GERD. Avoid peppermint tea — despite seeming healthy, it relaxes the lower oesophageal sphincter and worsens reflux. Carbonated drinks (even sparkling water) can increase gastric pressure and should be minimised.','2024-11-15T10:17:00+00:00'),
  msg(CV_IDS[10],'user',     'Does my Ibuprofen for my knees make my GERD worse?','2024-11-15T10:30:00+00:00'),
  msg(CV_IDS[10],'assistant','Yes, NSAIDs like Ibuprofen are one of the most common causes of GERD worsening and gastric ulcers. They inhibit prostaglandins that protect the stomach lining, and they can relax the lower oesophageal sphincter. This is exactly why Dr. Jones added Omeprazole — as gastroprotection. To minimise the interaction: always take Ibuprofen with a full meal (not just a snack), use the lowest effective dose for the shortest necessary time, and consider topical diclofenac gel for knee pain on days when the reflux is particularly bothersome, since it has minimal GI absorption.','2024-11-15T10:34:00+00:00'),
  msg(CV_IDS[10],'user',     'Is there a point where GERD becomes dangerous?','2024-11-16T12:55:00+00:00'),
  msg(CV_IDS[10],'assistant','Chronic uncontrolled GERD can lead to complications over years: oesophagitis (inflammation), Barrett\'s oesophagus (precancerous cellular changes in the oesophageal lining), and in rare cases oesophageal adenocarcinoma. These complications take years to develop and are far more likely in people with severe, long-standing, untreated reflux. Your situation — diagnosed and treated with Omeprazole, good dietary modifications, mild to moderate symptoms — carries very low risk. See Dr. Jones promptly for: difficulty swallowing, painful swallowing, vomiting blood, or unexplained weight loss.','2024-11-16T13:00:00+00:00'),

  // CV_IDS[11] — Carol: Bone Health and Calcium (7 msgs)
  msg(CV_IDS[11],'user',     'My DEXA scan showed osteopenia. What does this actually mean and should I be worried?','2025-01-20T09:00:00+00:00'),
  msg(CV_IDS[11],'assistant','Osteopenia means your bone density is lower than average for your age, but not low enough to be classified as osteoporosis. It is measured by T-score: normal is above -1.0, osteopenia is -1.0 to -2.5, osteoporosis is below -2.5. Your T-score of -1.2 is at the mild end of osteopenia. It is a warning sign, not a disease — and it is very actionable. With appropriate intervention (calcium, vitamin D, weight-bearing exercise), many people with osteopenia never develop osteoporosis. Your early detection at 48 is genuinely good news.','2025-01-20T09:04:00+00:00'),
  msg(CV_IDS[11],'user',     'Am I getting enough calcium from my supplements? Should I be taking more?','2025-01-20T09:12:00+00:00'),
  msg(CV_IDS[11],'assistant','Your current Calcium 600mg + D3 400IU taken twice daily provides 1200mg calcium and 800IU vitamin D3 per day. For perimenopausal women, the recommended intake is 1200mg calcium daily — you are right on target. Vitamin D3 400IU twice daily (800IU total) is a good maintenance dose; some guidelines suggest 1000-2000IU for bone health. Studies show calcium supplements combined with vitamin D reduce fracture risk. More is not always better for calcium — amounts over 2500mg daily can be counterproductive and may increase kidney stone risk.','2025-01-20T09:16:00+00:00'),
  msg(CV_IDS[11],'user',     'What exercises are specifically good for bone density?','2025-01-20T09:30:00+00:00'),
  msg(CV_IDS[11],'assistant','Weight-bearing and resistance exercises specifically stimulate bone remodelling and increase density. Best options: brisk walking, dancing, low-impact aerobics, resistance training (even light weights or resistance bands), yoga and tai chi (also improve balance, reducing fall risk). The mechanical loading from these exercises signals osteoblasts (bone-building cells) to lay down new bone. Swimming and cycling, while excellent for cardiovascular and joint health, are not weight-bearing and provide less bone-building stimulus — combine them with land-based activities for best bone outcomes.','2025-01-21T14:55:00+00:00'),
  msg(CV_IDS[11],'user',     'Does perimenopause significantly affect my bone loss rate?','2025-01-21T15:00:00+00:00'),
  msg(CV_IDS[11],'assistant','Yes, significantly. Oestrogen is the primary protector of bone density in women — it inhibits osteoclasts (cells that break down bone) and promotes calcium absorption. In perimenopause and the years following menopause, oestrogen drops sharply, and bone loss can accelerate to 1-3% per year (versus 0.5-1% baseline). This is the most critical window for intervention, which is exactly why Dr. Jones ordered your DEXA now. Your calcium, D3, and exercise programme are perfectly timed. The trajectory can be meaningfully altered in your 40s and 50s.','2025-01-21T15:00:00+00:00'),
];

// ── Remove duplicated message (conv[7] had an extra user message from planning) ─
// Filter MESSAGES to remove the orphaned first msg of conv[7]
const CLEAN_MESSAGES = MESSAGES.filter(m =>
  !(m.conversation_id === CV_IDS[7] && m.content.includes('nervous about pushing my heart'))
);

// ── Seed function ─────────────────────────────────────────────────────────────
async function seed() {
  console.log('Starting seed…');

  await sql.begin(async tx => {
    // 1. Update patients
    for (const p of PATIENT_UPDATES) {
      await tx`
        UPDATE patients SET
          allergies        = ${tx.json(p.allergies)},
          conditions       = ${tx.json(p.conditions)},
          medications      = ${tx.json(p.medications)},
          medical_history  = ${p.medical_history},
          patient_summary  = ${p.patient_summary},
          total_notes      = ${p.total_notes},
          last_visit_at    = ${p.last_visit_at},
          updated_at       = NOW()
        WHERE id = ${p.id}
      `;
    }
    console.log('✓ Updated 3 patient profiles');

    // 2. Insert sessions
    await tx`INSERT INTO sessions ${tx(SESSIONS)} ON CONFLICT (id) DO NOTHING`;
    console.log(`✓ Inserted ${SESSIONS.length} sessions`);

    // 3. Insert visit_summaries
    await tx`INSERT INTO visit_summaries ${tx(VISIT_SUMMARIES)} ON CONFLICT (id) DO NOTHING`;
    console.log(`✓ Inserted ${VISIT_SUMMARIES.length} visit summaries`);

    // 4. Insert encounter_analyses
    await tx`INSERT INTO encounter_analyses ${tx(ENCOUNTER_ANALYSES)} ON CONFLICT (id) DO NOTHING`;
    console.log(`✓ Inserted ${ENCOUNTER_ANALYSES.length} encounter analyses`);

    // 5. Insert patient_users (Bob + Carol)
    await tx`INSERT INTO patient_users ${tx(PATIENT_USERS)} ON CONFLICT (email) DO NOTHING`;
    console.log(`✓ Inserted ${PATIENT_USERS.length} patient users`);

    // 6. Insert patient_doctor_links
    await tx`INSERT INTO patient_doctor_links ${tx(DOCTOR_LINKS)} ON CONFLICT (patient_user_id, patient_record_id) DO NOTHING`;
    console.log(`✓ Inserted ${DOCTOR_LINKS.length} doctor links`);

    // 7. Insert medications
    await tx`INSERT INTO patient_medications ${tx(MEDICATIONS)} ON CONFLICT (id) DO NOTHING`;
    console.log(`✓ Inserted ${MEDICATIONS.length} medications`);

    // 8. Insert allergies
    await tx`INSERT INTO patient_allergies ${tx(ALLERGIES)} ON CONFLICT (id) DO NOTHING`;
    console.log(`✓ Inserted ${ALLERGIES.length} allergies`);

    // 9. Insert notes
    await tx`INSERT INTO patient_notes ${tx(NOTES)} ON CONFLICT (id) DO NOTHING`;
    console.log(`✓ Inserted ${NOTES.length} notes`);

    // 10. Insert conversations
    await tx`INSERT INTO patient_chat_conversations ${tx(CONVERSATIONS)} ON CONFLICT (id) DO NOTHING`;
    console.log(`✓ Inserted ${CONVERSATIONS.length} conversations`);

    // 11. Insert messages in batches
    const BATCH = 20;
    for (let i = 0; i < CLEAN_MESSAGES.length; i += BATCH) {
      await tx`INSERT INTO patient_chat_messages ${tx(CLEAN_MESSAGES.slice(i, i + BATCH))} ON CONFLICT (id) DO NOTHING`;
    }
    console.log(`✓ Inserted ${CLEAN_MESSAGES.length} chat messages`);
  });

  // ── Verification ────────────────────────────────────────────────────────────
  const [counts] = await sql`
    SELECT
      (SELECT COUNT(*) FROM sessions       WHERE patient_id = ${ALICE}) AS alice_sessions,
      (SELECT COUNT(*) FROM sessions       WHERE patient_id = ${BOB})   AS bob_sessions,
      (SELECT COUNT(*) FROM sessions       WHERE patient_id = ${CAROL}) AS carol_sessions,
      (SELECT COUNT(*) FROM visit_summaries)                             AS visit_summaries,
      (SELECT COUNT(*) FROM encounter_analyses)                          AS encounter_analyses,
      (SELECT COUNT(*) FROM patient_users)                               AS patient_users,
      (SELECT COUNT(*) FROM patient_doctor_links)                        AS doctor_links,
      (SELECT COUNT(*) FROM patient_medications)                         AS medications,
      (SELECT COUNT(*) FROM patient_allergies)                           AS allergies,
      (SELECT COUNT(*) FROM patient_notes)                               AS notes,
      (SELECT COUNT(*) FROM patient_chat_conversations)                  AS conversations,
      (SELECT COUNT(*) FROM patient_chat_messages)                       AS messages
  `;

  console.log('\n── Verification ──────────────────────────────────────────────');
  const expected = {
    alice_sessions: 9, bob_sessions: 8, carol_sessions: 9,
    visit_summaries: 26, encounter_analyses: 26,
    patient_users: 3, doctor_links: 3,
    medications: 11, allergies: 6, notes: 21,
    conversations: 12,
  };
  for (const [k, v] of Object.entries(counts)) {
    const exp = expected[k];
    const pass = exp == null || Number(v) >= exp;
    console.log(`  ${pass ? '✓' : '✗'} ${k.padEnd(20)} ${String(v).padStart(3)}${exp != null ? ` (expected ${exp})` : ''}`);
  }
  console.log('──────────────────────────────────────────────────────────────\n');
}

seed()
  .then(() => { console.log('Seed complete.'); process.exit(0); })
  .catch(e => { console.error('Seed failed:', e.message); console.error(e); process.exit(1); });
