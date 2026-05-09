-- =============================================================================
-- PART 2: PATIENT NOTES (patient backend) — 42 rows, 2022-2023
--   Alice:  d0c00001-d0c00014  (patient_user_id: 54bc58f8-550e-408f-812a-db47c04d656e)
--   Bob:    d0c00015-d0c00028  (patient_user_id: b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1)
--   Carol:  d0c00029-d0c00042  (patient_user_id: ca40ca40-ca40-ca40-ca40-ca40ca40ca40)
-- =============================================================================

ROLLBACK; -- clear any lingering aborted transaction before starting

BEGIN;

-- ─────────────────────────────────────────────────────────────────────────────
-- 0. PATIENT USERS — ensure all three exist before foreign-keyed inserts
--    ON CONFLICT DO NOTHING is safe if seed-medical-data.js already ran.
--    Alice's patient_user was never inserted by the seed script, so it is
--    always needed. Bob and Carol are inserted here as a safety net.
-- ─────────────────────────────────────────────────────────────────────────────

INSERT INTO patient_users (id, email, password_hash, full_name, signup_method, status, is_verified, created_at, updated_at) VALUES
('54bc58f8-550e-408f-812a-db47c04d656e','alice@example.com',
 '$2b$10$7Qw8eRtYuIoP9aSlDfGhJk3zXcVbNmQwErTyUiOpAsDfGhJkLzXcV',
 'Alice Johnson','email','active',true,'2022-01-14T10:00:00+00:00','2022-01-14T10:00:00+00:00'),
('b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1','bob@example.com',
 '$2b$10$7Qw8eRtYuIoP9aSlDfGhJk3zXcVbNmQwErTyUiOpAsDfGhJkLzXcV',
 'Bob Williams','email','active',true,'2022-02-09T10:00:00+00:00','2022-02-09T10:00:00+00:00'),
('ca40ca40-ca40-ca40-ca40-ca40ca40ca40','carol@example.com',
 '$2b$10$7Qw8eRtYuIoP9aSlDfGhJk3zXcVbNmQwErTyUiOpAsDfGhJkLzXcV',
 'Carol Davis','email','active',true,'2022-02-13T10:00:00+00:00','2022-02-13T10:00:00+00:00')
ON CONFLICT DO NOTHING;

INSERT INTO patient_notes (id, patient_user_id, duration_seconds, status, progress, title, raw_transcript, summary, language, word_count, created_at, updated_at) VALUES

-- ── ALICE 2022 ──
('d0c00001-0000-0000-0000-d0c000000000','54bc58f8-550e-408f-812a-db47c04d656e',145,'completed',100,
 'First Cardiology Appointment Notes',
 'Just got back from my first cardiology appointment with Dr Smith. He confirmed I have hypertension and that my MVP has been stable since the echo last year. Starting Lisinopril 10mg. He explained what an ACE inhibitor does — it relaxes my blood vessels so my heart does not have to work as hard. Also got a home BP monitor. Going to start logging my readings morning and evening.',
 'First cardiology visit: hypertension confirmed, MVP stable. Starting Lisinopril 10mg. Home BP monitor purchased, logging twice daily.','en',82,'2022-01-16T09:00:00+00:00','2022-01-16T09:05:00+00:00'),

('d0c00002-0000-0000-0000-d0c000000000','54bc58f8-550e-408f-812a-db47c04d656e',190,'completed',100,
 'Lisinopril Week 3 Update',
 'Three weeks on Lisinopril. BP readings averaging around 142 systolic — lower than before but not at target yet. No ACE cough side effect so far. Feeling slightly light-headed in the mornings occasionally, will mention to Dr Smith. Started the DASH diet — focusing on fruits, vegetables, and reducing sodium. The potassium in bananas and spinach is supposed to help blood pressure.',
 'Week 3 Lisinopril: BP averaging 142 systolic, improved from baseline. Occasional morning lightheadedness to mention at next visit. No cough. DASH diet started.','en',77,'2022-03-25T09:00:00+00:00','2022-03-25T09:05:00+00:00'),

('d0c00003-0000-0000-0000-d0c000000000','54bc58f8-550e-408f-812a-db47c04d656e',220,'completed',100,
 'May BP Log Summary - Metoprolol Added',
 'Started Metoprolol 25mg twice daily two weeks ago. BP averaging 133 systolic now — the lowest it has been. Palpitations are much less frequent, down from twice a week to maybe once every 10 days. Metoprolol makes me a little tired in the mornings but improves by mid-day. Dr Smith said this might settle after a few weeks. Feeling more in control of my heart health than I did in January.',
 'May: BP 133 systolic average — lowest since diagnosis. Palpitations reduced from 2x/week to once per 10 days on Metoprolol. Morning fatigue expected to improve. Increased sense of control.','en',80,'2022-05-30T09:00:00+00:00','2022-05-30T09:05:00+00:00'),

