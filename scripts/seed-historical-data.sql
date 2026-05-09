-- =============================================================================
-- Historical Medical Data: 2022-2023 (extends seed-medical-data.js)
-- Database: fjraidb | Run AFTER seed-medical-data.js
-- Safe to re-run: all inserts use ON CONFLICT DO NOTHING
-- UUID prefixes used here (all valid hex): a1a, b1b, c1c, ab1c, ac1e, d0c0, cafe, face
-- =============================================================================

BEGIN;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. SESSIONS (doctor backend) — 36 rows covering 2022-2023
--    Alice (Dr. Smith): a1a00001-a1a00012
--    Bob   (Dr. Smith): b1b00001-b1b00012
--    Carol (Dr. Jones): c1c00001-c1c00012
-- ─────────────────────────────────────────────────────────────────────────────

INSERT INTO sessions (id, user_id, patient_id, note_name, status, raw_transcript, final_note, completed_at, created_at) VALUES

-- ── ALICE 2022 ──
('a1a00001-0000-0000-0000-a1a000000000','11111111-1111-1111-1111-111111111111','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
 'GP Referral Evaluation','completed',
 'Patient Alice, 31F, referred by GP for persistently elevated home BP readings averaging 150s/90s. BP today 152/96, HR 82. No chest pain, no syncope. Known MVP from 2021 echo with trace regurgitation. Initiating hypertension workup. Ordering BMP, CBC, urinalysis, lipid panel. Discussed DASH diet and sodium restriction.',
 '{"subjective":"31F GP referral, home BP 150s/90s, known MVP trace MR","objective":"BP 152/96 HR 82 MVP prior echo","assessment":"Suspected essential hypertension MVP known","plan":"BMP CBC lipid UA ordered, DASH diet sodium <2g, return 6 weeks"}',
 '2022-01-15T12:00:00+00:00','2022-01-15T08:00:00+00:00'),

('a1a00002-0000-0000-0000-a1a000000000','11111111-1111-1111-1111-111111111111','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
 'Hypertension Diagnosis - Start Lisinopril','completed',
 'Six-week follow-up. Labs: BMP normal K+4.2 Cr 0.8, lipids TC 178 LDL 102 normal. BP 156/98 on two readings — essential hypertension confirmed. Starting Lisinopril 10mg once daily. Counseled on DASH diet and sodium under 2g. Home BP monitoring prescribed. Return 8 weeks.',
 '{"subjective":"Confirmed HTN after labs, home BPs consistently 150-158/92-98","objective":"BP 156/98, LDL 102, BMP normal","assessment":"Essential hypertension stage 2","plan":"Start Lisinopril 10mg QD, DASH diet, home BP log, f/u 8wks"}',
 '2022-03-10T12:00:00+00:00','2022-03-10T08:00:00+00:00'),

('a1a00003-0000-0000-0000-a1a000000000','11111111-1111-1111-1111-111111111111','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
 'BP Follow-up and Metoprolol Addition','completed',
 'Eight-week Lisinopril follow-up. Home BP log averaging 138/88 — improved but not at target. No ACE cough. Palpitations twice weekly — MVP-related. Adding Metoprolol 25mg BID for BP optimization and palpitation management. Echo ordered for MVP reassessment.',
 '{"subjective":"BP 138/88 avg on Lisinopril, palpitations 2x/wk","objective":"BP 136/86 HR 76 no ACE cough no edema","assessment":"HTN partially controlled, MVP palpitations","plan":"Add Metoprolol 25mg BID, order echo, f/u 8wks"}',
 '2022-05-20T12:00:00+00:00','2022-05-20T08:00:00+00:00'),

('a1a00004-0000-0000-0000-a1a000000000','11111111-1111-1111-1111-111111111111','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
 'Echo Review and Dual Therapy Assessment','completed',
 'Echo results: MVP trace MR, EF 62%, no LV dilation — stable. BP 128/82 on Lisinopril+Metoprolol. Palpitations reduced. BMP K+ 4.0 stable. Dual therapy well tolerated. Very pleased with BP response.',
 '{"subjective":"Echo reviewed, BP much improved on dual therapy, palpitations reduced","objective":"BP 128/82 HR 70, echo EF 62% trace MR MVP stable","assessment":"HTN improving on dual therapy, MVP stable","plan":"Continue Lisinopril 10mg + Metoprolol 25mg BID, recheck labs 3mo, f/u 3mo"}',
 '2022-07-14T12:00:00+00:00','2022-07-14T08:00:00+00:00'),

('a1a00005-0000-0000-0000-a1a000000000','11111111-1111-1111-1111-111111111111','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
 'Quarterly BP Review','completed',
 'Quarterly review. Home BP averaging 126/80 — very good control. Palpitations once per week. No ACE cough. BMP stable K+4.1. Patient reports work stress affecting sleep. Sleep hygiene counseling provided. Weight stable. Continue current regimen.',
 '{"subjective":"Good BP 126/80 avg, mild palpitations, stress-related insomnia","objective":"BP 124/78 HR 68, BMP normal, weight stable","assessment":"HTN well controlled, MVP stable, stress insomnia","plan":"Continue Lisinopril+Metoprolol, sleep hygiene, f/u 3mo"}',
 '2022-09-08T12:00:00+00:00','2022-09-08T08:00:00+00:00'),

('a1a00006-0000-0000-0000-a1a000000000','11111111-1111-1111-1111-111111111111','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
 'Annual Cardiac Review 2022','completed',
 'Annual review. ECG normal sinus HR 66. BP excellent 120/76. Palpitations rare. Annual labs CBC, BMP, lipid panel all normal. Weight down 4 lbs. Dual antihypertensives well tolerated. Repeat echo planned H1 2023.',
 '{"subjective":"Annual review, BP excellent, palpitations rare, weight -4 lbs","objective":"BP 120/76 HR 66, ECG normal, labs all normal","assessment":"HTN excellent control, MVP stable, lifestyle improvement","plan":"Continue Lisinopril 10mg+Metoprolol 25mg BID, echo H1 2023, f/u 3mo"}',
 '2022-11-22T12:00:00+00:00','2022-11-22T08:00:00+00:00'),

-- ── ALICE 2023 ──
('a1a00007-0000-0000-0000-a1a000000000','11111111-1111-1111-1111-111111111111','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
 'New Year BP Review 2023','completed',
 'BP review January 2023. Home log excellent averaging 118/74. Echo scheduled for March. Patient reports persistent fatigue and low motivation since December — attributes to winter and work. Palpitations rare on Metoprolol. Will monitor mood at next visit.',
 '{"subjective":"BP excellent 118/74 avg, fatigue and low mood since Dec","objective":"BP 120/76 HR 64, no murmur change, no edema","assessment":"HTN optimally controlled, MVP stable, mild fatigue watchful waiting","plan":"Continue dual therapy, echo March, monitor mood, f/u 8wks"}',
 '2023-01-18T12:00:00+00:00','2023-01-18T08:00:00+00:00'),

('a1a00008-0000-0000-0000-a1a000000000','11111111-1111-1111-1111-111111111111','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
 'Echo and Labs Review March 2023','completed',
 'Echo March 2023: MVP unchanged, trace MR, EF 63%, no progression — excellent. Lipid panel TC 172, LDL 98, HDL 56, TG 90. BP 118/72. Patient admits ongoing health worry about cardiac condition. Will formally assess anxiety next visit.',
 '{"subjective":"Echo MVP stable, lipids reviewed, ongoing health worry noted","objective":"BP 118/72, echo EF 63% trace MR unchanged, LDL 98","assessment":"HTN controlled, MVP stable, health anxiety emerging","plan":"Continue all meds, assess anxiety formally next visit, f/u 3mo"}',
 '2023-03-14T12:00:00+00:00','2023-03-14T08:00:00+00:00'),

('a1a00009-0000-0000-0000-a1a000000000','11111111-1111-1111-1111-111111111111','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
 'Anxiety Assessment','completed',
 'Quarterly visit. BP 122/78. Patient explicitly reports increased anxiety, poor sleep, constant worry worsened over 3 months. PHQ-9 score 8. GAD-7 score 11 — moderate anxiety. Psychology referral discussed. Patient prefers lifestyle management first. Mindfulness resources provided.',
 '{"subjective":"Increased anxiety 3mo, poor sleep, PHQ-9 8, GAD-7 11 moderate","objective":"BP 122/78 HR 72, anxious affect","assessment":"Anxiety disorder moderate, HTN controlled, MVP stable","plan":"Psychology referral offered patient declines, mindfulness resources, reassess 6wks"}',
 '2023-05-09T12:00:00+00:00','2023-05-09T08:00:00+00:00'),

('a1a00010-0000-0000-0000-a1a000000000','11111111-1111-1111-1111-111111111111','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
 'Anxiety Follow-up - SSRI Discussion','completed',
 'Six-week anxiety follow-up. No improvement with lifestyle strategies. GAD-7 still 10. Sleep disrupted, concentration difficulty at work. Patient now open to SSRI. Coordinating Escitalopram 10mg initiation with GP for concurrent prescribing.',
 '{"subjective":"Anxiety unchanged on lifestyle, sleep disrupted, GAD-7 10, open to SSRI now","objective":"BP 124/80 HR 74, anxious affect, poor concentration","assessment":"GAD — lifestyle inadequate, SSRI indicated","plan":"Coordinate Escitalopram 10mg with GP, continue cardiac meds, f/u 6wks"}',
 '2023-07-25T12:00:00+00:00','2023-07-25T08:00:00+00:00'),