('d0c00004-0000-0000-0000-d0c000000000','54bc58f8-550e-408f-812a-db47c04d656e',175,'completed',100,
 'Echo Results - MVP Stable',
 'Echo results are back. Dr Smith says the MVP is completely stable — trace regurgitation, EF of 62 percent. No progression compared to the 2021 echo. He compared echocardiograms to photographs taken over time to see if anything changes. Nothing has changed. He confirmed we will repeat next year. Feeling very reassured by this.',
 'Echo: MVP stable, trace MR, EF 62%, no progression from 2021. Annual monitoring plan confirmed. Significant reassurance from stable result.','en',72,'2022-07-20T09:00:00+00:00','2022-07-20T09:05:00+00:00'),

('d0c00005-0000-0000-0000-d0c000000000','54bc58f8-550e-408f-812a-db47c04d656e',260,'completed',100,
 'Work Stress and Blood Pressure Pattern',
 'Noticing a clear pattern in my BP log. Weekday readings at work are consistently 5 to 10 points higher than weekends. After a stressful Tuesday meeting my reading was 138 systolic — highest in months. Weekends average 122. Dr Smith explained that cortisol and adrenaline from stress directly raise blood pressure temporarily. Trying box breathing for 4 minutes after stressful moments — it helps bring readings down by about 5 points within 20 minutes.',
 'Weekday BP 5-10 points higher than weekends due to work stress. Box breathing technique reducing readings by ~5 points in 20 minutes. Tracking stress-BP relationship to share with Dr. Smith.','en',84,'2022-09-20T09:00:00+00:00','2022-09-20T09:05:00+00:00'),

('d0c00006-0000-0000-0000-d0c000000000','54bc58f8-550e-408f-812a-db47c04d656e',210,'completed',100,
 'Six-Month Progress Reflection',
 'Six months since diagnosis. BP went from 152/96 to averaging 122/78 at home. Lost 4 pounds by reducing sodium and following DASH diet. Palpitations once every 2 weeks now. Both medications well tolerated. The biggest challenge has been work stress. Feeling much more educated about my condition than I was in January. Setting a goal to start meditation before next appointment.',
 'Six-month milestone: BP from 152/96 to 122/78 average. Weight -4 lbs on DASH diet. Palpitations once every 2 weeks. Both meds tolerated. Work stress main remaining challenge.','en',75,'2022-11-30T09:00:00+00:00','2022-11-30T09:05:00+00:00'),

('d0c00007-0000-0000-0000-d0c000000000','54bc58f8-550e-408f-812a-db47c04d656e',155,'completed',100,
 'Year-End Health Goals 2022',
 '2022 has been a transformational year for my health — hypertension diagnosed and treated, MVP confirmed stable. Goals for 2023: BP consistently below 120 systolic, add exercise three times per week, anxiety management with breathing exercises, clean echo in March. I feel like I have finally turned a corner in taking my health seriously.',
 '2022 goals achieved: HTN treated, MVP stable. 2023 goals: BP <120 systolic, exercise 3x/week, clean echo in March. Major shift in health engagement.','en',65,'2022-12-28T09:00:00+00:00','2022-12-28T09:05:00+00:00'),

-- ── ALICE 2023 ──
('d0c00008-0000-0000-0000-d0c000000000','54bc58f8-550e-408f-812a-db47c04d656e',185,'completed',100,
 'January 2023 - Best Month Yet',
 'January BP summary — best month since starting treatment. Average systolic 119, diastolic 74. Only two readings above 125, both on high-stress days. Palpitations twice in the whole month. Using phone alarms to take medications at the same times every day which has really helped compliance. Echo is scheduled for March and I feel hopeful.',
 'January 2023 best month: average BP 119/74, palpitations twice total. Phone alarm medication reminders improving compliance. Optimistic about March echo.','en',70,'2023-01-28T09:00:00+00:00','2023-01-28T09:05:00+00:00'),

('d0c00009-0000-0000-0000-d0c000000000','54bc58f8-550e-408f-812a-db47c04d656e',240,'completed',100,
 'Anxiety Symptoms Escalating',
 'Something has been building since December. I have a lot of anxiety about my heart. Every palpitation sends me into worry even though Dr Smith says they are harmless with the MVP. I am checking my BP four or five times a day when anxious which makes readings higher because I am stressed — I know this is circular. Going to tell Dr Smith at my next appointment. I think I need more support than breathing exercises alone.',
 'Escalating health anxiety: palpitations triggering cardiac worry, excessive BP checking (4-5x/day) creating stress-BP feedback loop. Decided to disclose to Dr. Smith and seek formal support.','en',82,'2023-04-15T09:00:00+00:00','2023-04-15T09:05:00+00:00'),