('a1a00011-0000-0000-0000-a1a000000000','11111111-1111-1111-1111-111111111111','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
 'Escitalopram Week 4 Check-in','completed',
 'Four weeks on Escitalopram 10mg. Initial nausea first 2 weeks resolved. Sleep beginning to improve. GAD-7 down to 7. BP excellent 120/76. Cardiac medications unchanged and well tolerated. Patient cautiously optimistic.',
 '{"subjective":"4 wks Escitalopram, nausea resolved, sleep improving, GAD-7 7","objective":"BP 120/76 HR 68, improved affect, less anxious","assessment":"GAD responding to SSRI, HTN controlled, MVP stable","plan":"Continue Escitalopram 10mg + cardiac meds, f/u 8wks for full SSRI assessment"}',
 '2023-09-12T12:00:00+00:00','2023-09-12T08:00:00+00:00'),

('a1a00012-0000-0000-0000-a1a000000000','11111111-1111-1111-1111-111111111111','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
 'Year-End Review 2023','completed',
 'Year-end 2023 review. Escitalopram 10mg well established — anxiety significantly improved. GAD-7 4. Sleeping well. BP consistently excellent. No palpitations past 6 weeks. All three medications well tolerated. Annual ECG normal. BMP normal. Patient in best health since starting care.',
 '{"subjective":"Anxiety much improved GAD-7 4, BP excellent, no palpitations 6wks","objective":"BP 118/74 HR 66, ECG normal sinus, BMP normal","assessment":"HTN excellent control, MVP stable, GAD responding well to SSRI","plan":"Continue all three meds, echo early 2024, annual labs done, f/u 3mo"}',
 '2023-11-28T12:00:00+00:00','2023-11-28T08:00:00+00:00'),

-- ── BOB 2022 ──
('b1b00001-0000-0000-0000-b1b000000000','11111111-1111-1111-1111-111111111111','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
 'New Patient Initial Evaluation','completed',
 'New patient Bob, 38M. CAD 2020 (70% LAD stenosis medically managed). T2DM 2019, HbA1c last 8.9% one year ago. Hyperlipidemia on Atorvastatin 20mg. Current: Aspirin 81mg, Atorvastatin 20mg, Metformin 500mg BID. BP 146/90. BMI 29. Fasting glucose 196. Uptitrating Atorvastatin to 40mg. Adding Lisinopril 5mg for cardio-renal protection. HbA1c, lipid panel, BMP ordered.',
 '{"subjective":"New patient CAD T2DM hyperlipidemia, HbA1c ~8.9% 1yr ago, glucose 196","objective":"BP 146/90 HR 78, BMI 29, fasting BGL 196","assessment":"CAD medically managed, T2DM suboptimally controlled, hyperlipidemia Atorvastatin 20mg","plan":"Atorvastatin 40mg, add Lisinopril 5mg, order HbA1c BMP lipid panel, f/u 6wks"}',
 '2022-02-10T12:00:00+00:00','2022-02-10T08:00:00+00:00'),

('b1b00002-0000-0000-0000-b1b000000000','11111111-1111-1111-1111-111111111111','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
 'Diabetes and BP Management Follow-up','completed',
 'Six-week follow-up. HbA1c 8.5 — better than expected from 8.9. LDL 138 before Atorvastatin effect. BMP normal K+4.3. BP improved to 136/84 on Lisinopril. Increasing Metformin to 1000mg BID for better glycemic control. Dietary counseling referral placed.',
 '{"subjective":"HbA1c 8.5 from ~8.9, BP 136/84 on Lisinopril, GI tolerable","objective":"BP 136/84, HbA1c 8.5, LDL 138 pre-uptitration, BMP normal","assessment":"T2DM improving, HTN responding, hyperlipidemia — LDL still high","plan":"Metformin 1000mg BID, continue Atorvastatin 40mg, dietary counseling, f/u 8wks"}',
 '2022-04-05T12:00:00+00:00','2022-04-05T08:00:00+00:00'),

('b1b00003-0000-0000-0000-b1b000000000','11111111-1111-1111-1111-111111111111','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
 'Lipid Panel and Glycemic Review','completed',
 'Lipid panel on Atorvastatin 40mg: LDL 108 — good improvement from 138. TC 186. HbA1c 8.2 on increased Metformin. Fasting glucose averaging 158. BP 130/82. Patient making dietary changes. Continue and recheck HbA1c in 3 months.',
 '{"subjective":"LDL improved to 108, HbA1c 8.2 still above target, dietary changes underway","objective":"BP 130/82, LDL 108, HbA1c 8.2, fasting glucose avg 158","assessment":"Hyperlipidemia improving, T2DM improving but above target, CAD stable","plan":"Continue all meds, dietary coaching, HbA1c recheck 3mo, f/u 3mo"}',
 '2022-06-15T12:00:00+00:00','2022-06-15T08:00:00+00:00'),

('b1b00004-0000-0000-0000-b1b000000000','11111111-1111-1111-1111-111111111111','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
 'CAD Monitoring and Stress Test Planning','completed',
 'CAD monitoring. Mild dyspnea on stairs, better than 6 months ago. No rest chest pain. Treadmill stress test discussed — scheduled for early 2023. BP 126/80. ECG unchanged. Foot exam intact. Microalbumin negative.',
 '{"subjective":"Mild exertional dyspnea on stairs improving, no rest chest pain","objective":"BP 126/80 HR 74, ECG unchanged, foot exam intact, microalbumin neg","assessment":"CAD stable — improving exercise tolerance, stress test planning","plan":"Schedule stress test Q1 2023, continue all meds, f/u 3mo"}',
 '2022-08-20T12:00:00+00:00','2022-08-20T08:00:00+00:00'),

('b1b00005-0000-0000-0000-b1b000000000','11111111-1111-1111-1111-111111111111','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
 'Quarterly Diabetes and Lipid Review','completed',
 'HbA1c 8.5 — unchanged despite Metformin increase. Fasting glucose still averaging 160. LDL now 92 on Atorvastatin 40mg — approaching goal. BP 124/78. Discussing additional diabetes medication if HbA1c does not improve. Patient committed to dietary changes.',
 '{"subjective":"HbA1c 8.5 unchanged, LDL 92 improving, dietary changes in progress","objective":"BP 124/78, HbA1c 8.5, LDL 92, fasting glucose avg 160","assessment":"T2DM suboptimally controlled on Metformin, hyperlipidemia near goal","plan":"Continue Metformin 1000mg BID, dietary focus, consider adding agent if no HbA1c improvement by 6mo, f/u 3mo"}',
 '2022-10-12T12:00:00+00:00','2022-10-12T08:00:00+00:00'),

('b1b00006-0000-0000-0000-b1b000000000','11111111-1111-1111-1111-111111111111','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
 'Annual Cardiovascular Review 2022','completed',
 'Annual review. ECG normal sinus unchanged. BP 122/76. LDL 88 — at goal! Weight down 2 lbs. HbA1c 8.3 — primary concern. Ophthalmology referral for diabetic eye screening. Foot exam normal. Microalbumin negative. Starting walking program.',
 '{"subjective":"Annual review, LDL at goal, HbA1c 8.3 primary concern, weight -2 lbs","objective":"BP 122/76 HR 72, ECG normal, LDL 88, HbA1c 8.3, microalbumin neg","assessment":"Hyperlipidemia at goal, T2DM above target, CAD stable","plan":"Continue all meds, ophthalmology referral, walking program, stress test Q1 2023, f/u 3mo"}',
 '2022-12-07T12:00:00+00:00','2022-12-07T08:00:00+00:00'),

-- ── BOB 2023 ──
('b1b00007-0000-0000-0000-b1b000000000','11111111-1111-1111-1111-111111111111','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
 'Diabetes Focus and Stress Test Planning','completed',
 'HbA1c 8.2 — slight improvement. Patient walking 15 min after dinner. Fasting glucose averaging 148. BP excellent. Stress test scheduled June. Discussed adding SGLT2 inhibitor if HbA1c does not reach target by mid-year.',
 '{"subjective":"HbA1c 8.2 slight improvement, walking 15min post-dinner, fasting glucose 148","objective":"BP 122/76, HbA1c 8.2, fasting BGL 148, weight -4 lbs baseline","assessment":"T2DM slowly improving, lifestyle helping, CAD stable","plan":"Continue Metformin 1000mg BID, intensify walking, stress test June 2023, HbA1c recheck May, f/u 3mo"}',
 '2023-02-08T12:00:00+00:00','2023-02-08T08:00:00+00:00'),

('b1b00008-0000-0000-0000-b1b000000000','11111111-1111-1111-1111-111111111111','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
 'HbA1c Recheck - Major Improvement','completed',
 'HbA1c 7.8 — significant improvement from 8.2. Patient walking 25 min after dinner, diet much improved. Fasting glucose 128. BP 120/74. LDL 82. Very pleased with trajectory. Target HbA1c under 7.0 by year end.',
 '{"subjective":"HbA1c 7.8 major improvement, walking 25min daily, fasting glucose 128","objective":"BP 120/74, HbA1c 7.8, LDL 82, weight -6 lbs baseline","assessment":"T2DM improving markedly on Metformin plus lifestyle, hyperlipidemia at goal, CAD stable","plan":"Continue all meds unchanged, target HbA1c<7.0, stress test June, f/u 8wks"}',
 '2023-04-19T12:00:00+00:00','2023-04-19T08:00:00+00:00'),