('d0c00010-0000-0000-0000-d0c000000000','54bc58f8-550e-408f-812a-db47c04d656e',200,'completed',100,
 'GAD Diagnosis - Acknowledging the Anxiety',
 'Dr Smith assessed my anxiety formally today. PHQ-9 of 8 and GAD-7 of 11 — moderate anxiety. He explained health anxiety is common with cardiac diagnoses. We discussed psychology referral, medication, and lifestyle options. I chose to try mindfulness and CBT techniques first before medication. He gave me resources and a sleep hygiene guide. I feel better just having it acknowledged officially.',
 'Formal anxiety assessment: GAD-7 11, PHQ-9 8 — moderate GAD. Choosing mindfulness/CBT trial before medication. Resources and sleep guide provided. Significant relief from formal acknowledgment.','en',76,'2023-05-12T09:00:00+00:00','2023-05-12T09:05:00+00:00'),

('d0c00011-0000-0000-0000-d0c000000000','54bc58f8-550e-408f-812a-db47c04d656e',230,'completed',100,
 'Starting Escitalopram - Week 1',
 'Started Escitalopram 10mg today. Nausea this evening — warned this is common in the first two weeks. SSRIs take 4 to 6 weeks for full effect so trying to be patient. My cardiac medications stay the same — no interaction with Escitalopram at this dose. Already feel a sense of relief that something is being done about the anxiety. Keeping a symptom diary this month.',
 'Escitalopram 10mg started: week 1 nausea expected. 4-6 weeks to full effect — managing expectations. No interaction with cardiac meds confirmed. Keeping symptom diary. Immediate relief from having active treatment.','en',73,'2023-08-02T09:00:00+00:00','2023-08-02T09:05:00+00:00'),

('d0c00012-0000-0000-0000-d0c000000000','54bc58f8-550e-408f-812a-db47c04d656e',195,'completed',100,
 'Escitalopram Two Months - Remarkable Difference',
 'Two months on Escitalopram. The difference is remarkable. I no longer spiral when I feel a palpitation. Sleep has improved enormously — falling asleep in 15 minutes instead of lying awake for an hour. The obsessive BP checking is down to once a morning as instructed. GAD-7 at last check was 5, down from 11. Feeling like myself again. Initial nausea was completely gone by day 12.',
 'Two months Escitalopram: GAD-7 5 from 11. Sleep onset from 1 hour to 15 minutes. BP checking normalized to once daily. Palpitation catastrophizing resolved. All side effects gone by day 12.','en',73,'2023-10-05T09:00:00+00:00','2023-10-05T09:05:00+00:00'),

('d0c00013-0000-0000-0000-d0c000000000','54bc58f8-550e-408f-812a-db47c04d656e',250,'completed',100,
 'Year-End Reflection 2023',
 'Reflecting on 2023. BP consistently 118-122 systolic all year. Anxiety was the big story — I started the year with health anxiety dominating my thinking and ending the year with GAD-7 of 4 and sleeping soundly. All three medications well tolerated. No palpitations in 5 weeks. Echo planned for January or February. Looking forward to 2024 with a genuinely stable, well-managed heart condition and anxiety under control.',
 'End of 2023: BP 118-122 consistently, GAD-7 4, no palpitations 5 weeks, all three meds tolerated. Health anxiety transformed — no longer dominates daily thinking. Echo planned early 2024.','en',76,'2023-12-22T09:00:00+00:00','2023-12-22T09:05:00+00:00'),

('d0c00014-0000-0000-0000-d0c000000000','54bc58f8-550e-408f-812a-db47c04d656e',170,'completed',100,
 'Metoprolol Research Notes',
 'Research on Metoprolol. It is a beta-1 selective blocker — primarily affects the heart, not the lungs, so it is safe if you have breathing issues. It blocks adrenaline receptors in the heart which slows rate and reduces force of contraction. This is why I should never stop it suddenly — the heart can rebound with rapid heartbeat. My resting HR has gone from 80 down to around 64 since starting. The 25mg twice daily is a relatively low therapeutic dose.',
 'Metoprolol research: beta-1 selective, heart-specific, lung-safe. Mechanism: blocks cardiac adrenaline receptors. Resting HR improved 80→64. Never stop abruptly — rebound tachycardia risk. Current 25mg BID is low-to-moderate dose.','en',74,'2023-11-10T09:00:00+00:00','2023-11-10T09:05:00+00:00'),

-- ── BOB 2022 ──
('d0c00015-0000-0000-0000-d0c000000000','b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1',200,'completed',100,
 'First Visit with Dr Smith - New Treatment Plan',
 'First appointment with Dr Smith today. He reviewed all my history — the CAD from 2020, the diabetes, and the high cholesterol. He is increasing my Atorvastatin from 20 to 40mg and adding Lisinopril 5mg because ACE inhibitors protect the kidneys in diabetics and help the heart. He ordered labs including HbA1c. My last HbA1c was 8.9 about a year ago which is too high — target is below 7.5. Need to be much more disciplined about my diet.',
 'First visit Dr. Smith: comprehensive review of CAD, T2DM, hyperlipidemia. Atorvastatin increased to 40mg, Lisinopril 5mg added. HbA1c 8.9% at last check — target <7.5%. Committed to dietary discipline.','en',82,'2022-02-12T09:00:00+00:00','2022-02-12T09:05:00+00:00'),

('d0c00016-0000-0000-0000-d0c000000000','b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1',225,'completed',100,
 'Metformin 1000mg - First Month',
 'Dr Smith increased my Metformin to 1000mg twice daily. First week was rough with nausea and diarrhea especially in the morning. Taking it with food has helped a lot. By week two it mostly settled. My fasting glucose readings this week averaged 162 — still high but lower than the 190s I was seeing before. The pharmacist explained Metformin reduces glucose production from the liver overnight which is why fasting readings improve first.',
 'Metformin 1000mg BID month 1: GI side effects resolved by week 2 with food. Fasting glucose 190s → 162. Understanding mechanism: reduces hepatic glucose overnight first.','en',80,'2022-04-15T09:00:00+00:00','2022-04-15T09:05:00+00:00'),

('d0c00017-0000-0000-0000-d0c000000000','b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1',185,'completed',100,
 'Lab Results - LDL Drop on Atorvastatin 40mg',
 'Labs back. LDL down to 108 from 138 on the higher Atorvastatin dose — a 22 percent reduction in 3 months. Dr Smith says under 100 is the target for CAD. HbA1c 8.2, better than 8.9. Fasting glucose averaging 155. I have cut out all sugary drinks and switched to whole grain bread. The remaining big change I need to make is tackling the white rice — it spikes my glucose more than anything.',
 'Labs: LDL 108 from 138 (22% reduction) on Atorvastatin 40mg. HbA1c 8.2 from 8.9. Fasting glucose 155. Next dietary priority: replace white rice (biggest glucose spike trigger).','en',77,'2022-06-25T09:00:00+00:00','2022-06-25T09:05:00+00:00'),

('d0c00018-0000-0000-0000-d0c000000000','b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1',240,'completed',100,
 'Thinking About My CAD Diagnosis',
 'Thinking through how I understand my coronary artery disease two years after diagnosis. The 70 percent LAD stenosis sounded terrifying in 2020. Three years on, with stable symptoms and proper medical management, I feel differently. The medications prevent clot formation on the narrowed artery. Lifestyle changes slow progression. The stress test will confirm the narrowing is not causing ischemia during exercise. My father had a heart attack at 58 — I am 38. I am taking a very different path.',
 'CAD perspective 2 years post-diagnosis: accepting stable managed disease. Medications prevent clot formation and plaque rupture. Lifestyle slows progression. Father MI at 58 — strong motivator for different path at 38.','en',78,'2022-08-28T09:00:00+00:00','2022-08-28T09:05:00+00:00'),

('d0c00019-0000-0000-0000-d0c000000000','b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1',195,'completed',100,
 'Diet Changes Progress Update - October',
 'Three months of diet changes. Switched to brown rice, eliminated white bread using only whole grain, no sugary drinks for 10 weeks, 15-minute walk after most dinners. Fasting glucose down from 162 to 148. HbA1c at last check was 8.5 — still too high but moving right. The post-dinner walk is the most effective intervention — I can watch my glucose drop on the monitor while walking.',
 'October diet update: 3 months of changes. Fasting glucose 162→148. Post-dinner walks most effective intervention — visible glucose drop during walk. HbA1c 8.5, direction correct.','en',72,'2022-10-22T09:00:00+00:00','2022-10-22T09:05:00+00:00'),

('d0c00020-0000-0000-0000-d0c000000000','b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1',210,'completed',100,
 'Annual Review Reflections - 2022',
 'First year with Dr Smith. February 2022: LDL high, HbA1c nearly 9%, BP elevated. December 2022: LDL at goal 88, BP excellent 122/76, HbA1c 8.3 still my main focus. Weight down 2 lbs. Ophthalmology booked for January. Stress test Q1 2023. I feel like I have a care team and a plan now which is completely different from before.',
 '2022 first year with Dr. Smith: LDL at goal, BP excellent, HbA1c 8.3 remaining focus, weight -2 lbs. Structured care plan in place — major improvement from unmanaged baseline.','en',70,'2022-12-20T09:00:00+00:00','2022-12-20T09:05:00+00:00'),

('d0c00021-0000-0000-0000-d0c000000000','b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1',165,'completed',100,
 'Why I Take Aspirin Every Day',
 'Read more about daily aspirin for CAD today. The 81mg dose works by permanently blocking COX-1 in platelets which stops them from sticking together. For someone with a narrowed coronary artery, preventing clot formation on top of existing plaque is critical. Stopping aspirin abruptly is actually dangerous because new platelets without aspirin can over-aggregate temporarily. I should never skip it or stop without Dr Smith approving.',
 'Aspirin 81mg mechanism: permanent COX-1 inhibition blocks platelet aggregation. Critical for CAD: prevents clot at narrowed artery. Never stop abruptly — rebound platelet hyper-aggregation risk.','en',68,'2022-07-10T09:00:00+00:00','2022-07-10T09:05:00+00:00'),