('b1b00009-0000-0000-0000-b1b000000000','11111111-1111-1111-1111-111111111111','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
 'Stress Test Results and HbA1c','completed',
 'Treadmill stress test June 2023: 7 METs, no ST changes, no chest pain, normal chronotropic response. Reassuring for LAD stenosis stability. Mild breathlessness at peak load appropriate for fitness level. HbA1c 7.6 this visit.',
 '{"subjective":"Stress test 7 METs no ischemia, HbA1c 7.6 continued improvement","objective":"Stress test 7 METs no ST changes, HbA1c 7.6, BP 120/74","assessment":"CAD medically stable — stress test negative, T2DM approaching target","plan":"Continue all medications, HbA1c target 7.0 year end, f/u 3mo"}',
 '2023-06-14T12:00:00+00:00','2023-06-14T08:00:00+00:00'),

('b1b00010-0000-0000-0000-b1b000000000','11111111-1111-1111-1111-111111111111','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
 'Cycling Started and Diabetes Optimization','completed',
 'HbA1c 7.4 — approaching goal. Patient cycling 10 miles per week plus daily walks. Exertional dyspnea resolved. Microalbumin negative. GFR 82 stable. BP 120/74. Excellent progress across all diagnoses.',
 '{"subjective":"HbA1c 7.4 near goal, cycling 10 mi/wk, dyspnea resolved","objective":"BP 120/74, HbA1c 7.4, GFR 82, microalbumin neg, weight -8 lbs baseline","assessment":"T2DM near goal, CAD stable excellent exercise tolerance, hyperlipidemia controlled","plan":"Continue all meds, ophthalmology October, f/u 3mo"}',
 '2023-08-23T12:00:00+00:00','2023-08-23T08:00:00+00:00'),

('b1b00011-0000-0000-0000-b1b000000000','11111111-1111-1111-1111-111111111111','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
 'Annual Labs and Ophthalmology Results','completed',
 'Annual labs: HbA1c 7.2, LDL 84, TC 162, TG 128, HDL 44. BP 120/72. Ophthalmology: no diabetic retinopathy. All at or near target. ECG stable. Excellent progress from HbA1c 8.9 when starting care.',
 '{"subjective":"Annual labs all improving, ophthalmology clear no retinopathy, feeling excellent","objective":"BP 120/72, HbA1c 7.2, LDL 84, ECG stable","assessment":"T2DM near goal, hyperlipidemia controlled, CAD stable","plan":"Continue all meds, target HbA1c<7.0 Q1 2024, annual stress test planned, f/u 3mo"}',
 '2023-10-10T12:00:00+00:00','2023-10-10T08:00:00+00:00'),

('b1b00012-0000-0000-0000-b1b000000000','11111111-1111-1111-1111-111111111111','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
 'Year-End Review 2023','completed',
 'Year-end 2023. HbA1c 7.1 — best ever. LDL 86. BP 118/72. Cycling 15 miles per week plus daily walks. Weight down 10 lbs from February 2022. No angina or dyspnea. Foot exam intact. 2024 goals: HbA1c under 7.0, annual stress test, increase cycling.',
 '{"subjective":"Best year ever — HbA1c 7.1, weight -10 lbs, cycling 15 mi/wk, no symptoms","objective":"BP 118/72, HbA1c 7.1, LDL 86, foot exam intact, microalbumin neg","assessment":"T2DM near goal, CAD stable, hyperlipidemia controlled — excellent management","plan":"Continue all meds, full labs and stress test Jan 2024, f/u 6mo"}',
 '2023-12-05T12:00:00+00:00','2023-12-05T08:00:00+00:00'),

-- ── CAROL 2022 ──
('c1c00001-0000-0000-0000-c1c000000000','22222222-2222-2222-2222-222222222222','cccccccc-cccc-cccc-cccc-cccccccccccc',
 'New Patient Evaluation','completed',
 'New patient Carol, 45F. Hypothyroidism since 2018 on Levothyroxine 50mcg, last TSH 4.8 six months ago. GERD since 2020, managing with diet only. Bilateral knee OA diagnosed July 2021. Fatigue, cold intolerance, 8 lb weight gain over 18 months. Knee pain 5/10 bilateral worse on stairs. Ordering TSH, free T4, BMP. Knee crepitus bilateral, no effusion.',
 '{"subjective":"45F hypothyroid on Levothyroxine 50mcg TSH 4.8, GERD diet only, knee OA, fatigue weight gain","objective":"BP 130/84 HR 70, BMI 27.8, knee crepitus bilateral no effusion","assessment":"Hypothyroidism likely underdosed, GERD poorly managed, bilateral knee OA","plan":"TSH free T4 BMP ordered, continue Levothyroxine 50mcg pending labs, GERD dietary mods, f/u 6wks"}',
 '2022-02-14T12:00:00+00:00','2022-02-14T08:00:00+00:00'),

('c1c00002-0000-0000-0000-c1c000000000','22222222-2222-2222-2222-222222222222','cccccccc-cccc-cccc-cccc-cccccccccccc',
 'Thyroid Results and PPI Start','completed',
 'TSH 5.2, free T4 0.82 — low normal. Levothyroxine 50mcg insufficient. Increasing to 62.5mcg. BMP normal. GERD: heartburn 4x/week despite dietary changes — starting Omeprazole 20mg daily.',
 '{"subjective":"TSH 5.2 elevated, GERD 4x/week not responding to diet","objective":"TSH 5.2, free T4 0.82, BMP normal, BP 128/82","assessment":"Hypothyroidism underdosed on 50mcg, GERD PPI indicated","plan":"Levothyroxine 62.5mcg, start Omeprazole 20mg QD, recheck TSH 6wks, f/u 6wks"}',
 '2022-04-06T12:00:00+00:00','2022-04-06T08:00:00+00:00'),

('c1c00003-0000-0000-0000-c1c000000000','22222222-2222-2222-2222-222222222222','cccccccc-cccc-cccc-cccc-cccccccccccc',
 'Knee OA Management and PT Referral','completed',
 'Bilateral knee OA 2021 X-rays reviewed: grade II medial compartment. Current pain 6/10. Morning stiffness 20-25 min. Ibuprofen 400mg PRN with food started (aspirin intolerant). Calcium+D3 600mg/400IU BID for bone health. PT referral placed.',
 '{"subjective":"Knee OA 6/10 bilateral, morning stiffness 20-25min, aspirin intolerant","objective":"Knee crepitus bilateral no effusion, X-ray grade II OA medial","assessment":"Bilateral knee OA grade II, aspirin intolerant use Ibuprofen with food","plan":"Ibuprofen 400mg PRN with food, Calcium+D3 BID, PT referral, f/u 3mo"}',
 '2022-06-20T12:00:00+00:00','2022-06-20T08:00:00+00:00'),

('c1c00004-0000-0000-0000-c1c000000000','22222222-2222-2222-2222-222222222222','cccccccc-cccc-cccc-cccc-cccccccccccc',
 'Thyroid Uptitration and GERD Review','completed',
 'TSH recheck 3.8 on 62.5mcg — improving. Uptitrating to 75mcg. GERD: heartburn once per week on Omeprazole — much improved. PT session 4 of 8, knee pain 4/10. Energy somewhat better. Cold intolerance persisting.',
 '{"subjective":"TSH 3.8 improving, GERD 1x/wk on Omeprazole, knee 4/10 improving with PT","objective":"TSH 3.8, BP 126/80, knee pain 4/10","assessment":"Hypothyroidism improving, GERD controlled, OA improving","plan":"Levothyroxine 75mcg, continue Omeprazole, complete PT, recheck TSH 8wks, f/u 8wks"}',
 '2022-08-15T12:00:00+00:00','2022-08-15T08:00:00+00:00'),

('c1c00005-0000-0000-0000-c1c000000000','22222222-2222-2222-2222-222222222222','cccccccc-cccc-cccc-cccc-cccccccccccc',
 'Annual Review and Thyroid Optimization','completed',
 'TSH 2.6 on Levothyroxine 75mcg — approaching target. Energy improved. Cold intolerance resolving. PT completed — knee pain 3/10. Ibuprofen twice weekly. GERD controlled. Lipid panel TC 202, LDL 122 — to monitor with lifestyle.',
 '{"subjective":"TSH 2.6 improving on 75mcg, energy better, knee 3/10 post-PT, GERD controlled","objective":"TSH 2.6, BP 124/78, knee 3/10 no effusion, LDL 122","assessment":"Hypothyroidism near optimal, OA well managed post-PT, GERD controlled","plan":"Continue Levothyroxine 75mcg, Omeprazole, Ca+D3, Ibuprofen PRN, monitor LDL, f/u 3mo"}',
 '2022-10-03T12:00:00+00:00','2022-10-03T08:00:00+00:00'),

('c1c00006-0000-0000-0000-c1c000000000','22222222-2222-2222-2222-222222222222','cccccccc-cccc-cccc-cccc-cccccccccccc',
 'Year-End Assessment 2022','completed',
 'Year-end review. TSH 2.2 — good control on 75mcg. GERD: no heartburn past 3 weeks. Knee: pain 2-3/10, walking 20 min daily. Weight down 4 lbs since February. Annual labs normal except LDL 118 — lifestyle focus. Ca+D3 compliance good.',
 '{"subjective":"TSH 2.2, GERD in remission, knee 2-3/10, weight -4 lbs, LDL 118","objective":"TSH 2.2, BP 122/78, knee pain 2-3/10, LDL 118","assessment":"Hypothyroidism well controlled, GERD remission, OA well managed","plan":"Continue all meds, LDL diet focus, DEXA 2023, annual review Jan 2023, f/u 3mo"}',
 '2022-12-07T12:00:00+00:00','2022-12-07T08:00:00+00:00'),