-- ── BOB 2023 ──
('d0c00022-0000-0000-0000-d0c000000000','b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1',215,'completed',100,
 'HbA1c 8.2 - Still Falling',
 'February update. HbA1c 8.2, down from 8.5. Walking 15 to 20 minutes after dinner consistently. Fasting glucose averaging 148. I switched to measuring 2 hours after meals too — biggest spikes are after pasta and whole grain rice, not just white rice. Considering reducing overall carbohydrate portions rather than just switching types. BP 122/76 continues excellent. Stress test is in June — nervous but trying to stay positive.',
 'Feb 2023: HbA1c 8.2 (from 8.5), fasting glucose 148. Post-meal spikes even with whole grains — considering overall carb portion reduction. Stress test June — mixed feelings.','en',76,'2023-02-20T09:00:00+00:00','2023-02-20T09:05:00+00:00'),

('d0c00023-0000-0000-0000-d0c000000000','b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1',270,'completed',100,
 'HbA1c 7.8 - Biggest Drop Yet',
 'Best lab result I have ever had. HbA1c 7.8 — a drop of 0.4 from 8.2 and 1.1 from my starting point. The changes that made the biggest difference: reducing total carbohydrate portions not just switching types, walking 25 minutes after dinner every night, taking Metformin exactly at meal times. LDL is 82 which is near goal. Dr Smith said I am the most improved patient he has seen this year. I actually believe I can get below 7.0 by the end of 2023.',
 'Major milestone: HbA1c 7.8 (−1.1 from start). Key factors: carb portion reduction, consistent 25-min post-dinner walks, precise Metformin timing. LDL 82 near goal. Believing 7.0 target achievable by year-end.','en',84,'2023-04-28T09:00:00+00:00','2023-04-28T09:05:00+00:00'),

('d0c00024-0000-0000-0000-d0c000000000','b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1',250,'completed',100,
 'Stress Test Done - Clean Result',
 'Treadmill stress test today. Reached 7 METs — no chest pain, no ST changes on ECG (that is the key indicator of ischemia), normal heart rate response. The LAD stenosis is not causing exercise-related ischemia. The technician said it was a clean test. I have been dreading this since February. The relief is enormous. Dr Smith said I can now exercise with confidence given this result.',
 'Stress test: 7 METs, no ST changes, no chest pain — negative for ischemia. 70% LAD stenosis not causing exercise-induced ischemia. Clean result — enormous relief. Cleared for confident exercise.','en',74,'2023-06-16T09:00:00+00:00','2023-06-16T09:05:00+00:00'),

('d0c00025-0000-0000-0000-d0c000000000','b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1',230,'completed',100,
 'Cycling Progress - Building Fitness',
 'Been cycling for 6 weeks now. Started at 5 miles and built up to 12 miles per ride three times a week. Heart rate during rides stays around 118 to 128 which Dr Smith confirmed is appropriate with my CAD given the clean stress test. The breathlessness on stairs that I had last year is completely gone. I feel stronger than I have in years. HbA1c last check 7.4 and weight is down 8 pounds total since starting with Dr Smith.',
 'Cycling 6 weeks: 12 miles/ride 3x weekly, HR 118-128 during rides (approved with clean stress test). Exertional breathlessness completely resolved. HbA1c 7.4, weight −8 lbs total. Strongest feeling in years.','en',77,'2023-08-30T09:00:00+00:00','2023-08-30T09:05:00+00:00'),

('d0c00026-0000-0000-0000-d0c000000000','b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1',185,'completed',100,
 'Ophthalmology Clear - No Retinopathy',
 'Ophthalmology appointment done. No signs of diabetic retinopathy — the blood vessels in the back of my eyes are normal. Annual screening matters because diabetes can damage retinal blood vessels silently over years. The optometrist said my prior high HbA1c period increases cumulative risk slightly but no damage has occurred yet. Going to keep annual checks as a priority.',
 'Ophthalmology: no diabetic retinopathy. Annual screening essential given past high HbA1c period. Prior suboptimal control increases cumulative retinal risk — no damage yet. Committing to annual eye checks.','en',67,'2023-10-15T09:00:00+00:00','2023-10-15T09:05:00+00:00'),

('d0c00027-0000-0000-0000-d0c000000000','b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1',265,'completed',100,
 'Year-End Summary 2023 - Transformational',
 'End of year 2023. This has been a transformational year. HbA1c started at 8.2, ending at 7.1. LDL consistently at goal around 84-86. BP averaging 120/72. Weight down 10 pounds from when I started with Dr Smith in February 2022. Cycling 15 miles per week. No chest pain all year. Stress test negative. Ophthalmology clear. All four medications well tolerated. Target for 2024: HbA1c under 7.0 and cycling 20 miles per week.',
 'End of 2023: HbA1c 7.1 (from 8.2), LDL at goal, BP 120/72, weight −10 lbs total, cycling 15 mi/week. All screens clear. 2024 goals: HbA1c <7.0, cycling 20 mi/week.','en',82,'2023-12-18T09:00:00+00:00','2023-12-18T09:05:00+00:00'),