-- ── CAROL 2023 ──
('c1c00007-0000-0000-0000-c1c000000000','22222222-2222-2222-2222-222222222222','cccccccc-cccc-cccc-cccc-cccccccccccc',
 'New Year Review and DEXA Planning','completed',
 'January 2023. TSH 2.0 — optimal. Energy excellent vs initial visit. Knee pain 2/10. No heartburn on Omeprazole. LDL 114 improving. DEXA ordered. Perimenopausal symptoms noted — irregular cycles, hot flashes. Gynecology referral placed.',
 '{"subjective":"TSH optimal 2.0, knee 2/10, GERD controlled, perimenopausal symptoms noted","objective":"TSH 2.0, BP 120/76, knee 2/10, LDL 114","assessment":"All conditions optimally managed, perimenopause emerging — gyne referral","plan":"Continue all meds, DEXA scan ordered, gyne referral, LDL dietary focus, f/u 3mo"}',
 '2023-02-01T12:00:00+00:00','2023-02-01T08:00:00+00:00'),

('c1c00008-0000-0000-0000-c1c000000000','22222222-2222-2222-2222-222222222222','cccccccc-cccc-cccc-cccc-cccccccccccc',
 'DEXA Results and Bone Health Plan','completed',
 'DEXA results: T-score spine -1.0, hip -0.8 — osteopenia. Appropriate for perimenopausal status. Ca+D3 supplementation appropriate. Increasing weight-bearing exercise recommended. LDL 108 improving. Knee stable 2/10. TSH 2.1.',
 '{"subjective":"DEXA reviewed, LDL improving, knee stable, gyne referral accepted","objective":"DEXA T-score -1.0 spine -0.8 hip osteopenia, LDL 108, TSH 2.1","assessment":"Osteopenia noted, hypothyroidism optimal, OA stable, GERD controlled","plan":"Continue Ca+D3, weight-bearing exercise, continue all meds, DEXA repeat 2 yrs, f/u 3mo"}',
 '2023-04-12T12:00:00+00:00','2023-04-12T08:00:00+00:00'),

('c1c00009-0000-0000-0000-c1c000000000','22222222-2222-2222-2222-222222222222','cccccccc-cccc-cccc-cccc-cccccccccccc',
 'Mid-Year Review - Yoga Started','completed',
 'Mid-year review. TSH 1.9 — optimal. Knee pain 1-2/10 — excellent. Started yoga 2x/week. GERD: no symptoms for 2 months. LDL 104. Weight down 2 lbs. BP 118/74. All conditions tracking well.',
 '{"subjective":"All conditions excellent — TSH 1.9, knee 1-2/10, GERD asymptomatic, yoga started","objective":"BP 118/74, TSH 1.9, LDL 104, weight -6 lbs from baseline","assessment":"All three conditions optimally managed, excellent lifestyle engagement","plan":"Continue all meds unchanged, f/u 3mo, annual labs October"}',
 '2023-06-21T12:00:00+00:00','2023-06-21T08:00:00+00:00'),

('c1c00010-0000-0000-0000-c1c000000000','22222222-2222-2222-2222-222222222222','cccccccc-cccc-cccc-cccc-cccccccccccc',
 'Quarterly Review - Travel GERD Relapse','completed',
 'Quarterly visit. GERD: mild return of heartburn once per week with increased travel and restaurant meals. Knee: 2/10, reduced yoga with travel. TSH stable. Reinforced dietary GERD mods for travel. Knee home exercise reviewed.',
 '{"subjective":"GERD mild return 1x/wk travel-related, knee 2/10 reduced yoga","objective":"BP 120/76, TSH 2.0, knee 2/10 no effusion","assessment":"GERD mild relapse lifestyle-related, OA stable, hypothyroidism optimal","plan":"Reinforce GERD dietary measures during travel, resume yoga, continue all meds, f/u 3mo"}',
 '2023-08-30T12:00:00+00:00','2023-08-30T08:00:00+00:00'),

('c1c00011-0000-0000-0000-c1c000000000','22222222-2222-2222-2222-222222222222','cccccccc-cccc-cccc-cccc-cccccccccccc',
 'Annual Comprehensive Review 2023','completed',
 'Annual labs: TSH 1.8, LDL 112, TC 188, HbA1c 5.4 non-diabetic. BP 118/74. Knee pain 1-2/10. GERD controlled. Yoga 2x/week, walking 30 min daily. All conditions well managed. Gyne: monitoring perimenopause, no hormone therapy started.',
 '{"subjective":"Annual review — excellent across all conditions, yoga walking routine established","objective":"TSH 1.8, LDL 112, BP 118/74, knee 1-2/10, HbA1c 5.4","assessment":"All three conditions well managed, osteopenia stable on supplements","plan":"Continue all meds, DEXA 2025, annual labs Jan 2024, gyne f/u, f/u 3mo"}',
 '2023-10-18T12:00:00+00:00','2023-10-18T08:00:00+00:00'),

('c1c00012-0000-0000-0000-c1c000000000','22222222-2222-2222-2222-222222222222','cccccccc-cccc-cccc-cccc-cccccccccccc',
 'Year-End Review 2023','completed',
 'Year-end 2023. TSH 2.0. GERD controlled. Knee pain 1/10 — best to date. BP 116/72. Weight down 8 lbs from first visit Feb 2022. Yoga 3x/week, walking 40 min daily. Remarkable transformation over 22 months of care.',
 '{"subjective":"Best health since joining practice — knee 1/10, TSH optimal, GERD remission","objective":"BP 116/72, TSH 2.0, knee 1/10, weight -8 lbs from baseline","assessment":"Hypothyroidism optimal, OA excellent control, GERD in remission","plan":"Continue all meds unchanged, annual labs Jan 2024, DEXA repeat 2025, f/u 3mo"}',
 '2023-12-13T12:00:00+00:00','2023-12-13T08:00:00+00:00')

ON CONFLICT DO NOTHING;


-- ─────────────────────────────────────────────────────────────────────────────
-- 2. VISIT SUMMARIES — 36 rows matching sessions above
-- ─────────────────────────────────────────────────────────────────────────────

INSERT INTO visit_summaries (id, session_id, patient_id, doctor_name, visit_date, summary_text, recommendations, created_at) VALUES

-- Alice 2022
('ab1c0001-0000-0000-0000-ab1c00000000','a1a00001-0000-0000-0000-a1a000000000','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Dr. John Smith','2022-01-15','GP referral evaluation. BP 152/96 confirmed elevated. MVP known. Labs ordered to establish hypertension diagnosis.','["Complete BMP, CBC, urinalysis, lipid panel","Begin DASH diet and sodium restriction under 2g/day","Home BP monitor purchased and log started","Return in 6 weeks"]','2022-01-15T13:00:00+00:00'),
('ab1c0002-0000-0000-0000-ab1c00000000','a1a00002-0000-0000-0000-a1a000000000','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Dr. John Smith','2022-03-10','Essential hypertension confirmed. Labs normal. Lisinopril 10mg initiated.','["Start Lisinopril 10mg once daily","Continue DASH diet and low-sodium eating","Maintain daily home BP log","Return in 8 weeks"]','2022-03-10T13:00:00+00:00'),
('ab1c0003-0000-0000-0000-ab1c00000000','a1a00003-0000-0000-0000-a1a000000000','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Dr. John Smith','2022-05-20','BP improved on Lisinopril but not at target. Metoprolol added for BP and palpitations. Echo ordered.','["Add Metoprolol 25mg twice daily","Order echocardiogram for MVP reassessment","Continue home BP log","Return in 8 weeks"]','2022-05-20T13:00:00+00:00'),
('ab1c0004-0000-0000-0000-ab1c00000000','a1a00004-0000-0000-0000-a1a000000000','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Dr. John Smith','2022-07-14','Echo: MVP stable EF 62% trace MR. BP 128/82 on dual therapy. Excellent response.','["Continue Lisinopril 10mg and Metoprolol 25mg BID","Recheck BMP in 3 months","Maintain home BP log","Return in 3 months"]','2022-07-14T13:00:00+00:00'),
('ab1c0005-0000-0000-0000-ab1c00000000','a1a00005-0000-0000-0000-a1a000000000','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Dr. John Smith','2022-09-08','BP well controlled 126/80 avg. Labs stable. Stress insomnia addressed.','["Continue all medications unchanged","Practice sleep hygiene techniques provided","Reduce caffeine after 2pm","Return in 3 months"]','2022-09-08T13:00:00+00:00'),
('ab1c0006-0000-0000-0000-ab1c00000000','a1a00006-0000-0000-0000-a1a000000000','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Dr. John Smith','2022-11-22','Annual review excellent. All labs normal. Weight loss 4 lbs. BP optimal.','["Continue Lisinopril 10mg and Metoprolol 25mg BID","Repeat echocardiogram first half 2023","Annual labs completed — next in 12 months","Return in 3 months"]','2022-11-22T13:00:00+00:00'),

-- Alice 2023
('ab1c0007-0000-0000-0000-ab1c00000000','a1a00007-0000-0000-0000-a1a000000000','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Dr. John Smith','2023-01-18','New year review. BP optimal on home log. Fatigue noted, monitoring.','["Continue all medications unchanged","Schedule echocardiogram for March","Monitor energy and mood at next visit","Return in 8 weeks"]','2023-01-18T13:00:00+00:00'),
('ab1c0008-0000-0000-0000-ab1c00000000','a1a00008-0000-0000-0000-a1a000000000','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Dr. John Smith','2023-03-14','Echo MVP stable EF 63%. Lipids normal. Health anxiety emerging.','["Continue Lisinopril 10mg and Metoprolol 25mg BID","Formally assess anxiety at next visit","Lipids recheck in 12 months","Return in 3 months"]','2023-03-14T13:00:00+00:00'),
('ab1c0009-0000-0000-0000-ab1c00000000','a1a00009-0000-0000-0000-a1a000000000','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Dr. John Smith','2023-05-09','Anxiety assessed GAD-7 11 moderate. Patient prefers lifestyle approach first.','["Implement mindfulness and relaxation techniques","Use provided sleep hygiene resources","Continue all cardiac medications","Reassess anxiety in 6 weeks"]','2023-05-09T13:00:00+00:00'),
('ab1c0010-0000-0000-0000-ab1c00000000','a1a00010-0000-0000-0000-a1a000000000','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Dr. John Smith','2023-07-25','Anxiety not improved on lifestyle. Patient now open to SSRI. Escitalopram being coordinated with GP.','["Escitalopram 10mg starting via GP coordination","Continue Lisinopril 10mg and Metoprolol 25mg BID","Monitor for SSRI initiation side effects","Return in 6 weeks"]','2023-07-25T13:00:00+00:00'),
('ab1c0011-0000-0000-0000-ab1c00000000','a1a00011-0000-0000-0000-a1a000000000','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Dr. John Smith','2023-09-12','4 weeks Escitalopram — anxiety improving, GAD-7 7. Nausea resolved.','["Continue Escitalopram 10mg daily","Continue all cardiac medications unchanged","Monitor mood and sleep quality","Return in 8 weeks for full SSRI assessment"]','2023-09-12T13:00:00+00:00'),
('ab1c0012-0000-0000-0000-ab1c00000000','a1a00012-0000-0000-0000-a1a000000000','aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa','Dr. John Smith','2023-11-28','Year-end review. All three conditions well managed. GAD-7 4. BP optimal.','["Continue Escitalopram 10mg, Lisinopril 10mg, Metoprolol 25mg BID","Echocardiogram planned early 2024","Annual labs completed","Return in 3 months"]','2023-11-28T13:00:00+00:00'),

-- Bob 2022
('ab1c0013-0000-0000-0000-ab1c00000000','b1b00001-0000-0000-0000-b1b000000000','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','Dr. John Smith','2022-02-10','New patient with CAD, T2DM, hyperlipidemia. Initiating comprehensive medical management.','["Atorvastatin uptitrated to 40mg nightly","Lisinopril 5mg daily added for cardio-renal protection","HbA1c, lipid panel, BMP ordered","Dietary counseling referral placed","Return in 6 weeks"]','2022-02-10T13:00:00+00:00'),
('ab1c0014-0000-0000-0000-ab1c00000000','b1b00002-0000-0000-0000-b1b000000000','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','Dr. John Smith','2022-04-05','HbA1c 8.5. Metformin increased to 1000mg BID. BP improving on Lisinopril.','["Metformin increased to 1000mg twice daily with meals","Continue Atorvastatin 40mg nightly","Continue Lisinopril 5mg and Aspirin 81mg","Attend dietary counseling appointment","Return in 8 weeks"]','2022-04-05T13:00:00+00:00'),
('ab1c0015-0000-0000-0000-ab1c00000000','b1b00003-0000-0000-0000-b1b000000000','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','Dr. John Smith','2022-06-15','LDL improved to 108 on Atorvastatin 40mg. HbA1c 8.2 improving.','["Continue all medications unchanged","Focus on reducing refined carbohydrates and sugars","HbA1c recheck in 3 months","Return in 3 months"]','2022-06-15T13:00:00+00:00'),
('ab1c0016-0000-0000-0000-ab1c00000000','b1b00004-0000-0000-0000-b1b000000000','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','Dr. John Smith','2022-08-20','CAD stable, exertional dyspnea improving. Stress test planned Q1 2023.','["Continue all four medications unchanged","Schedule treadmill stress test for Q1 2023","Start 15-minute daily walking program","Return in 3 months"]','2022-08-20T13:00:00+00:00'),
('ab1c0017-0000-0000-0000-ab1c00000000','b1b00005-0000-0000-0000-b1b000000000','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','Dr. John Smith','2022-10-12','HbA1c 8.5 unchanged. LDL 92 near goal. Dietary commitment reinforced.','["Continue Metformin 1000mg BID and all medications","Intensify dietary carbohydrate restriction","Ophthalmology referral for diabetic eye check","Consider adding diabetes agent if HbA1c unchanged in 6 months","Return in 3 months"]','2022-10-12T13:00:00+00:00'),
('ab1c0018-0000-0000-0000-ab1c00000000','b1b00006-0000-0000-0000-b1b000000000','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','Dr. John Smith','2022-12-07','Annual review. LDL at goal 88. HbA1c 8.3 primary concern. Ophthalmology referral placed.','["Continue all four medications unchanged","Ophthalmology appointment confirmed for diabetic screening","Begin structured walking program","Stress test Q1 2023","Return in 3 months"]','2022-12-07T13:00:00+00:00'),

-- Bob 2023
('ab1c0019-0000-0000-0000-ab1c00000000','b1b00007-0000-0000-0000-b1b000000000','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','Dr. John Smith','2023-02-08','HbA1c 8.2 slight improvement. Walking started. Stress test June.','["Continue all medications unchanged","Increase post-dinner walk to 20 minutes","HbA1c recheck in May","Stress test scheduled for June 2023","Return in 3 months"]','2023-02-08T13:00:00+00:00'),
('ab1c0020-0000-0000-0000-ab1c00000000','b1b00008-0000-0000-0000-b1b000000000','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','Dr. John Smith','2023-04-19','HbA1c 7.8 major improvement. Walking 25 min daily. Excellent progress.','["Continue all medications unchanged","Maintain daily 25-minute post-dinner walk","Target HbA1c below 7.0 by year end","Return in 8 weeks, stress test June"]','2023-04-19T13:00:00+00:00'),
('ab1c0021-0000-0000-0000-ab1c00000000','b1b00009-0000-0000-0000-b1b000000000','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','Dr. John Smith','2023-06-14','Stress test 7 METs negative. CAD medically stable. HbA1c 7.6.','["Continue all medications — no intervention needed","Annual stress test planned 2024","Continue daily walking and dietary program","Return in 3 months"]','2023-06-14T13:00:00+00:00'),
('ab1c0022-0000-0000-0000-ab1c00000000','b1b00010-0000-0000-0000-b1b000000000','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','Dr. John Smith','2023-08-23','HbA1c 7.4, cycling 10 mi/wk. Exertional dyspnea resolved.','["Continue all medications unchanged","Increase cycling gradually to 15 miles per week","Ophthalmology appointment October","Return in 3 months"]','2023-08-23T13:00:00+00:00'),
('ab1c0023-0000-0000-0000-ab1c00000000','b1b00011-0000-0000-0000-b1b000000000','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','Dr. John Smith','2023-10-10','Annual labs: HbA1c 7.2, LDL 84. Ophthalmology: no retinopathy.','["Continue all four medications unchanged","Target HbA1c below 7.0 in Q1 2024","Annual stress test planned January 2024","Return in 3 months"]','2023-10-10T13:00:00+00:00'),
('ab1c0024-0000-0000-0000-ab1c00000000','b1b00012-0000-0000-0000-b1b000000000','bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb','Dr. John Smith','2023-12-05','Year-end: HbA1c 7.1 best ever. Weight -10 lbs. Cycling 15 mi/wk.','["Continue all medications unchanged","Full labs and stress test January 2024","Continue cycling and daily walking","Return in 6 months or sooner if symptoms"]','2023-12-05T13:00:00+00:00'),