('d0c00028-0000-0000-0000-d0c000000000','b0b1b0b1-b0b1-b0b1-b0b1-b0b1b0b1b0b1',175,'completed',100,
 'How Atorvastatin Works - Research',
 'Research on Atorvastatin. It inhibits HMG-CoA reductase in the liver which is needed to produce cholesterol. Less cholesterol made in the liver means the liver upregulates LDL receptors to pull more LDL from the blood — lowering my LDL reading. For CAD patients beyond LDL lowering, statins also stabilize existing plaques which reduces rupture risk. That second mechanism is probably more important for me specifically with the 70 percent LAD stenosis.',
 'Atorvastatin mechanism: HMG-CoA reductase inhibition → reduced hepatic cholesterol → upregulated LDL receptors. Beyond LDL: plaque stabilization reducing rupture risk at LAD stenosis. Taking at bedtime for peak effect.','en',73,'2023-03-10T09:00:00+00:00','2023-03-10T09:05:00+00:00'),

-- ── CAROL 2022 ──
('d0c00029-0000-0000-0000-d0c000000000','ca40ca40-ca40-ca40-ca40-ca40ca40ca40',220,'completed',100,
 'First Visit - Three Conditions to Manage',
 'Just back from my first appointment with Dr Jones. She is warm and very thorough. We talked about all three conditions: my thyroid is probably underdosed since TSH was 4.8, my GERD has never been properly treated (just avoiding trigger foods which is not enough), and my knee OA from 2021 is affecting my daily life on stairs. She ordered thyroid labs and told me what foods to avoid for GERD in the meantime. Hopeful about getting all three conditions properly managed.',
 'First visit Dr. Jones: three conditions — thyroid underdosed (TSH 4.8), GERD untreated, knee OA most limiting daily. Labs ordered. Optimistic about comprehensive management.','en',77,'2022-02-16T09:00:00+00:00','2022-02-16T09:05:00+00:00'),

('d0c00030-0000-0000-0000-d0c000000000','ca40ca40-ca40-ca40-ca40-ca40ca40ca40',250,'completed',100,
 'Levothyroxine Timing - Critical Details',
 'Learned so much about how to take Levothyroxine correctly. It must be on an empty stomach 30 to 60 minutes before breakfast because food interferes with absorption. Coffee also reduces absorption. My Calcium supplement must be at least 4 hours after Levothyroxine because calcium binds to it and blocks absorption. I had been taking calcium at breakfast which was cancelling out the Levothyroxine. New schedule: Levothyroxine when I wake up, breakfast an hour later, calcium with dinner.',
 'Levothyroxine timing critical: empty stomach 30-60 min pre-breakfast, no coffee nearby, calcium 4+ hours separated. Previous mistake: calcium at breakfast counteracting absorption. New corrected schedule implemented.','en',79,'2022-04-15T09:00:00+00:00','2022-04-15T09:05:00+00:00'),

('d0c00031-0000-0000-0000-d0c000000000','ca40ca40-ca40-ca40-ca40-ca40ca40ca40',270,'completed',100,
 'Week 1 of Physical Therapy',
 'First PT session this week. The physiotherapist assessed my range of motion, strength, and gait. My quad muscles are very weak — common with OA because people avoid painful movements, weakening muscles over time. Weaker quads mean the knee joint bears more load which worsens the OA. It is a vicious cycle. The plan is 8 sessions: quad strengthening, hip abductors, stationary bike, plus home exercises. Starting pain was 6 out of 10 bilateral.',
 'Week 1 PT: quad weakness identified as key driver — OA pain-avoidance cycle weakens muscles, increasing joint load. 8-session plan: quad strengthening, hip abductors, bike. Home exercise program added. Starting pain 6/10 bilateral.','en',78,'2022-06-26T09:00:00+00:00','2022-06-26T09:05:00+00:00'),

('d0c00032-0000-0000-0000-d0c000000000','ca40ca40-ca40-ca40-ca40-ca40ca40ca40',200,'completed',100,
 'Omeprazole - Three Months In',
 'Three months on Omeprazole and the improvement in my GERD is dramatic. Before: heartburn 3 to 4 times per week, especially evenings. Now: maybe once every 10 days. Taking it 30 minutes before breakfast as Dr Jones advised. My main trigger foods identified: coffee (biggest), tomato-based sauces, chocolate, and eating large meals close to bedtime. Switched to decaf which was surprisingly easy. Do not miss the heartburn at all.',
 'Three months Omeprazole: heartburn 3-4x/week → once per 10 days. Optimal: 30 min pre-breakfast. Triggers identified: coffee, tomato, chocolate, late meals. Switched to decaf with no difficulty.','en',70,'2022-08-25T09:00:00+00:00','2022-08-25T09:05:00+00:00'),