-- Carol 2022
('ab1c0025-0000-0000-0000-ab1c00000000','c1c00001-0000-0000-0000-c1c000000000','cccccccc-cccc-cccc-cccc-cccccccccccc','Dr. Sarah Jones','2022-02-14','New patient evaluation. Hypothyroidism underdosed, GERD unmanaged, bilateral knee OA.','["Order TSH, free T4, BMP","Continue Levothyroxine 50mcg pending labs","Begin GERD dietary modifications — avoid coffee, spicy food, large evening meals","Knee X-ray review to be discussed","Return in 6 weeks"]','2022-02-14T13:00:00+00:00'),
('ab1c0026-0000-0000-0000-ab1c00000000','c1c00002-0000-0000-0000-c1c000000000','cccccccc-cccc-cccc-cccc-cccccccccccc','Dr. Sarah Jones','2022-04-06','TSH 5.2 elevated. Levothyroxine increased. GERD: PPI started.','["Levothyroxine increased to 62.5mcg daily on empty stomach","Start Omeprazole 20mg 30 min before breakfast","Avoid Calcium supplements within 4 hours of Levothyroxine","TSH recheck in 6 weeks","Return in 6 weeks"]','2022-04-06T13:00:00+00:00'),
('ab1c0027-0000-0000-0000-ab1c00000000','c1c00003-0000-0000-0000-c1c000000000','cccccccc-cccc-cccc-cccc-cccccccccccc','Dr. Sarah Jones','2022-06-20','Knee OA grade II confirmed. Ibuprofen PRN and Ca+D3 started. PT referral.','["Ibuprofen 400mg with food as needed for knee pain — maximum 3x daily","Calcium + Vitamin D3 600mg/400IU twice daily with meals","Physical therapy referral — 8 sessions","Continue Omeprazole and Levothyroxine","Return in 3 months"]','2022-06-20T13:00:00+00:00'),
('ab1c0028-0000-0000-0000-ab1c00000000','c1c00004-0000-0000-0000-c1c000000000','cccccccc-cccc-cccc-cccc-cccccccccccc','Dr. Sarah Jones','2022-08-15','TSH 3.8 improving. Levothyroxine increased to 75mcg. GERD much better.','["Levothyroxine increased to 75mcg daily","Continue Omeprazole 20mg and all supplements","Complete remaining PT sessions","TSH recheck in 8 weeks","Return in 8 weeks"]','2022-08-15T13:00:00+00:00'),
('ab1c0029-0000-0000-0000-ab1c00000000','c1c00005-0000-0000-0000-c1c000000000','cccccccc-cccc-cccc-cccc-cccccccccccc','Dr. Sarah Jones','2022-10-03','TSH 2.6 approaching target. PT complete, knee 3/10. GERD controlled.','["Continue Levothyroxine 75mcg, Omeprazole 20mg, Calcium+D3, Ibuprofen PRN","Home knee exercise program from PT","Monitor LDL with dietary changes","Return in 3 months"]','2022-10-03T13:00:00+00:00'),
('ab1c0030-0000-0000-0000-ab1c00000000','c1c00006-0000-0000-0000-c1c000000000','cccccccc-cccc-cccc-cccc-cccccccccccc','Dr. Sarah Jones','2022-12-07','Year-end: TSH 2.2, GERD in remission, knee 2-3/10, weight -4 lbs.','["Continue all medications unchanged","Focus on LDL reduction through diet","DEXA scan ordered for bone density","Annual review January 2023","Return in 3 months"]','2022-12-07T13:00:00+00:00'),

-- Carol 2023
('ab1c0031-0000-0000-0000-ab1c00000000','c1c00007-0000-0000-0000-c1c000000000','cccccccc-cccc-cccc-cccc-cccccccccccc','Dr. Sarah Jones','2023-02-01','New year review. TSH optimal 2.0. Perimenopausal symptoms noted. DEXA ordered.','["Continue all medications unchanged","DEXA scan appointment confirmed","Gynecology referral for perimenopausal evaluation","Continue dietary LDL reduction","Return in 3 months"]','2023-02-01T13:00:00+00:00'),
('ab1c0032-0000-0000-0000-ab1c00000000','c1c00008-0000-0000-0000-c1c000000000','cccccccc-cccc-cccc-cccc-cccccccccccc','Dr. Sarah Jones','2023-04-12','DEXA: osteopenia T-score -1.0. Calcium+D3 appropriate. Weight-bearing exercise added.','["Continue Calcium+D3 600mg/400IU twice daily","Add 3x weekly weight-bearing exercise — walking, light weights","Continue all other medications","DEXA repeat in 2 years","Return in 3 months"]','2023-04-12T13:00:00+00:00'),
('ab1c0033-0000-0000-0000-ab1c00000000','c1c00009-0000-0000-0000-c1c000000000','cccccccc-cccc-cccc-cccc-cccccccccccc','Dr. Sarah Jones','2023-06-21','Mid-year: all conditions excellent. Yoga started, GERD asymptomatic.','["Continue all medications unchanged","Maintain yoga 2x weekly and daily walking","Annual labs in October","Return in 3 months"]','2023-06-21T13:00:00+00:00'),
('ab1c0034-0000-0000-0000-ab1c00000000','c1c00010-0000-0000-0000-c1c000000000','cccccccc-cccc-cccc-cccc-cccccccccccc','Dr. Sarah Jones','2023-08-30','GERD mild relapse with travel. Knee stable. Lifestyle reinforcement.','["Apply GERD dietary rules during travel — avoid trigger foods","Resume yoga on return from travel","Continue all medications unchanged","Return in 3 months"]','2023-08-30T13:00:00+00:00'),
('ab1c0035-0000-0000-0000-ab1c00000000','c1c00011-0000-0000-0000-c1c000000000','cccccccc-cccc-cccc-cccc-cccccccccccc','Dr. Sarah Jones','2023-10-18','Annual review: TSH 1.8, LDL 112, all conditions well managed.','["Continue all medications unchanged","Increase weight-bearing exercise for bone density","DEXA repeat 2025","Annual labs January 2024","Return in 3 months"]','2023-10-18T13:00:00+00:00'),
('ab1c0036-0000-0000-0000-ab1c00000000','c1c00012-0000-0000-0000-c1c000000000','cccccccc-cccc-cccc-cccc-cccccccccccc','Dr. Sarah Jones','2023-12-13','Year-end: knee 1/10, TSH 2.0, GERD remission. Weight -8 lbs.','["Continue all medications unchanged","Annual labs January 2024","DEXA repeat 2025","Annual review January 2024","Return in 3 months or sooner if needed"]','2023-12-13T13:00:00+00:00')

ON CONFLICT DO NOTHING;


-- ─────────────────────────────────────────────────────────────────────────────
-- 3. ENCOUNTER ANALYSES — 36 rows matching sessions above
-- ─────────────────────────────────────────────────────────────────────────────

INSERT INTO encounter_analyses (id, session_id, status, differential_diagnoses, extracted_allergies, extracted_medications, created_at) VALUES

-- Alice 2022
('ac1e0001-0000-0000-0000-ac1e00000000','a1a00001-0000-0000-0000-a1a000000000','completed','[{"diagnosis":"Essential Hypertension","confidence":0.88},{"diagnosis":"Mitral Valve Prolapse","confidence":0.92}]','[{"name":"Penicillin","severity":"severe"},{"name":"Shellfish","severity":"moderate"}]','[]','2022-01-15T14:00:00+00:00'),
('ac1e0002-0000-0000-0000-ac1e00000000','a1a00002-0000-0000-0000-a1a000000000','completed','[{"diagnosis":"Essential Hypertension","confidence":0.95},{"diagnosis":"Mitral Valve Prolapse","confidence":0.90}]','[{"name":"Penicillin","severity":"severe"},{"name":"Shellfish","severity":"moderate"}]','[{"name":"Lisinopril","dosage":"10mg"}]','2022-03-10T14:00:00+00:00'),
('ac1e0003-0000-0000-0000-ac1e00000000','a1a00003-0000-0000-0000-a1a000000000','completed','[{"diagnosis":"Essential Hypertension","confidence":0.95},{"diagnosis":"Mitral Valve Prolapse","confidence":0.90}]','[{"name":"Penicillin","severity":"severe"}]','[{"name":"Lisinopril","dosage":"10mg"},{"name":"Metoprolol","dosage":"25mg"}]','2022-05-20T14:00:00+00:00'),
('ac1e0004-0000-0000-0000-ac1e00000000','a1a00004-0000-0000-0000-a1a000000000','completed','[{"diagnosis":"Essential Hypertension","confidence":0.96},{"diagnosis":"Mitral Valve Prolapse","confidence":0.93}]','[{"name":"Penicillin","severity":"severe"},{"name":"Shellfish","severity":"moderate"}]','[{"name":"Lisinopril","dosage":"10mg"},{"name":"Metoprolol","dosage":"25mg"}]','2022-07-14T14:00:00+00:00'),
('ac1e0005-0000-0000-0000-ac1e00000000','a1a00005-0000-0000-0000-a1a000000000','completed','[{"diagnosis":"Essential Hypertension","confidence":0.96},{"diagnosis":"Mitral Valve Prolapse","confidence":0.91}]','[{"name":"Penicillin","severity":"severe"}]','[{"name":"Lisinopril","dosage":"10mg"},{"name":"Metoprolol","dosage":"25mg"}]','2022-09-08T14:00:00+00:00'),
('ac1e0006-0000-0000-0000-ac1e00000000','a1a00006-0000-0000-0000-a1a000000000','completed','[{"diagnosis":"Essential Hypertension","confidence":0.97},{"diagnosis":"Mitral Valve Prolapse","confidence":0.92}]','[{"name":"Penicillin","severity":"severe"},{"name":"Shellfish","severity":"moderate"}]','[{"name":"Lisinopril","dosage":"10mg"},{"name":"Metoprolol","dosage":"25mg"}]','2022-11-22T14:00:00+00:00'),

-- Alice 2023
('ac1e0007-0000-0000-0000-ac1e00000000','a1a00007-0000-0000-0000-a1a000000000','completed','[{"diagnosis":"Essential Hypertension","confidence":0.97},{"diagnosis":"Mitral Valve Prolapse","confidence":0.92}]','[{"name":"Penicillin","severity":"severe"}]','[{"name":"Lisinopril","dosage":"10mg"},{"name":"Metoprolol","dosage":"25mg"}]','2023-01-18T14:00:00+00:00'),
('ac1e0008-0000-0000-0000-ac1e00000000','a1a00008-0000-0000-0000-a1a000000000','completed','[{"diagnosis":"Essential Hypertension","confidence":0.97},{"diagnosis":"Mitral Valve Prolapse","confidence":0.93}]','[{"name":"Penicillin","severity":"severe"},{"name":"Shellfish","severity":"moderate"}]','[{"name":"Lisinopril","dosage":"10mg"},{"name":"Metoprolol","dosage":"25mg"}]','2023-03-14T14:00:00+00:00'),
('ac1e0009-0000-0000-0000-ac1e00000000','a1a00009-0000-0000-0000-a1a000000000','completed','[{"diagnosis":"Generalized Anxiety Disorder","confidence":0.87},{"diagnosis":"Essential Hypertension","confidence":0.97},{"diagnosis":"Mitral Valve Prolapse","confidence":0.92}]','[{"name":"Penicillin","severity":"severe"}]','[{"name":"Lisinopril","dosage":"10mg"},{"name":"Metoprolol","dosage":"25mg"}]','2023-05-09T14:00:00+00:00'),
('ac1e0010-0000-0000-0000-ac1e00000000','a1a00010-0000-0000-0000-a1a000000000','completed','[{"diagnosis":"Generalized Anxiety Disorder","confidence":0.91},{"diagnosis":"Essential Hypertension","confidence":0.97}]','[{"name":"Penicillin","severity":"severe"},{"name":"Shellfish","severity":"moderate"}]','[{"name":"Lisinopril","dosage":"10mg"},{"name":"Metoprolol","dosage":"25mg"},{"name":"Escitalopram","dosage":"10mg (pending)"}]','2023-07-25T14:00:00+00:00'),
('ac1e0011-0000-0000-0000-ac1e00000000','a1a00011-0000-0000-0000-a1a000000000','completed','[{"diagnosis":"Generalized Anxiety Disorder","confidence":0.92},{"diagnosis":"Essential Hypertension","confidence":0.97},{"diagnosis":"Mitral Valve Prolapse","confidence":0.92}]','[{"name":"Penicillin","severity":"severe"}]','[{"name":"Lisinopril","dosage":"10mg"},{"name":"Metoprolol","dosage":"25mg"},{"name":"Escitalopram","dosage":"10mg"}]','2023-09-12T14:00:00+00:00'),
('ac1e0012-0000-0000-0000-ac1e00000000','a1a00012-0000-0000-0000-a1a000000000','completed','[{"diagnosis":"Essential Hypertension","confidence":0.97},{"diagnosis":"Generalized Anxiety Disorder","confidence":0.93},{"diagnosis":"Mitral Valve Prolapse","confidence":0.91}]','[{"name":"Penicillin","severity":"severe"},{"name":"Shellfish","severity":"moderate"}]','[{"name":"Lisinopril","dosage":"10mg"},{"name":"Metoprolol","dosage":"25mg"},{"name":"Escitalopram","dosage":"10mg"}]','2023-11-28T14:00:00+00:00'),

-- Bob 2022
('ac1e0013-0000-0000-0000-ac1e00000000','b1b00001-0000-0000-0000-b1b000000000','completed','[{"diagnosis":"Coronary Artery Disease","confidence":0.97},{"diagnosis":"Type 2 Diabetes Mellitus","confidence":0.96},{"diagnosis":"Hyperlipidemia","confidence":0.95}]','[{"name":"Sulfonamides","severity":"moderate"},{"name":"Latex","severity":"mild"}]','[{"name":"Aspirin","dosage":"81mg"},{"name":"Atorvastatin","dosage":"40mg"},{"name":"Metformin","dosage":"500mg"},{"name":"Lisinopril","dosage":"5mg"}]','2022-02-10T14:00:00+00:00'),
('ac1e0014-0000-0000-0000-ac1e00000000','b1b00002-0000-0000-0000-b1b000000000','completed','[{"diagnosis":"Type 2 Diabetes Mellitus","confidence":0.96},{"diagnosis":"Coronary Artery Disease","confidence":0.97},{"diagnosis":"Hyperlipidemia","confidence":0.95}]','[{"name":"Sulfonamides","severity":"moderate"}]','[{"name":"Aspirin","dosage":"81mg"},{"name":"Atorvastatin","dosage":"40mg"},{"name":"Metformin","dosage":"1000mg"},{"name":"Lisinopril","dosage":"5mg"}]','2022-04-05T14:00:00+00:00'),
('ac1e0015-0000-0000-0000-ac1e00000000','b1b00003-0000-0000-0000-b1b000000000','completed','[{"diagnosis":"Type 2 Diabetes Mellitus","confidence":0.96},{"diagnosis":"Hyperlipidemia","confidence":0.95},{"diagnosis":"Coronary Artery Disease","confidence":0.97}]','[{"name":"Sulfonamides","severity":"moderate"},{"name":"Latex","severity":"mild"}]','[{"name":"Metformin","dosage":"1000mg"},{"name":"Atorvastatin","dosage":"40mg"},{"name":"Aspirin","dosage":"81mg"},{"name":"Lisinopril","dosage":"5mg"}]','2022-06-15T14:00:00+00:00'),
('ac1e0016-0000-0000-0000-ac1e00000000','b1b00004-0000-0000-0000-b1b000000000','completed','[{"diagnosis":"Coronary Artery Disease","confidence":0.97},{"diagnosis":"Type 2 Diabetes Mellitus","confidence":0.96}]','[{"name":"Latex","severity":"mild"}]','[{"name":"Aspirin","dosage":"81mg"},{"name":"Atorvastatin","dosage":"40mg"},{"name":"Metformin","dosage":"1000mg"},{"name":"Lisinopril","dosage":"5mg"}]','2022-08-20T14:00:00+00:00'),
('ac1e0017-0000-0000-0000-ac1e00000000','b1b00005-0000-0000-0000-b1b000000000','completed','[{"diagnosis":"Type 2 Diabetes Mellitus","confidence":0.96},{"diagnosis":"Coronary Artery Disease","confidence":0.97},{"diagnosis":"Hyperlipidemia","confidence":0.95}]','[{"name":"Sulfonamides","severity":"moderate"}]','[{"name":"Metformin","dosage":"1000mg"},{"name":"Atorvastatin","dosage":"40mg"},{"name":"Aspirin","dosage":"81mg"},{"name":"Lisinopril","dosage":"5mg"}]','2022-10-12T14:00:00+00:00'),
('ac1e0018-0000-0000-0000-ac1e00000000','b1b00006-0000-0000-0000-b1b000000000','completed','[{"diagnosis":"Coronary Artery Disease","confidence":0.97},{"diagnosis":"Type 2 Diabetes Mellitus","confidence":0.96},{"diagnosis":"Hyperlipidemia","confidence":0.96}]','[{"name":"Sulfonamides","severity":"moderate"},{"name":"Latex","severity":"mild"}]','[{"name":"Aspirin","dosage":"81mg"},{"name":"Atorvastatin","dosage":"40mg"},{"name":"Metformin","dosage":"1000mg"},{"name":"Lisinopril","dosage":"5mg"}]','2022-12-07T14:00:00+00:00'),

-- Bob 2023
('ac1e0019-0000-0000-0000-ac1e00000000','b1b00007-0000-0000-0000-b1b000000000','completed','[{"diagnosis":"Type 2 Diabetes Mellitus","confidence":0.96},{"diagnosis":"Coronary Artery Disease","confidence":0.97}]','[{"name":"Sulfonamides","severity":"moderate"}]','[{"name":"Metformin","dosage":"1000mg"},{"name":"Aspirin","dosage":"81mg"},{"name":"Atorvastatin","dosage":"40mg"},{"name":"Lisinopril","dosage":"5mg"}]','2023-02-08T14:00:00+00:00'),
('ac1e0020-0000-0000-0000-ac1e00000000','b1b00008-0000-0000-0000-b1b000000000','completed','[{"diagnosis":"Type 2 Diabetes Mellitus","confidence":0.97},{"diagnosis":"Coronary Artery Disease","confidence":0.97},{"diagnosis":"Hyperlipidemia","confidence":0.96}]','[{"name":"Sulfonamides","severity":"moderate"},{"name":"Latex","severity":"mild"}]','[{"name":"Metformin","dosage":"1000mg"},{"name":"Atorvastatin","dosage":"40mg"},{"name":"Aspirin","dosage":"81mg"},{"name":"Lisinopril","dosage":"5mg"}]','2023-04-19T14:00:00+00:00'),
('ac1e0021-0000-0000-0000-ac1e00000000','b1b00009-0000-0000-0000-b1b000000000','completed','[{"diagnosis":"Coronary Artery Disease","confidence":0.97},{"diagnosis":"Type 2 Diabetes Mellitus","confidence":0.97}]','[{"name":"Latex","severity":"mild"}]','[{"name":"Aspirin","dosage":"81mg"},{"name":"Atorvastatin","dosage":"40mg"},{"name":"Metformin","dosage":"1000mg"},{"name":"Lisinopril","dosage":"5mg"}]','2023-06-14T14:00:00+00:00'),
('ac1e0022-0000-0000-0000-ac1e00000000','b1b00010-0000-0000-0000-b1b000000000','completed','[{"diagnosis":"Type 2 Diabetes Mellitus","confidence":0.97},{"diagnosis":"Coronary Artery Disease","confidence":0.97}]','[{"name":"Sulfonamides","severity":"moderate"}]','[{"name":"Metformin","dosage":"1000mg"},{"name":"Aspirin","dosage":"81mg"},{"name":"Atorvastatin","dosage":"40mg"},{"name":"Lisinopril","dosage":"5mg"}]','2023-08-23T14:00:00+00:00'),
('ac1e0023-0000-0000-0000-ac1e00000000','b1b00011-0000-0000-0000-b1b000000000','completed','[{"diagnosis":"Type 2 Diabetes Mellitus","confidence":0.97},{"diagnosis":"Coronary Artery Disease","confidence":0.97},{"diagnosis":"Hyperlipidemia","confidence":0.96}]','[{"name":"Sulfonamides","severity":"moderate"},{"name":"Latex","severity":"mild"}]','[{"name":"Aspirin","dosage":"81mg"},{"name":"Atorvastatin","dosage":"40mg"},{"name":"Metformin","dosage":"1000mg"},{"name":"Lisinopril","dosage":"5mg"}]','2023-10-10T14:00:00+00:00'),
('ac1e0024-0000-0000-0000-ac1e00000000','b1b00012-0000-0000-0000-b1b000000000','completed','[{"diagnosis":"Coronary Artery Disease","confidence":0.98},{"diagnosis":"Type 2 Diabetes Mellitus","confidence":0.97},{"diagnosis":"Hyperlipidemia","confidence":0.96}]','[{"name":"Sulfonamides","severity":"moderate"}]','[{"name":"Aspirin","dosage":"81mg"},{"name":"Atorvastatin","dosage":"40mg"},{"name":"Metformin","dosage":"1000mg"},{"name":"Lisinopril","dosage":"5mg"}]','2023-12-05T14:00:00+00:00'),