('d0c00033-0000-0000-0000-d0c000000000','ca40ca40-ca40-ca40-ca40-ca40ca40ca40',185,'completed',100,
 'TSH Improving - More Energy',
 'Labs back. TSH is 2.6 on Levothyroxine 75mcg, down from 5.2 when I started. Dr Jones says target is 1 to 3. Energy has noticeably improved. The cold intolerance — always feeling chilly even in warm rooms — has reduced significantly. I have lost the 8 pounds I gained during the untreated hypothyroid period. The thyroid hormone affects every system in the body including metabolism and temperature which explains why all my symptoms are improving together.',
 'TSH 2.6 on Levothyroxine 75mcg — near optimal. Energy improved, cold intolerance reduced, 8 lb weight gain reversed. Understanding: thyroid hormone affects metabolism, temperature, mood systemically.','en',74,'2022-10-12T09:00:00+00:00','2022-10-12T09:05:00+00:00'),

('d0c00034-0000-0000-0000-d0c000000000','ca40ca40-ca40-ca40-ca40-ca40ca40ca40',240,'completed',100,
 'PT Completed - Remarkable Progress',
 'Completed all 8 PT sessions last week. Started with knee pain 6 out of 10 and stairs nearly impossible. Ending with 2 to 3 out of 10 and can use stairs without holding the railing. The quad strengthening was the key — I can see and feel the muscle in my thighs that was not there before. Discharged with a 20-minute daily home program. Managing pain with Ibuprofen once or twice a week as needed and a heating pad in the mornings.',
 'PT completed: knee pain 6/10 → 2-3/10. Stair climbing restored without railing. Visible quad muscle development. Home program 20 min daily. Ibuprofen 1-2x/week PRN, heating pad for morning stiffness.','en',76,'2022-11-15T09:00:00+00:00','2022-11-15T09:05:00+00:00'),

('d0c00035-0000-0000-0000-d0c000000000','ca40ca40-ca40-ca40-ca40-ca40ca40ca40',195,'completed',100,
 'Year-End 2022 - Comparing to February',
 'Comparing now to February when I first saw Dr Jones. Then: daily fatigue, always cold, 8 lb unexplained weight gain, heartburn 4 times per week, knee pain 6 out of 10. Now: energy good, temperature normal, weight down 4 lbs net, heartburn once per 10 days, knee pain 2 to 3 out of 10. TSH 2.2, GERD in remission. Getting all three conditions properly treated at once has been transformational. Goal for 2023: knee pain below 2 and TSH between 1.5 and 2.5.',
 '2022 year comparison Feb→Dec: fatigue resolved, cold intolerance resolved, weight −4 lbs net, heartburn 4x/week→once per 10 days, knee pain 6/10→2-3/10. TSH 2.2. Comprehensive treatment synergy.','en',78,'2022-12-26T09:00:00+00:00','2022-12-26T09:05:00+00:00'),

-- ── CAROL 2023 ──
('d0c00036-0000-0000-0000-d0c000000000','ca40ca40-ca40-ca40-ca40-ca40ca40ca40',210,'completed',100,
 'DEXA Results - Osteopenia Explained',
 'DEXA results: T-score minus 1.0 at spine and minus 0.8 at hip. Dr Jones explained normal is above minus 1.0, osteopenia is minus 1.0 to minus 2.5, and osteoporosis is below minus 2.5. I am at the borderline. As a perimenopausal woman this is expected because oestrogen helps maintain bone density and mine is declining. The Calcium plus D3 I have been taking is right. She emphasized weight-bearing exercise — walking, light weights, yoga — which stimulates bone remodelling. DEXA repeat in 2 years.',
 'DEXA: T-score −1.0 spine, −0.8 hip — borderline osteopenia. Perimenopause oestrogen decline explains result. Management: continue Calcium+D3, add weight-bearing exercise for bone remodelling. Repeat in 2 years.','en',79,'2023-04-20T09:00:00+00:00','2023-04-20T09:05:00+00:00'),

('d0c00037-0000-0000-0000-d0c000000000','ca40ca40-ca40-ca40-ca40-ca40ca40ca40',255,'completed',100,
 'Yoga Three Weeks - Unexpected Knee Benefits',
 'Three weeks into yoga three times per week. I started for bone density but the knee benefit has been the biggest surprise. Morning stiffness — which was taking 20 minutes to work through — is now gone in about 8 minutes. The balance poses are strengthening different muscles than PT did. Pain this week is 1 to 2 out of 10 which is the best I have had. Also sleeping better because yoga is calming before bed. Not taking any Ibuprofen this week.',
 'Three weeks yoga 3x/week: morning stiffness 20 min → 8 min. Knee pain 1-2/10 — best ever. Different muscles activated vs PT. No Ibuprofen this week. Bonus: improved sleep from calming practice.','en',75,'2023-06-28T09:00:00+00:00','2023-06-28T09:05:00+00:00'),