-- Carol 2022
('ac1e0025-0000-0000-0000-ac1e00000000','c1c00001-0000-0000-0000-c1c000000000','completed','[{"diagnosis":"Hypothyroidism","confidence":0.94},{"diagnosis":"Bilateral Knee Osteoarthritis","confidence":0.88},{"diagnosis":"GERD","confidence":0.82}]','[{"name":"Aspirin","severity":"mild"},{"name":"Codeine","severity":"moderate"}]','[{"name":"Levothyroxine","dosage":"50mcg"}]','2022-02-14T14:00:00+00:00'),
('ac1e0026-0000-0000-0000-ac1e00000000','c1c00002-0000-0000-0000-c1c000000000','completed','[{"diagnosis":"Hypothyroidism","confidence":0.96},{"diagnosis":"GERD","confidence":0.90}]','[{"name":"Aspirin","severity":"mild"},{"name":"Codeine","severity":"moderate"}]','[{"name":"Levothyroxine","dosage":"62.5mcg"},{"name":"Omeprazole","dosage":"20mg"}]','2022-04-06T14:00:00+00:00'),
('ac1e0027-0000-0000-0000-ac1e00000000','c1c00003-0000-0000-0000-c1c000000000','completed','[{"diagnosis":"Bilateral Knee Osteoarthritis","confidence":0.94},{"diagnosis":"Hypothyroidism","confidence":0.96},{"diagnosis":"GERD","confidence":0.88}]','[{"name":"Aspirin","severity":"mild"},{"name":"Codeine","severity":"moderate"}]','[{"name":"Levothyroxine","dosage":"62.5mcg"},{"name":"Omeprazole","dosage":"20mg"},{"name":"Ibuprofen","dosage":"400mg PRN"},{"name":"Calcium+D3","dosage":"600mg/400IU"}]','2022-06-20T14:00:00+00:00'),
('ac1e0028-0000-0000-0000-ac1e00000000','c1c00004-0000-0000-0000-c1c000000000','completed','[{"diagnosis":"Hypothyroidism","confidence":0.97},{"diagnosis":"GERD","confidence":0.91},{"diagnosis":"Osteoarthritis","confidence":0.94}]','[{"name":"Aspirin","severity":"mild"}]','[{"name":"Levothyroxine","dosage":"75mcg"},{"name":"Omeprazole","dosage":"20mg"},{"name":"Calcium+D3","dosage":"600mg/400IU"},{"name":"Ibuprofen","dosage":"400mg PRN"}]','2022-08-15T14:00:00+00:00'),
('ac1e0029-0000-0000-0000-ac1e00000000','c1c00005-0000-0000-0000-c1c000000000','completed','[{"diagnosis":"Hypothyroidism","confidence":0.97},{"diagnosis":"Osteoarthritis","confidence":0.95},{"diagnosis":"GERD","confidence":0.91}]','[{"name":"Aspirin","severity":"mild"},{"name":"Codeine","severity":"moderate"}]','[{"name":"Levothyroxine","dosage":"75mcg"},{"name":"Omeprazole","dosage":"20mg"},{"name":"Calcium+D3","dosage":"600mg/400IU"},{"name":"Ibuprofen","dosage":"400mg PRN"}]','2022-10-03T14:00:00+00:00'),
('ac1e0030-0000-0000-0000-ac1e00000000','c1c00006-0000-0000-0000-c1c000000000','completed','[{"diagnosis":"Hypothyroidism","confidence":0.97},{"diagnosis":"GERD","confidence":0.91},{"diagnosis":"Osteoarthritis","confidence":0.95}]','[{"name":"Aspirin","severity":"mild"},{"name":"Codeine","severity":"moderate"}]','[{"name":"Levothyroxine","dosage":"75mcg"},{"name":"Omeprazole","dosage":"20mg"},{"name":"Calcium+D3","dosage":"600mg/400IU"},{"name":"Ibuprofen","dosage":"400mg PRN"}]','2022-12-07T14:00:00+00:00'),

-- Carol 2023
('ac1e0031-0000-0000-0000-ac1e00000000','c1c00007-0000-0000-0000-c1c000000000','completed','[{"diagnosis":"Hypothyroidism","confidence":0.98},{"diagnosis":"Osteoarthritis","confidence":0.95},{"diagnosis":"GERD","confidence":0.91}]','[{"name":"Aspirin","severity":"mild"}]','[{"name":"Levothyroxine","dosage":"75mcg"},{"name":"Omeprazole","dosage":"20mg"},{"name":"Calcium+D3","dosage":"600mg/400IU"}]','2023-02-01T14:00:00+00:00'),
('ac1e0032-0000-0000-0000-ac1e00000000','c1c00008-0000-0000-0000-c1c000000000','completed','[{"diagnosis":"Osteopenia","confidence":0.92},{"diagnosis":"Hypothyroidism","confidence":0.98},{"diagnosis":"GERD","confidence":0.91}]','[{"name":"Aspirin","severity":"mild"},{"name":"Codeine","severity":"moderate"}]','[{"name":"Levothyroxine","dosage":"75mcg"},{"name":"Omeprazole","dosage":"20mg"},{"name":"Calcium+D3","dosage":"600mg/400IU"},{"name":"Ibuprofen","dosage":"400mg PRN"}]','2023-04-12T14:00:00+00:00'),
('ac1e0033-0000-0000-0000-ac1e00000000','c1c00009-0000-0000-0000-c1c000000000','completed','[{"diagnosis":"Hypothyroidism","confidence":0.98},{"diagnosis":"Osteoarthritis","confidence":0.95},{"diagnosis":"GERD","confidence":0.92}]','[{"name":"Aspirin","severity":"mild"}]','[{"name":"Levothyroxine","dosage":"75mcg"},{"name":"Omeprazole","dosage":"20mg"},{"name":"Calcium+D3","dosage":"600mg/400IU"}]','2023-06-21T14:00:00+00:00'),
('ac1e0034-0000-0000-0000-ac1e00000000','c1c00010-0000-0000-0000-c1c000000000','completed','[{"diagnosis":"GERD","confidence":0.91},{"diagnosis":"Hypothyroidism","confidence":0.98},{"diagnosis":"Osteoarthritis","confidence":0.95}]','[{"name":"Aspirin","severity":"mild"},{"name":"Codeine","severity":"moderate"}]','[{"name":"Levothyroxine","dosage":"75mcg"},{"name":"Omeprazole","dosage":"20mg"},{"name":"Calcium+D3","dosage":"600mg/400IU"},{"name":"Ibuprofen","dosage":"400mg PRN"}]','2023-08-30T14:00:00+00:00'),
('ac1e0035-0000-0000-0000-ac1e00000000','c1c00011-0000-0000-0000-c1c000000000','completed','[{"diagnosis":"Hypothyroidism","confidence":0.98},{"diagnosis":"Osteoarthritis","confidence":0.95},{"diagnosis":"Osteopenia","confidence":0.92},{"diagnosis":"GERD","confidence":0.91}]','[{"name":"Aspirin","severity":"mild"},{"name":"Codeine","severity":"moderate"}]','[{"name":"Levothyroxine","dosage":"75mcg"},{"name":"Omeprazole","dosage":"20mg"},{"name":"Calcium+D3","dosage":"600mg/400IU"},{"name":"Ibuprofen","dosage":"400mg PRN"}]','2023-10-18T14:00:00+00:00'),
('ac1e0036-0000-0000-0000-ac1e00000000','c1c00012-0000-0000-0000-c1c000000000','completed','[{"diagnosis":"Hypothyroidism","confidence":0.98},{"diagnosis":"Osteoarthritis","confidence":0.95},{"diagnosis":"GERD","confidence":0.92}]','[{"name":"Aspirin","severity":"mild"},{"name":"Codeine","severity":"moderate"}]','[{"name":"Levothyroxine","dosage":"75mcg"},{"name":"Omeprazole","dosage":"20mg"},{"name":"Calcium+D3","dosage":"600mg/400IU"},{"name":"Ibuprofen","dosage":"400mg PRN"}]','2023-12-13T14:00:00+00:00')

ON CONFLICT DO NOTHING;

COMMIT;