('d0c00038-0000-0000-0000-d0c000000000','ca40ca40-ca40-ca40-ca40-ca40ca40ca40',185,'completed',100,
 'Perimenopause and Bone Health Research',
 'Research on perimenopause and bone density. Oestrogen normally inhibits osteoclasts — the cells that break down bone. As oestrogen declines in perimenopause, osteoclasts become more active and bone loss accelerates. Women can lose 10 to 20 percent of bone density in the first 5 years after menopause. My T-score of minus 1.0 at 46 is a warning to act now. Calcium, D3, and weight-bearing exercise are all protective. Also avoiding smoking and alcohol helps.',
 'Perimenopause bone loss: oestrogen decline → osteoclast activation → bone loss. Women lose 10-20% density in first 5 post-menopausal years. T-score −1.0 at 46 — acting now with Calcium, D3, weight-bearing exercise.','en',72,'2023-05-08T09:00:00+00:00','2023-05-08T09:05:00+00:00'),

('d0c00039-0000-0000-0000-d0c000000000','ca40ca40-ca40-ca40-ca40-ca40ca40ca40',220,'completed',100,
 'GERD Relapse During Work Travel',
 'Work travel this week and my GERD is worse — heartburn twice in 3 days versus nothing for the past 6 weeks at home. The culprits are obvious: large rich restaurant meals, eating later in the evening, one glass of wine at a client dinner, and regular coffee at meetings. Omeprazole is helping but cannot compensate for this many triggers at once. Strategies for next trip: order decaf everywhere, ask for lighter options, finish eating by 7pm, carry small snacks.',
 'Work travel GERD relapse: 2 episodes in 3 days vs 6 weeks clear at home. Culprits: rich meals, late eating, wine, regular coffee. Strategies for next trip: decaf, lighter meals, eat by 7pm, carry snacks.','en',75,'2023-08-12T09:00:00+00:00','2023-08-12T09:05:00+00:00'),

('d0c00040-0000-0000-0000-d0c000000000','ca40ca40-ca40-ca40-ca40-ca40ca40ca40',200,'completed',100,
 'Annual Labs - All Normal',
 'Annual labs back. TSH 1.8 — optimal. LDL 112, down from 202 when I started — nearly halved. HbA1c 5.4, not diabetic. Kidney, liver, CBC all normal. Dr Jones reviewed every result with me. The cholesterol is still higher than I would like but the trend is clearly downward with the dietary changes. Bone density marker in the labs is stable. Feeling very satisfied seeing everything in range.',
 'Annual labs: TSH 1.8 optimal, LDL 112 (from 202 — 45% reduction), HbA1c 5.4, all organ function normal. LDL still above ideal but strong downward trend. Bone density marker stable.','en',72,'2023-10-25T09:00:00+00:00','2023-10-25T09:05:00+00:00'),

('d0c00041-0000-0000-0000-d0c000000000','ca40ca40-ca40-ca40-ca40-ca40ca40ca40',240,'completed',100,
 '22 Months of Care - Complete Transformation',
 'Twenty-two months since first seeing Dr Jones. February 2022: daily fatigue, always cold, 8 lb unexplained weight gain, heartburn 4 times per week, knee pain 5 to 6 out of 10, TSH 4.8, barely managing GERD with diet. November 2023: energy excellent, temperature normal, 8 lbs net lost, heartburn once a month if that, knee pain 1 to 2 out of 10, TSH 1.8. Every single metric is dramatically better. The three conditions that felt overwhelming 2 years ago are all well managed.',
 '22-month transformation: fatigue/cold/weight gain/heartburn 4x weekly/knee 5-6/10/TSH 4.8 → energy/normal temp/−8 lbs/heartburn 1x monthly/knee 1-2/10/TSH 1.8. All three conditions excellently managed.','en',80,'2023-11-20T09:00:00+00:00','2023-11-20T09:05:00+00:00'),

('d0c00042-0000-0000-0000-d0c000000000','ca40ca40-ca40-ca40-ca40-ca40ca40ca40',175,'completed',100,
 '2024 Health Goals',
 'Setting goals for 2024. Thyroid: maintain TSH in the 1.5 to 2.5 range on Levothyroxine 75mcg. GERD: keep heartburn below once per month, continue Omeprazole and trigger avoidance including during travel. Knees: yoga 3 times per week, daily walks, pain below 2 out of 10. Bone: Calcium and D3 every day, DEXA recheck 2025. Personal: continue yoga for mental wellbeing, annual gynecology check. Overall: build on 2023 which was my healthiest year in years.',
 '2024 goals: TSH 1.5-2.5, heartburn <1x/month, knee pain <2/10, yoga 3x/week, Calcium+D3 daily, DEXA 2025, annual gynecology. Build on 2023 — healthiest year in long time.','en',73,'2023-12-20T09:00:00+00:00','2023-12-20T09:05:00+00:00')

ON CONFLICT DO NOTHING;

COMMIT;
