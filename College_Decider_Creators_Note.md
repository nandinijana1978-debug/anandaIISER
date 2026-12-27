# College Decider — Product Designer's & Creator's Complete Technical Specification

> **Document Basis:** Strictly verified against current application source files and `firestore.rules` (not historical plans, comments, or test scripts). Where intended behaviour (UI copy, helper hints, Admin Guides, or comments) differs from actual runtime code, **both** are explicitly documented. Unconfirmable live runtime state (such as live Firestore contents or external network behaviour) is marked **`Unknown`**.

---

## 1. PURPOSE

### Plain-Language Overview
**College Decider** (titled in-app as **College Decider & Counselling** under the **IATX Edge / NSICGP Season 2** banner) is a gated decision-support wizard and counselling guide for students preparing for or completing the **IISER Aptitude Test (IAT) 2027**.

Its core job is to turn a student's academic background (Class 12 Maths), subject priorities, degree preferences (5-year BS-MS vs. 4-year B.Tech vs. 4-year BS Economics / BS Econ & Stat Sci), and optional explicit college picks into a **strict 1–13 IISER preference list** (grouped on screen/PDF into 11 rows unless the 3 Bhopal B.Tech branches are split). It operates in two distinct modes:

1. **Before Exam (`Mode A · Interest Quiz`):** Early-stage exploration before IAT scores are known. It collects the 18-step preference profile plus optional expected marks (`0–240`), displays a live website-only approximate CRL rank preview at Step 14, and produces a **projected preference order** clearly stamped with a red warning banner (`OFFICIAL NOTICE — BEFORE-EXAM PROJECTED OUTCOME ONLY`) stating it is *not* final counselling advice. Its preview and downloadable PDF intentionally omit post-exam counselling guides, chance bands, and college-specific justifications, showing instead Student Details, Final Preference Order (+ optional Alternative View), Your Quiz Answers, Terms & Conditions and Disclaimer, and Important Links.
2. **After Exam (`Mode B · Counselling`):** Full choice-filling preparation once exam marks/ranks are known. It collects the same 18 preference questions (adapting Step 14 for exact marks `0–240`, category, optional CRL/Category ranks, and Step 18 for an optional 600-character student note), overlays **admission chance labels** (`Likely`, `Borderline`, `Less likely, but possible`, `Not estimated`) onto each preference row, unlocks expandable institute cards + **Round Decision Guide (Float / Freeze / Reject / Withdraw)** + interactive **Offer Helper** + **Document Checklist**, and generates a complete **10-section counselling PDF report**.

### Who It Is For
- **Students / Aspirants:** Primarily active, email-verified **NSICGP Season 2 subscribers** (or, depending on Firestore `siteConfig/collegeDeciderAccess`, either selected allowlisted UIDs or all email-verified non-suspended users).
- **Platform Admin:** Hardcoded verified admin (`ajana2006@gmail.com`) via the **Admin Dashboard -> College Decider** panel (`AdminCollegeDeciderSection.tsx`), who configures access mode, counselling fees/URLs, per-college cards/tag matrices/strength badges, views student usage & sequential `BE`/`AE` code counters, and reads submitted questionnaires.

### Connection to the IAT Rank Predictor
College Decider shares ranking/cutoff data and UI pathways with the **Rank Predictor** (`src/components/RankPredictorPage.tsx` and `src/data/rankPredictorData.ts`), while keeping preference **order** strictly independent of admission **chances**:

| Touchpoint | Plain-Language Behaviour | Code Reference |
|---|---|---|
| **Shared 13-Programme Catalogue** | Both tools use exact IDs `1–13` (`PREDICTOR_PROGRAMS` in `rankPredictorData.ts` matches `DECIDER_PROGRAMS` in `programs.ts`). | `src/features/collegeDecider/programs.ts:15-188`, `src/features/collegeDecider/scoring.ts:1-6` |
| **Live CRL Rank Preview During Quiz (Step 14)** | Entering expected marks (Before Exam) or exact marks (After Exam) calls `calculateApproximateOverallRank(marks)` to show a website-only approximate CRL range below the input. **This predicted rank is never printed in the downloadable PDF or A4 preview.** | `src/features/collegeDecider/CollegeDeciderFlow.tsx:23,1145-1159,2304-2312,2348-2356` |
| **Post-Exam Chance Labels (`After Exam` only)** | Uses `PREDICTOR_PROGRAMS[id]`, `parseRange()`, `evaluateProgramStanding()`, and `calculateApproximateOverallRank()` to label each Maths-eligible row as `Likely`, `Borderline`, `Less likely, but possible`, or `Not estimated`. Chances **never** reorder the 1–13 list. | `src/features/collegeDecider/scoring.ts:170-302` |
| **Bidirectional Navigation** | `RankPredictorPage` renders a prominent gated **College Decider** entry card at the top of the page. Inside College Decider, the persistent top-left bar has a `Back to Rank Predictor` button (`CollegeDeciderFlow.tsx:880-891`). Several other portal pages use `DeciderRankPredictorButtons` to link to both tools side-by-side. | `src/components/RankPredictorPage.tsx:750-849`, `src/features/collegeDecider/CollegeDeciderFlow.tsx:880-891`, `src/components/DeciderRankPredictorButtons.tsx:9-67` |

---

## 2. ACCESS AND JOURNEY

### A. Entry Points Across the Application
1. **Direct URL / Hash Routing (`App.tsx:93-94, 108`):** Navigating to `#college-decider`, `#decider`, or path `/college-decider` sets `activePage = 'college-decider'`.
2. **Rank Predictor Page (`RankPredictorPage.tsx:750-849`):** A dedicated card below the page header displays unlock state (`Unlocked for your account` vs. `Subscriber only` / `Verified users`) and an `Open` button (disabled showing `Locked` when ineligible, with inline `Sign in` / `get NSICGP subscription` / `View subscription plans` actions).
3. **Student Dashboard / My Account (`StudentDashboardPage.tsx:456-526`):** Displays a dark **College Decider & Counselling** card with `Unlocked` / `Subscriber Only` badge, status message, and either `Open College Decider` or disabled `Locked` + `View Plans` buttons.
4. **Shared Utility Toolbars (`DeciderRankPredictorButtons.tsx:9-67`):** Renders un-gated `IAT Rank Predictor` and `College Decider` quick-launch buttons (banner or compact variant) across informational portal pages (Counselling Help, Institutes, College Space, Notice Board, Internship Hunt). Clicking `College Decider` routes directly to the page, where the gate runs.
5. **Navbar (`Navbar.tsx:1-105`):** College Decider does **not** appear in the main top navigation bar (`NAV_ITEMS` / `Navbar`).

### B. Login, Verification, Suspension & Subscriber Gate
Before showing the College Decider workspace, `CollegeDeciderFlow` runs both client-side checks (`canAccessCollegeDecider`) and server-enforced Firestore rules (`hasCollegeDeciderAccess()`).

**Client-side Loading & Gate (`CollegeDeciderFlow.tsx:174-213, 930-1014`, `storage.ts:30-64`):**
- **Checking state (`checkingAccess === true`):** Shown while `!authReady || !accessLoaded || (Boolean(user) && (!profileReady || !subscriptionsLoaded))`. Renders `"Checking your subscriber access..."`.
- **Requirements to pass (`isEligible === true`):**
  1. `authReady && accessLoaded && profileReady && subscriptionsLoaded` are all `true`.
  2. `user !== null` and `user.emailVerified === true`.
  3. `accountStatus !== 'suspended'`.
  4. Based on Firestore doc `siteConfig/collegeDeciderAccess` (fallback on missing/error: `{ accessMode: 'subscribers_only', allowedUserIds: [] }`):
     - `'all_verified'`: Any signed-in, email-verified, non-suspended user passes.
     - `'subscribers_and_selected'`: User must either have an active `nsicgp_season_2` subscription (`hasActiveSubscription('nsicgp_season_2')`) **or** have their `uid` inside `accessConfig.allowedUserIds` (up to 150 UIDs).
     - `'subscribers_only'` (default): User must have an active, unexpired subscription doc `subscriptions/{uid}_nsicgp_season_2` (`status == 'active'`).
- **Discrepancy / Note vs. Firestore Rules (`firestore.rules:16, 127-154, 1052`):** In `firestore.rules`, `isAdmin()` (`ajana2006@gmail.com` with verified email) bypasses `hasCollegeDeciderAccess()` for reading `collegeDeciderContent/main`, writing `collegeDeciderSubmissions/{uid}`, `collegeDeciderUsage/{uid}`, `collegeDeciderCounters/{mode}`, and `collegeDeciderCodes/{uid}`. However, on the frontend `CollegeDeciderFlow`, `canAccessCollegeDecider` does **not** grant an admin email bypass—the admin account must still satisfy the active `accessConfig` mode (e.g., hold a subscription or be in `allowedUserIds`) to open the student flow unless `accessMode === 'all_verified'`.

**Locked Screen UI (`!isEligible`, `CollegeDeciderFlow.tsx:949-1014`):**
- Badge: `Subscriber Feature · Locked` | Heading: `This is a subscriber feature`
- Dynamic explanation:
  - Logged out -> `"Sign in with your subscriber account to open College Decider & After-Exam Counselling."` + `[Sign In]` button (opens auth modal) + `[View Subscription Plans]` button.
  - Unverified email -> `"Please verify your email address first, or check your verification status on your Account page."` + `[Open My Account]` + `[View Subscription Plans]`.
  - Suspended -> `"Your account status is currently suspended."` + `[Open My Account]` + `[View Subscription Plans]`.
  - Active verified non-subscriber -> `"College Decider & After-Exam Counselling is unlocked only for active NSICGP Season 2 subscribers promoted by the admin."` + `[Open My Account]` + `[View Subscription Plans]`.

---

### C. Complete End-to-End User Journey (Before Exam vs. After Exam)

Both modes share a single React component (`CollegeDeciderFlow.tsx`) with six `FlowStage` states (`mode_picker`, `confirm_session`, `mode_a_quiz`, `privacy_gate`, `mode_b_quiz`, `results`) plus a full-sheet preview overlay (`pdfPreviewOpen`).

#### Common Persistent Navigation Chrome (`topNavBar`, `CollegeDeciderFlow.tsx:865-928`)
- Left side (always shown, compact labels on mobile during quiz): `[Back to Home]`, `[Back to Rank Predictor]`.
- Right side (shown when `isEligible`):
  - In PDF preview (`pdfPreviewOpen`): `[Back to Results]`.
  - In quiz stages (`confirm_session`, `mode_a_quiz`, `privacy_gate`, `mode_b_quiz`): `[Change Mode]` (mobile: `[Mode]`) -> returns to `mode_picker`.
  - In `results`: `[Switch Mode]` -> returns to `mode_picker`.

#### Step-by-Step Screen Sequence

1. **Stage 1 — Mode Picker (`stage === 'mode_picker'`, `CollegeDeciderFlow.tsx:2681-2741`)**
   - Header: `IATX Edge`, `Subscriber Access Active`, `College Decider & Counselling`.
   - Sub-copy & Admin Tracking Notice: *"When you save answers or download your PDF, the admin can see your name, login email, and that you used College Decider (including PDF download status). Your PDF file itself is not stored."*
   - Two large mode cards:
     - **Card A:** `Mode A · Interest Quiz` / **`Before Exam`** — *"18 quick subject, Economics, CDS & B.Tech preference questions plus optional expected marks out of 240."* -> Calls `handleStartChosenMode('before_exam')`.
     - **Card B:** `Mode B · Counselling` / **`After Exam`** — *"Same 18 questions adapted for counselling — add exact exam marks, category, chance labels & PDF report."* -> Calls `handleStartChosenMode('after_exam')`.
   - **Conditional Resume Banner (`2725-2739`):** Appears if `session.modeA.hasClass12Maths` is truthy (`"You already have saved answers in this session."` + `[Jump to your predicted order ->]`). Note: Clicking this jumps directly to `results` in whichever `session.mode` is currently set in `localStorage` without issuing a new `-ED-N` edit suffix.

2. **Stage 2 — Session Start Confirmation (`stage === 'confirm_session'`, `CollegeDeciderFlow.tsx:2744-2771`)**
   - Heading: `"Start your mentoring session?"`
   - Mode-specific description for `pendingMode`.
   - Buttons:
     - `[Start]` (`handleConfirmSessionStart`): Fires analytics `college_decider_started`; resets `secondaryNotSureSelected` and `explicitPicksNoneSelected`; **if a `beforeExamCode` (for Mode A) or `afterExamCode` (for Mode B) already exists on `session`, flags `pendingEditRevisionRef.current[pendingMode] = true`**; switches `session.mode = pendingMode` and preserves/restores that mode's active code. Routes:
       - **Before Exam (`before_exam`)**: Sets `modeAStep = 0` -> **`mode_a_quiz`** (**skips privacy gate completely**).
       - **After Exam (`after_exam`)**: Routes -> **`privacy_gate`**.
     - `[Not now]`: Returns to `mode_picker`.

3. **Stage 3 (After Exam Only) — Privacy & Consent Gate (`stage === 'privacy_gate'`, `CollegeDeciderFlow.tsx:2777-2822`)**
   - **Before Exam skips this stage completely.**
   - Badge: `Privacy & Consent` | Heading: `"Before we begin After-Exam Counselling"`
   - Copy: *"We do save your answers to prepare your guidance. Only you and the admin can see them. When you save answers or download your PDF, the admin can also see your name, login email, and that you used College Decider (your PDF itself is not stored). If you are under 18, ask a parent before continuing."*
   - Buttons:
     - `[I agree & save]`: Sets `saveToCloudAgreed = true`, resets `secondaryNotSureSelected` & `explicitPicksNoneSelected`, sets `modeBStep = 0` -> **`mode_b_quiz`**.
     - `[Continue without saving]`: Sets `saveToCloudAgreed = false`, sets `modeBStep = 0` -> **`mode_b_quiz`**. *(See Section 6 & 7 for important caveats: code generation and `pdfDownloaded` usage logging still write to Firestore even after declining here.)*

4. **Stage 4 — 18-Question Quiz (`mode_a_quiz` / `mode_b_quiz`, `CollegeDeciderFlow.tsx:1017-2619`)**
   - Contained inside one viewport-height card (`max-h-[calc(100dvh-114px)]`) with sticky header (`Mode A · Before-Exam` or `Mode B · After-Exam · Question X of 18`, red `* Required` pill, `%` progress bar), scrollable question body, and sticky footer:
     - Validation hint when unanswered: `"This question is required — please select or fill an answer above to proceed."`
     - `[Back]` button (`q === 0` returns to `mode_picker`, **not** `confirm_session` or `privacy_gate`; otherwise `q - 1`).
     - `[Next]` button (disabled while `!isStepAnswered`; **hidden entirely** on Step 12 / Question L when picks are selected and `explicitPickConditionAccepted !== true`). On Step 17 (Question 18 of 18), label becomes **`See Predicted Order`** (Before Exam) or **`See Counselling Plan`** (After Exam).
   - **Quiz Completion (`handleFinishModeA` vs `handleFinishModeB`, `679-701`):**
     - Both fire `college_decider_completed`, switch to `stage = 'results'`, and call `ensureModeCounsellingCode` (atomically allocating `NSI27-BE-001` / `NSI27-AE-0001` or incrementing `-ED-N` if `pendingEditRevisionRef` is set).
     - **Important Mode Difference on Cloud Write (`689-700`):** `handleFinishModeA` checks `if (issuedSession.saveToCloudAgreed)` before calling `persistSubmissionIfAgreed` (since Before Exam never saw the privacy gate, `saveToCloudAgreed` stays `null` unless the user previously agreed in After Exam!). `handleFinishModeB` calls `persistSubmissionIfAgreed` unconditionally, which itself early-returns if `!nextSession.saveToCloudAgreed`.

5. **Stage 5 — Results Screen (`stage === 'results'`, `CollegeDeciderFlow.tsx:2828-3686`)**
   - **Summary Header Card (`2831-2900`):** Student name, `Subscriber` pill, `Before Exam` / `After Exam` pill, `Code: NSI27-...`, Expected/Exact Marks `/ 240`, cloud sync status text (`"Saved securely to your account."`, `"Could not sync to cloud right now; your local copy is safe."`, `"Your saved answers have been deleted from our database."`, or `"Could not delete saved answers right now. Please retry."`), `[Edit Answers]` button (resets to step 0 and flags `pendingEditRevisionRef.current[mode] = true` if a mode code exists), and conditional `[Delete my answers]` button (shown only if `hasCloudRecord === true`).
   - **"What we noticed" Card (`2903-2942`):** Rendered in **After Exam only**.
   - **Predicted Preference Order (`2944-3400`):**
     - Title: `Predicted Preference Order (1–11)` (or `1–13` if B.Tech branches are split).
     - Conditional `[Reset to predicted]` button when `session.customOrderIds` is set.
     - **Before Exam only:** Dark-red official projected notice banner (`BEFORE_EXAM_NOTICE_HEADING` + `BEFORE_EXAM_NOTICE_BODY`).
     - Loading state (`contentLoading`): `"Loading your guidance cards..."`.
     - Empty content warning (`!contentLoading && !content`): `"Mentor card notes have not been published yet. Your rule-based preference ranking still works below."`
     - Interactive preference cards: Up/Down arrow reorder buttons (`handleMovePreference`, flagging `pendingEditRevisionRef.current[session.mode] = true`), subject pills, Maths-ineligible red states. **After Exam only:** rows are clickable accordions (`ChevronDown`/`ChevronUp`) revealing `"Why this rank"`, `"Chance note"`, and 4 admin-editable `programCards` boxes (or fallback `"Detailed college card prose will appear once published by the admin."`).
     - Legends & Bottom Warnings: Subject pill priority legend, dark-blue First-pick legend & `First-pick note` (`getFirstPickDisplayState`), legacy/displaced lower-pick amber box, and red Near-home `FREEZE` note.
   - **Next Steps & Counselling Helper (`3403-3621`):**
     - `[Copy my order]` button (copies plain text `1. ...` through `11`/`13` to clipboard, toggling to `Copied 1–N Order` for 2.2s).
     - **Before Exam:** Single paragraph advising the student to preview/download PDF and return to After Exam mode after results.
     - **After Exam:**
       - If `!content?.verified2027`: Amber banner showing `resolvedSettings.counsellingNoticeLine` (hides Round Decision Guide & Offer Helper!).
       - If `content?.verified2027 === true`: **Round Decision Guide** tabs (`Float`, `Freeze`, `Reject`, `Withdraw`, plus hardcoded red per-round FLOAT warning if missing from `floatGuide`) and interactive **Offer Helper — I got:** dropdown (`1–13` options) advising `FREEZE` if `#1` or `FLOAT` if `#2..#13`.
       - If `content` exists (regardless of `verified2027`!): Interactive **Document Checklist** checkboxes (local state, strikethrough on check) and **Seat Acceptance Fee Note & Key Deadlines**.
   - **PDF Actions (`3624-3657`):** `[Preview PDF]` (`handlePreviewPdf`), `[Download PDF]` (`handleDownloadPdf` -> disabled with `"Generating PDF..."` while generating; fires `college_decider_report_downloaded`, writes `collegeDeciderUsage/{uid}` with `pdfDownloaded: true`), red alert banner on `pdfError`, and admin visibility notice.
   - **Feedback Prompt (`3660-3684`):** `"Did this help you decide?"` with `[Yes]`, `[Partly]`, `[No]` buttons (saved in local `session.helpfulFeedback` and sent via analytics `college_decider_helpful`).

6. **Stage 6 — A4 Document Preview (`pdfPreviewOpen === true`, `PdfA4Preview.tsx:185-816`)**
   - Triggered by `[Preview PDF]`. Pressing `Escape`, clicking `[Back to Results]` in top bar, or clicking `[Back to Results]` in toolbar closes it.
   - Toolbar shows filename (`nsicgp-2027-college-decider-<safeName>.pdf`), generation mode summary, `[Back to Results]`, `[Print / Save PDF]` (triggers `window.print()`, **does not** issue sequential codes or record usage), and `[Download PDF]` (triggers `handleDownloadPdf`).
   - Renders styled HTML A4 document matching Mode A vs Mode B sections (`@media print` styles in CSS govern print output).

---

## 3. EVERY QUESTION (BEFORE EXAM & AFTER EXAM IN ACTUAL SCREEN ORDER)

### Mode Comparison Overview
Both **Before Exam (`Mode A · Interest Quiz`)** and **After Exam (`Mode B · Counselling`)** render the exact same 18-step sequence (`q = 0..17`, labeled `Question 1 of 18` through `Question 18 of 18`) inside `renderQuizQuestion(quizMode)` (`CollegeDeciderFlow.tsx:1017-2619`). All 18 steps share `session.modeA`, with **only two steps differing by mode**:
- **Step 13 (Question 14 of 18):** Mode A asks **Student Name + Expected Marks (Optional)**; Mode B asks **Student Name + Exact Marks Scored (`*`) + Overall CRL Rank (Optional) + Category (`*`) + Category Rank (Optional)**.
- **Step 17 (Question 18 of 18):** Mode A shows NIRF + Campus Maturity; Mode B appends **Optional note or doubt for your PDF report (`0/600` chars)**.

Every question displays a red `* Required` pill in the progress header (`2551-2554`) and disables `[Next]` until `isStepAnswered` returns `true` (`1027-1123`). There is **no Skip button** on any screen (`'skip'` only exists in TypeScript types and legacy summaries). Notice also that question letter prefixes appear **out of alphabetical order** on screen: **A, B, C, D, [Degree focus], E (+F), J, K, G, H, I, L**, followed by unlettered Steps 13–17.

---

### Conditional Prompts & Warnings Shared Across Questions

1. **Science vs. B.Tech Branch Conflict Prompt (`renderConflictPrompt`, `CollegeDeciderFlow.tsx:1170-1201`)**
   - **Appears on:** **Step 1 (Question B)** and **Step 5 (Question E)** simultaneously whenever:
     - `hasClass12Maths === 'yes'` **AND**
     - `primarySubject` is `'bio'`, `'che'`, `'phy'`, or `'env'` **AND**
     - `btechBranch` is `'dse'`, `'eecs'`, or `'chem'`.
   - **Exact Question Text:** `"Which matters more to you: {conflictScienceLabel} or B.Tech {conflictBranchLabel}?"`
   - **Options & Saved Values (`modeA.scienceVsBranchChoice`):**
     - `{conflictScienceLabel}` -> `'subject'`
     - `B.Tech {conflictBranchLabel}` -> `'branch'`
   - **Helper Text:** `"If unanswered, {conflictScienceLabel} (Science/Default track) is used."`
   - **Required/Default:** Optional to click; defaults cleanly to `''` (behaves as `'subject'`, keeping `science_default` track). Cleared whenever `hasClass12Maths`, `primarySubject`, or `btechBranch` changes, or when `degreeTrack === 'bs_ms'` (`599-601, 641`).
   - **Effect:** Choosing `'branch'` overrides `chooseDeciderTrack()` (`scoring.ts:352-356`) from `science_default` to `engineering` (only when `Maths !== 'no'`). Also adds a `"Science vs Branch Conflict"` row in the PDF `Your Quiz Answers` block (`reportModel.ts:207-211`).

2. **No-Maths Eligibility Warning (`renderNoMathsWarning`, `CollegeDeciderFlow.tsx:1203-1283`)**
   - **Trigger (`hasClass12Maths === 'no'`):** Fires inline red alert on:
     - **Step 1 (Q2 / B):** `primarySubject` in `['cs', 'eng', 'eco']`
     - **Step 2 (Q3 / C):** `secondarySubjects` includes `'cs'`, `'eng'`, or `'eco'`
     - **Step 3 (Q4 / D):** `careerGoal` in `['tech_data', 'engineering', 'finance_policy']`
     - **Step 5 (Q6 / E):** `btechBranch` in `['dse', 'eecs', 'chem', 'any']`
     - **Step 6 (Q7 / J):** `economicsInterest` in `['want', 'open', 'first_priority', 'interested_with_subjects', 'backup_only']`
   - **Gap:** Step 7 (**Question K — Kolkata CDS**) has **no** No-Maths warning even though Kolkata CDS (`id: 3`) requires Class 12 Maths!
   - **Exact Text:** `"This needs Class 12 Maths, so you are not eligible for those programmes."`
   - **Buttons:**
     - `[Change my answer]`: Clears that field (or filters Maths subjects out of `secondarySubjects`) and resets local ack `noMathsAckByStep[stepIdx] = false`.
     - `[Continue]`: Sets local `noMathsAckByStep[stepIdx] = true` and advances (`goNext()`). Note: The main `[Next]` button at the bottom is *not* disabled by this warning—students can also click `[Next]` directly without clicking `[Continue]`. Changing `hasClass12Maths` resets all `noMathsAckByStep`.

---

### Screen-by-Screen Reference (Questions 1 to 18)

#### Question 1 of 18 (`q = 0`) — Both Modes Identical
- **Exact Question:** `A. Did you have Mathematics in Class 12?` (`1292`)
- **Helper Text:** `"6 of the 13 IISER options require Class 12 Mathematics (CDS, Bhopal B.Tech & BS Economics tracks)."` (`1318`)
- **Options & Saved Values (`modeA.hasClass12Maths`):**
  - `Yes, I have Maths` -> `'yes'`
  - `No Maths` -> `'no'`
- **Input Type / Required / Default / Limits:** Single-select toggle chips. **Required** (`'yes'` or `'no'`). Default `''` (on cloud export if blank, treated as `!== 'no'`, i.e., `true`). No Skip/None.
- **Visibility:** Always shown.
- **Side Effects on Change (`599-601, 1299, 1309`):** Resets `noMathsAckByStep` and clears `modeA.scienceVsBranchChoice`.
- **Effect on Ranking / Explanation / Screen / PDF:**
  - **Ranking (Step 3.7, `scoring.ts:785-790`):** If `'no'`, forces all 6 `mathsRequired` programmes (`3, 9, 10, 11, 12, 13`) to the bottom in relative order; blocks `engineering` conflict override (`scoring.ts:354`); ignores explicit picks for Maths-required IDs (`702, 722`).
  - **Explanations, Screen & PDF:** Marks ineligible rows red with `"— Not eligible: needs Class 12 Maths"`, strips subject badges & chance labels from ineligible rows, inserts a `"Without Class 12 Maths..."` bullet into `"What we noticed"`, disables First-Pick highlighting/legend/freeze-note if pick `#1` requires Maths (`explicitPickRules.ts:146`), and prints `A. Class 12 Maths: Yes/No` in PDF `Your Quiz Answers`.

#### Question 2 of 18 (`q = 1`) — Both Modes Identical
- **Exact Question:** `B. What is your first subject priority?` (`1325`)
- **Helper Text:** None normally; shows Conflict Prompt and/or No-Maths Warning when triggered.
- **Options & Saved Values (`modeA.primarySubject`):**
  - `Biology` -> `'bio'`, `Chemistry` -> `'che'`, `Physics` -> `'phy'`, `Maths` -> `'mat'`, `Earth & Climate` -> `'env'`, `Coding & Data` -> `'cs'`, `Engineering` -> `'eng'`, `Economics` -> `'eco'`, `Not sure` -> `'none'`.
- **Input Type / Required / Default / Limits:** Single-select chips. **Required** (`Boolean(primarySubject) && primarySubject !== 'skip'`). Default `''`. Skip/None option: `Not sure` (`'none'`).
- **Side Effects on Change (`592-614`):** Clears `secondaryNotSureSelected`; clears `scienceVsBranchChoice`; removes matching tag from `secondarySubjects`; clears `economicsInterest = ''` if changed to `'eco'`; clears `btechBranch = ''` if changed to `'eng'`.
- **Effect on Ranking / Explanation / Screen / PDF:**
  - **Ranking:** Primary driver of **Track Selection** (`eco` -> `economics`, `cs` -> `data_science`, `eng` -> `engineering`, else `science_default` unless overridden; `scoring.ts:327-364`) and **Starting List** (`bio`, `che`, `phy` have custom starting lists; `mat` or `Not sure` also enable `econOpenTriggered` or `engineering` fallback under Step 3.3 / Track Selection). Also switches the fallback subject label in Step 3.6's reason string!
  - **Screen & PDF:** Updates PDF main list heading to `FINAL PREFERENCE ORDER (According to <Subject>)`, sets the **Navy Blue** primary badge (`biol/chem/phys/math/earths/code/engg/econ`), drives `Key Preferences`, `ratingContradictionNote`, `buildProgrammeJustificationParagraph`, and career/counselling advice prose.

#### Question 3 of 18 (`q = 2`) — Both Modes Identical
- **Exact Question:** `C. Second subject priority (excluding first) & optional 1–5 ratings` (`1360-1361`)
- **Sub-section Heading & Helper Text (`1405-1410`):**
  - `"Subject interest ratings (1–5, optional)"`
  - `"Used in your explanations and advice without overriding your suggested list. Leave blank if you prefer not to rate."`
- **Part 1 — Second Subject Priority (`modeA.secondarySubjects`):**
  - **Options:** All `TAG_LABELS` *except* `primarySubject` (`bio, che, phy, mat, env, cs, eng, eco`), plus `Not sure` (sets `secondarySubjects = []` and local UI state `secondaryNotSureSelected = true`).
  - **Input Type / Required:** Chips acting as **single-select toggle** (`handleModeAUpdate('secondarySubjects', [t.key])`—despite `TagKey[]` array type in schema, UI only stores `0` or `1` element; clicking the active chip deselects to `[]`, disabling Next until another chip or `Not sure` is clicked!). **Required** (`secondarySubjects.length > 0 || secondaryNotSureSelected`). Default `[]`.
- **Part 2 — Optional 1–5 Subject Interest Ratings (`modeA.subjectInterestRatings` & synced to `modeB.ratings`):**
  - **Items:** 5 rows (`Biology` `'bio'`, `Chemistry` `'che'`, `Physics` `'phy'`, `Mathematics` `'mat'`, `Data Science / CS` `'cs'`). *(Note: `env`, `eng`, `eco` are NOT shown here even though `modeB.ratings` stores all 8 keys at default `3`.)*
  - **Options:** Toggle buttons `1`, `2`, `3`, `4`, `5` per row (clicking an active number deletes the key from `subjectInterestRatings`, leaving `modeB.ratings[key]` at the prior value). Optional.
- **Effect on Ranking / Explanation / Screen / PDF:**
  - **Second Subject (`C`):**
    - **Ranking:** If `'cs'` on `science_default`, triggers **Step 3.2 Coding Boost** (moves `3, 10, 9` after `6`); if `'eco'` (when `B !== 'eco'`), triggers **Step 3.3 `econWant`**. Otherwise no direct primary-list ranking change (`bio`, `che`, `phy`, `mat`, `env`, `eng` have **no ranking effect** on the primary list!).
    - **Screen & PDF:** Renders the **Deep Yellow** 2nd-priority badge (`subjectBadges.ts:98-105`), adds `"Secondary Priority"` to `Key Preferences`, and generates the entire **`ALTERNATIVE VIEW: ACCORDING TO <SUBJECT>`** section in A4 Preview & PDF (re-running `evaluateCollegeDecider` with `C` swapped in as `B` and `explicitPicks: []`).
  - **Optional 1–5 Ratings (`subjectInterestRatings`):**
    - **Minor hidden ranking effect despite helper copy saying *"without overriding your suggested list"*:** If `Mathematics` (`mat`) is rated **`5`**, `mathsRating === 5` triggers **Step 3.3 `econOpenTriggered`** when `J = 'open'` (`scoring.ts:463-466, 523`), moving `[13, 12]` to positions `8–9`! All other ratings (`bio, che, phy, cs`, or `mat` 1–4) have **no ranking effect**.
    - **Explanation/PDF:** Triggers `Interest rating check` warning if primary subject is rated `<=2` while another is `>=4`, or gap `>=2` (`scoring.ts:391-425`), and prints `Subject Interest Ratings` in Quiz Answers.

#### Question 4 of 18 (`q = 3`) — Both Modes Identical
- **Exact Question:** `D. What is your main career goal?` (`1473`)
- **Helper Text:** None normally; shows No-Maths Warning if Maths=`'no'` and selection is `tech_data`, `engineering`, or `finance_policy`.
- **Options & Saved Values (`modeA.careerGoal`):**
  - `Research` -> `'research_phd'`
  - `Data Science / AI` -> `'tech_data'`
  - `Engineering` -> `'engineering'`
  - `Economics / Finance` -> `'finance_policy'`
  - `Mixed or not sure` -> `'exploring'`
- **Input Type / Required / Default:** Single-select chips. **Required** (`Boolean(careerGoal) && careerGoal !== 'skip'`). Default `''` (cloud summary fallback `'exploring'`). Skip/None equivalent: `Mixed or not sure` (`'exploring'`).
- **Effect on Ranking / Explanation / Screen / PDF:**
  - **Ranking:** **Has ranking effect ONLY if Question B (`primarySubject`) is empty, `'none'` (`Not sure`), or `'skip'`**, where `'finance_policy'` -> `economics` track, `'tech_data'` -> `data_science` track, `'engineering'` -> `engineering` track (`scoring.ts:337-349`). When a specific subject was picked in Question B, Question D has **No ranking effect**.
  - **PDF / Narratives:** Printed in Student Details (`Career Goal: ...`), Quiz Answers, and drives skill/internship recommendations in `FINAL CAREER ADVICE` (`reportNarratives.ts:942-1031`).

#### Question 5 of 18 (`q = 4`) — Both Modes Identical
- **Exact Question:** `Degree focus: Do you want 5-year BS-MS only, or stay open to B.Tech / BS Econ?` (`1505`)
- **Helper Text:** `"Choosing BS-MS only moves the three IISER Bhopal B.Tech programmes to the bottom."` (`1526`)
- **Options & Saved Values (`modeA.degreeTrack`):**
  - `5-yr BS-MS only (move B.Tech to end)` -> `'bs_ms'`
  - `Open to BS-MS, B.Tech & BS Econ` -> `'all'`
- **Input Type / Required / Default:** Single-select chips. **Required**. Default `''`.
- **Side Effects (`634-642`):** Selecting `'bs_ms'` automatically sets `btechBranch = 'not_interested'`, clears `btechBranchStrict = ''`, and clears `scienceVsBranchChoice = ''`. Selecting `'all'` clears legacy `btechFallback = ''`.
- **Effect on Ranking / Screen / PDF:** Note discrepancy with helper label—despite saying *"BS-MS only"*, it ONLY moves the 3 **B.Tech** branches (`10, 9, 11`) to the end in **Step 3.5** (it does **not** move BS Econ `12, 13` or Kolkata CDS `3`!). Also triggers Question L contradiction alerts against picking `9, 10, 11`. Printed in Quiz Answers only if `'bs_ms'` (omits `'all'`; `reportModel.ts:214`).

#### Question 6 of 18 (`q = 5`) — Both Modes Identical (with Conditional Question F)
- **Exact Question:** `E. Which IISER Bhopal B.Tech branch interests you?` (`1533`)
- **Options & Saved Values (`modeA.btechBranch`):**
  - `Data Science (DSE)` -> `'dse'`
  - `Electrical & Computer Science (EECS)` -> `'eecs'`
  - `Chemical Engineering` -> `'chem'`
  - `Open to any branch` -> `'any'`
  - `Not interested in B.Tech` -> `'not_interested'` (**Hidden** when `primarySubject === 'eng'`; `1534, 1540-1542`)
- **Conditional Sub-Question F (`1544, 1563-1585`):**
  - **Appears when:** `btechBranch` is `'dse'`, `'eecs'`, or `'chem'`.
  - **Exact Question:** `F. Since you chose a specific branch: *`
  - **Options & Saved Values (`modeA.btechBranchStrict`):**
    - `Only this branch` -> `'only_this'` (**Required** before Step 5 Next enables!)
    - `Other branches are fine` -> `'other_fine'`
- **Side Effects (`616-632`):** Choosing `dse | eecs | chem | any` clears legacy `btechFallback = ''` and auto-switches `degreeTrack` from `'bs_ms'` back to `'all'`. Choosing `'any'` or `'not_interested'` clears `btechBranchStrict = ''`. Also displays Conflict Prompt & No-Maths Warning when applicable.
- **Effect on Ranking / Screen / PDF:**
  - **Track Selection (`scoring.ts:351-360`):** Picking `dse|eecs|chem` can shift track to `engineering` (via `scienceVsBranchChoice === 'branch'` if Maths=`yes`, OR if `primarySubject` is `'mat'`, `'none'`, `''` and `G >= 4`).
  - **Step 3.1 (`469-493`):** Rotates chosen branch ID (`10`, `9`, or `11`) to be first among the 3 B.Tech slots.
  - **Step 3.5 (`620-646`):** `'not_interested'` moves all 3 B.Tech IDs to the end; `F = 'only_this'` moves the *other 2* B.Tech IDs to the end **and splits the grouped B.Tech display row into 3 separate rows (`1–13` view)** (`displayRows.ts:56-62`). Both E & F drive Question L contradictions and `Key Preferences`.

#### Question 7 of 18 (`q = 6`) — Both Modes Identical
- **Exact Question:** `J. How keen are you on Economics (Bhopal BS Econ / Tirupati BS Econ & Stat)?` (`1595`)
- **Options & Saved Values (`modeA.economicsInterest`):**
  - `Want it` -> `'want'`
  - `Open to it` -> `'open'`
  - `Not interested` -> `'not_interested'` (**Hidden** when `primarySubject === 'eco'`; `1596, 1600-1602`)
- **Input Type / Required / Warnings:** Single-select chips. **Required**. Shows No-Maths warning on `'want'` / `'open'` (or legacy equivalents) when `hasClass12Maths === 'no'`.
- **Effect on Ranking / Screen / PDF:**
  - **Step 3.3 (`518-586`, when `B !== 'eco' && track !== 'economics'`):** `'want'` moves `[13, 12]` to index `4` (`data_science`) or index `7` (other tracks); `'open'` moves `[13, 12]` to index `7` *only* if `track === 'data_science'`, `B === 'mat'`, or `subjectInterestRatings.mat === 5`.
  - **Step 3.5 (`655-662`):** `'not_interested'` moves `[12, 13]` to the bottom keeping relative order and blocks Question L picks for IDs `12, 13`.
  - **Screen & PDF:** Appears in `Key Preferences` (when secondarySubjects empty and `want`/`open`) and Quiz Answers.

#### Question 8 of 18 (`q = 7`) — Both Modes Identical
- **Exact Question:** `K. Data Science course preference (IISER Kolkata CDS)` (`1628`)
- **Helper Text:** `"Selecting \"Only pure BS-MS\" moves Kolkata BS-MS Computational and Data Sciences to the end."` (`1649`)
- **Options & Saved Values (`modeA.cdsPreference`):**
  - `Open to Kolkata CDS` -> `'open_cds'`
  - `Only pure BS-MS` -> `'only_pure_bsms'`
- **Input Type / Required / Warnings:** Single-select chips. **Required**. **No No-Maths warning is rendered here.**
- **Effect on Ranking / Screen / PDF:** Step 3.5 moves ID `3` (`IISER Kolkata BS-MS (CDS)`) to the end if `'only_pure_bsms'` (`648-653`). Otherwise no move. Shown in `Key Preferences` (if `open_cds` and no secondary/BTech/Econ preference) and Quiz Answers.

#### Question 9 of 18 (`q = 8`) — Both Modes Identical
- **Exact Question:** `G. How much do you want your first subject or branch? (1–5)` (`1656`)
- **Helper Text:** `"1 = low, 5 = absolute must (G = 5 blocks institute lock on DS/Engineering)."` (`1672`)
- **Options & Saved Values (`modeA.firstPriorityStrength`):** Numeric buttons `1`, `2`, `3`, `4`, `5` (saved as `number`, fallback `3` in `scoring.ts` & `chooseDeciderTrack`). **Required** (`typeof firstPriorityStrength === 'number'`).
- **Effect on Ranking / Screen / PDF:**
  - **Track Selection (`scoring.ts:357-360`):** When `B` is `'mat'`, `'none'`, or empty and E picked a specific branch, **`G >= 4`** switches track to `engineering`.
  - **Step 3.4 Institute Lock (`scoring.ts:595-598`):** Setting **`G = 5` completely disables both the `150+` marks lock and `H > G` reputation lock** on Data Science and Engineering tracks. Setting `G < H` on those tracks enables reputation lock when `G !== 5`. Printed in Quiz Answers (`G. First Priority Rating: X / 5`).

#### Question 10 of 18 (`q = 9`) — Both Modes Identical
- **Exact Question:** `H. How much does institute reputation matter to you? (1–5)` (`1679`)
- **Helper Text:** `"On Data Science and Engineering tracks, H > G (unless G = 5) locks Pune, Kolkata, Mohali & Bhopal BS-MS on top."` (`1695`)
- **Options & Saved Values (`modeA.instituteImportance`):** Numeric buttons `1`, `2`, `3`, `4`, `5` (`number`, fallback `3`). **Required**.
- **Effect on Ranking / Screen / PDF:** On `data_science` and `engineering` tracks only, if `H > G` and `G !== 5`, **Step 3.4** moves `[1, 2, 4, 5]` (Pune, Kolkata, Mohali, Bhopal BS-MS) to positions `1–4` (`592-616`). No ranking effect on `science_default` or `economics`. Printed in Quiz Answers (`H. Institute Importance: X / 5`).

#### Question 11 of 18 (`q = 10`) — Both Modes Identical
- **Exact Question:** `Home State / UT (for near-home FREEZE advisory)` (`1702`)
- **Helper Text:** `"Near-home preference never changes the preference order. Living in a state gives no admission advantage."` (`1729`)
- **Options & Saved Values (`modeA.homeState`):** Live search filter box (`placeholder="Search your state or UT..."`, local `stateFilter`) filtering 36 clickable chips from `INDIAN_STATES_AND_UTS` (exact string name saved, e.g., `'Kerala'`, `'Maharashtra'`). **Required** (`homeState.trim().length > 0`).
- **Effect on Ranking / Screen / PDF:** **No ranking effect.** Used in `getNearHomeAdvisory()` (matching `HOME_STATE_IISER_NAME` for the 7 IISER states: Maharashtra, West Bengal, Punjab, Madhya Pradesh, Kerala, Andhra Pradesh, Odisha) when `I >= 4`; also referenced in Student Details (`Home State: ...`), counselling/near-home prose (`reportNarratives.ts:696-740`), and legacy hash seed.

#### Question 12 of 18 (`q = 11`) — Both Modes Identical
- **Exact Question:** `I. How much does studying near home matter to you? (1–5)` (`1736`)
- **Helper Text:** `"Never changes your 1–13 order. If 4 or 5 and your state has an IISER, a red FREEZE reminder is added below your list."` (`1752`)
- **Options & Saved Values (`modeA.nearHomeImportance`):** Numeric buttons `1`, `2`, `3`, `4`, `5` (`number`, fallback `3`). **Required**.
- **Effect on Ranking / Screen / PDF:** **No ranking effect.** If `>= 4` and `homeState` is one of the 7 IISER states, renders the red **`Near-home note:`** box/line below the order on Results, A4 Preview, and PDF (`scoring.ts:114-121`), and generates home-proximity prose in Mode B justifications (`reportNarratives.ts:696-740`) & Final Counselling Advice.

#### Question 13 of 18 (`q = 12`) — Both Modes Identical (Question L Gate & Pop-ups)
- **Exact Question:** `L. Any college you definitely want first? (Pick up to 3, or No specific preference)` (`1760`)
- **Helper Text (`2207`):** `"Maths eligibility still keeps Maths-required options at the bottom when Class 12 Maths is No."`
- **Options (`modeA.explicitPicks`):**
  - Full-width toggle button: `No specific preference (let my quiz answers decide)` -> sets `explicitPicks = []`, `explicitPickRatings = {}`, `explicitPickConditionAccepted = false`, `explicitPickCriteriaAcknowledged = false`, `explicitPickPlacementChoice = ''`, `explicitPickSubWarningAck = false`, `explicitPicksNoneSelected = true`.
  - Scrollable 13-programme multi-select list (`DECIDER_PROGRAMS`, IDs `1–13`), **limit 3 (`MAX_EXPLICIT_PICKS = 3`)**: unselected chips become disabled once 3 are picked. Selected chips show `#1`, `#2`, `#3` pill badges in selection order.
  - **No-Maths Inline Label:** When `hasClass12Maths === 'no'` and `prog.mathsRequired`, unselected label turns red (`text-red-600`) with `" (Not eligible: needs Class 12 Maths)"`—still clickable (`1905-1908`)!
- **Sequential Sub-States & Gates Required to Enable `[Next]` (`1061-1088, 1920-2205`):**
  1. **Zero Picks:** Must click `No specific preference` (`explicitPicksNoneSelected === true`).
  2. **Contradiction Alert (`1920-1960`, `explicitPickRules.ts:40-96`):** Checks each pick against `BS-MS only / Not interested in B.Tech` (IDs `9,10,11`), strict branch `only_this` (other B.Tech IDs), and `economicsInterest === 'not_interested'` (IDs `12,13`). Blocks BOTH the Warning Gate and `[Next]` until user clicks `[Remove <Programme>]` or `[Change <Earlier Step>]` (jumps directly to Step 4, 5, or 6). Note: Contradictions are **UI-gated at Step 12**—if the user goes *back* via Back button and changes Steps 4/5/6 later without re-visiting Step 12, `scoring.ts` does **not** enforce contradictions cleanly except Step 3.5 rejections running *before* Step 3.6!
  3. **Big Red Warning Accept/Decline Gate (`1962-1999, 2595-2599`):** Shown when `picks.length > 0 && contradictions.length === 0 && explicitPickConditionAccepted !== true`. **Hides the bottom `[Next]` button completely.**
     - **Legacy Re-confirm Notice (`1970-1974`):** If `explicitPickConditionAccepted === undefined`, shows `"You have saved college pick(s) from before this rule was added. Please confirm them again below to continue."` *(Bug/Quirk: Removing the last pick sets `explicitPickConditionAccepted: undefined` (`1815`), so re-selecting a pick displays this legacy notice!)*
     - **Heading:** `IMPORTANT WARNING — DEFINITELY WANTED COLLEGE`
     - **Body:** *"If you select any college that you definitely want, there is a high chance that it will be placed very high at the top of your preference order (and if you freeze it, you give up upgrades to every college listed above it). Would that be OK to you?"*
     - Buttons: `[Accept Condition]` (`explicitPickConditionAccepted = true`) | `[Decline Condition]` (calls `clearAllPicksAndDecline()`, sets `false` & selects "No specific preference", restoring `[Next]`).
  4. **0–5 Importance Ratings + Placement Criteria Checkbox (`2001-2085`):** Shown once condition is accepted. Includes `"Decline & Clear Picks"` link, per-pick rating cards `#1 Priority`, `#2 Priority`, `#3 Priority` with buttons `0, 1, 2, 3, 4, 5` (`modeA.explicitPickRatings[id]`), and a mandatory blue box:
     - **Criteria text:** *"Placement criteria: A rating of **4 or 5 out of 5** counts as strongly wanting that college and moves it up in your preference order. Ratings **0 to 3** do not force-move it. Picks #2 and #3 move only if rated 4 or 5, and are placed directly after pick #1 (never above it); if pick #1 does not move or is Maths-ineligible, they start at position #2."*
     - **Required Checkbox (`explicitPickCriteriaAcknowledged`):** `"I understand this rating criteria (4–5 moves strongly; 0–3 does not)."`
  5. **Lower-Reputation Pick #1 Confirmation Pop-up (`needsLowerRepPopup`, `1779-1790, 1857-1868, 2087-2202`):**
     - **Triggers when:** Condition accepted, no contradictions, pick `#1` is Maths-eligible, pick `#1` is rated `4` or `5`, and `!isHighReputationProgram(firstPickId)` (i.e., NOT Pune `1`, Kolkata BS-MS `2`, Mohali `4`, or Bhopal BS-MS `5`). Picks `#2` and `#3` **never** trigger this modal.
     - **Auto-open Quirk:** Clicking rating `4` or `5` on pick `#1` auto-opens the modal (`1865`), **whereas** if pick `#1` was already rated `4–5` before clicking `[Accept Condition]`, the modal stays closed and only the amber inline banner (`Action required: Confirm where lower-reputation pick #1 ...` + `[Choose Placement]`) appears.
     - **Modal Content (`2123-2199`):** Warning body reiterating non-core status + freeze upgrade trade-off; 2 required placement choices (`Place exactly #1` -> `'exact_first'`, `Place at #2, never #1` -> `'place_at_2'`); required dark-red checkbox (`explicitPickSubWarningAck`: *"I understand this warning and explicitly confirm my placement choice for {name}."*); `[Cancel]` & `[Confirm Placement]` (disabled until both choice & checkbox are set).
- **Effect on Ranking / Screen / PDF:** Executes **Step 3.6** (`scoring.ts:685-783`), sets `L.*` rows in Quiz Answers (`reportModel.ts:274-303`), and activates **Dark Blue `#1E3A8A`** highlight, `Dark blue marks your first pick.` legend, and dynamic `First-pick note:` on Results, A4 Preview, and PDF via `getFirstPickDisplayState()` (`explicitPickRules.ts:115-174`).

#### Question 14 of 18 (`q = 13`) — DIFFERS BY MODE
- **Mode A (Before Exam, `2217, 2315-2357`):**
  - **Exact Question:** `Your Name & Expected Marks out of 240 (Before Exam)`
  - **Field 1:** `Student Name (printed big on PDF report) *` (`modeB.studentName`, text, `maxLength={100}`, placeholder `"Enter your full name"`). **Required** (`trim().length > 0`; prefilled from `user.displayName`).
  - **Field 2:** `Expected Marks out of 240 (Optional)` (`modeA.expectedMarksBeforeExam`, number `min=0, max=240, step=0.5`, placeholder `"e.g. 155"`). **Optional** (if non-empty, must parse within `0..240`).
  - **Live CRL Box:** When entered, shows `"Website preview CRL range at X/240: <estimate> (Downloadable PDF shows "Expected marks as reported by student" only — no expected rank is printed.)"`
- **Mode B (After Exam, `2216, 2218-2313`):**
  - **Exact Question:** `Your Name, Category & Exact Exam Marks / Rank (After Exam)`
  - **Field 1:** `Student Name (printed big on PDF) *` (`modeB.studentName`, `maxLength=100`). **Required**.
  - **Field 2:** `Exact Marks Scored (0–240) *` (`modeB.marks`, number `min=0, max=240, step=0.5`, placeholder `"e.g. 142"`). **Required** (`0..240`).
  - **Field 3:** `Overall CRL Rank (if out)` (`modeB.crlRank`, text, `maxLength=24`, placeholder `"Optional"`). **Optional**.
  - **Field 4:** `Category *` (`modeB.category`), single-select buttons: `'General'`, `'OBC-NCL'`, `'SC'`, `'ST'`, `'EWS'`, `'PwD'`, `'KM'`. **Required**.
  - **Field 5:** `Category Rank (if out)` (`modeB.categoryRank`, text, `maxLength=24`, placeholder `"Optional"`). **Optional**.
  - **Live CRL Box:** When `marks` valid, shows website CRL estimate (`calculateApproximateOverallRank`) + note that PDF prints exact marks only.
- **Effect on Ranking / Screen / PDF:**
  - **Hidden/Key Ranking Effect (`scoring.ts:590-616`):** In **both modes**, having reported marks **`>= 150`** (`modeB.marks` in After Exam, fallback to `expectedMarksBeforeExam` if `modeB.marks` empty; `expectedMarksBeforeExam` in Before Exam) triggers **Step 3.4 `150+` Marks Institute Lock** on `data_science` and `engineering` tracks unless `G === 5`!
  - **CRL Rank & Category (Mode B):** Drive per-row chance badges (`evaluateChanceForProgram`—`crlRank` takes precedence over `marks`; `PwD`/`KM` return `'Not estimated'`). **Never** change the 1–13 order. (`categoryRank` is display/PDF only—unused in chance calculation.)

#### Question 15 of 18 (`q = 14`) — Both Modes Identical
- **Exact Question:** `How do you feel about coding & programming?` (`2362`)
- **Helper Text:** `"On the Science/Default track, loving heavy coding boosts Kolkata CDS, Bhopal DSE, and EECS right after IISER TVM."` (`2385`)
- **Options & Saved Values (`modeA.codingComfort`):**
  - `Love heavy coding` -> `'love'`
  - `Want to learn` -> `'learn'`
  - `Basic only` -> `'basic'`
  - `Prefer lab work` -> `'lab'`
- **Input Type / Required:** Single-select chips. **Required**.
- **Effect on Ranking / Screen / PDF:** `'love'` triggers **Step 3.2 Coding Boost** on `science_default` (`[3, 10, 9]` placed directly after `6`; `scoring.ts:496-515`). `'learn'`, `'basic'`, `'lab'` have **no ranking effect**. Printed in Quiz Answers & used in Career Advice skill blocks.

#### Question 16 of 18 (`q = 15`) — Both Modes Identical
- **Exact Question:** `Campus vibe preference (context only; never changes order)` (`2392`)
- **Options & Saved Values (`modeA.campusSetting`):**
  - `Old research campus` -> `'legacy'`
  - `Tech-driven hub` -> `'tech_growth'`
  - `Quiet & scenic` -> `'scenic_quiet'`
  - `No preference` -> `'no_pref'`
- **Input Type / Required:** Single-select chips. **Required**.
- **Effect:** **No ranking effect.** Displayed in Quiz Answers and used as optional style commentary in Mode B College-Specific Justifications (`reportNarratives.ts:680-687`).

#### Question 17 of 18 (`q = 16`) — Both Modes Identical
- **Exact Question:** `Preferred region & climate (context only; never changes order)` (`2417`)
- **Part 1 — Preferred Region (`modeA.preferredRegion`, Required):** `North India` (`'North'`), `East India` (`'East'`), `West India` (`'West'`), `Central India` (`'Central'`), `South India` (`'South'`), `Anywhere` (`'Anywhere'`).
- **Part 2 — Climate Comfort (`modeA.weatherPref`, Optional):** `Cool winters` (`'cool_winter'`), `Coastal & humid` (`'coastal_humid'`), `Warm & dry` (`'warm_dry'`), `Adjust anywhere` (`'adjust'`). (Helper sublabel explicitly says `(optional)`; not checked by `isStepAnswered`).
- **Effect:** **No ranking effect.** Appears in Quiz Answers and regional/climate prose inside Mode B College-Specific Justifications (`reportNarratives.ts:689-755`).

#### Question 18 of 18 (`q = 17`) — DIFFERS AT BOTTOM EXTRA FIELD
- **Exact Question:** `NIRF / campus maturity context & optional notes` (`2470`)
- **Sub-field 1 (`modeA.nirfImportance`, Required):** `"How much do NIRF rankings matter? (context reminder only; never changes order) *"` — `1 · Not important` (`1`), `2 · Slightly` (`2`), `3 · Moderate` (`3`), `4 · Important` (`4`), `5 · Very high` (`5`).
- **Sub-field 2 (`modeA.campusAgePref`, Required):** `"Campus maturity preference (context only) *"` — `Settled legacy` (`'settled'`), `Balanced mix` (`'balanced'`), `Newer & agile` (`'newer'`).
- **Sub-field 3 — Mode B ONLY (`2521-2535`):** `"Optional note or doubt for your PDF report ({length}/600)"` (`modeB.notes`, textarea, `maxLength={600}`, optional). **Hidden in Before Exam.**
- **Finish Button Label:** `See Predicted Order` (Mode A) / `See Counselling Plan` (Mode B).
- **Effect:** **No ranking effect.** `nirfImportance >= 4` adds the `nirfindia.org` reminder to `"What we noticed"`; `campusAgePref` adds minor context to Mode B justifications; `modeB.notes` is saved to cloud (`submissions`) and printed under `"Your Questions / Notes"` in After-Exam A4 Preview/PDF.

---

## 4. ALGORITHM (`scoring.ts`, `programs.ts`, `displayRows.ts`, `explicitPickRules.ts`, `subjectBadges.ts`)

### A. Complete Programme Catalogue (13 Options)
Defined in `DECIDER_PROGRAMS` (`src/features/collegeDecider/programs.ts:18-188`), IDs match `PREDICTOR_PROGRAMS` in `rankPredictorData.ts`:

| ID | Full Name (`name`) | Short Name (`shortName`) | Campus / State / Region | Class 12 Maths Required (`mathsRequired`) | Degree Group | High-Rep Core (`HIGH_REP_CORE_IDS`) |
|---|---|---|---|---|---|---|
| **1** | IISER Pune BS-MS | Pune BS-MS | IISER Pune, Maharashtra (West) | No | `bs_ms` | **Yes** |
| **2** | IISER Kolkata BS-MS | Kolkata BS-MS | IISER Kolkata, West Bengal (East) | No | `bs_ms` | **Yes** |
| **3** | IISER Kolkata BS-MS (CDS) | Kolkata CDS | IISER Kolkata, West Bengal (East) | **Yes** | `bs_ms` | No |
| **4** | IISER Mohali BS-MS | Mohali BS-MS | IISER Mohali, Punjab (North) | No | `bs_ms` | **Yes** |
| **5** | IISER Bhopal BS-MS | Bhopal BS-MS | IISER Bhopal, Madhya Pradesh (Central) | No | `bs_ms` | **Yes** |
| **6** | IISER TVM BS-MS | TVM BS-MS | IISER Thiruvananthapuram, Kerala (South) | No | `bs_ms` | No |
| **7** | IISER Tirupati BS-MS | Tirupati BS-MS | IISER Tirupati, Andhra Pradesh (South) | No | `bs_ms` | No |
| **8** | IISER Berhampur BS-MS | Berhampur BS-MS | IISER Berhampur, Odisha (East) | No | `bs_ms` | No |
| **9** | IISER Bhopal B.Tech EECS | Bhopal B.Tech EECS | IISER Bhopal, Madhya Pradesh (Central) | **Yes** | `btech` | No |
| **10** | IISER Bhopal B.Tech DSE | Bhopal B.Tech DSE | IISER Bhopal, Madhya Pradesh (Central) | **Yes** | `btech` | No |
| **11** | IISER Bhopal B.Tech Chemical Engg | Bhopal B.Tech ChemE | IISER Bhopal, Madhya Pradesh (Central) | **Yes** | `btech` | No |
| **12** | IISER Bhopal BS Economic Sciences | Bhopal BS Econ | IISER Bhopal, Madhya Pradesh (Central) | **Yes** | `bs_econ` | No |
| **13** | IISER Tirupati BS Econ & Stat Sci | Tirupati BS Econ&Stat | IISER Tirupati, Andhra Pradesh (South) | **Yes** | `bs_econ` | No |

---

### B. All 7 Starting Reference Lists in Full (`scoring.ts:61-76, 427-446`)

| Starting List Key | Notice Label | Exact 1–13 Starting Order (by Programme Name) |
|---|---|---|
| `science_default` (`bio`) | `Biology reference` | 1. IISER Pune BS-MS -> 2. IISER Mohali BS-MS -> 3. IISER Kolkata BS-MS -> 4. IISER TVM BS-MS -> 5. IISER Bhopal BS-MS -> 6. IISER Berhampur BS-MS -> 7. IISER Tirupati BS-MS -> 8. IISER Kolkata BS-MS (CDS) -> 9. IISER Bhopal B.Tech DSE -> 10. IISER Bhopal B.Tech EECS -> 11. IISER Bhopal B.Tech Chemical Engg -> 12. IISER Tirupati BS Econ & Stat Sci -> 13. IISER Bhopal BS Economic Sciences |
| `science_default` (`che`) | `Chemistry reference` | 1. IISER Kolkata BS-MS -> 2. IISER Pune BS-MS -> 3. IISER Mohali BS-MS -> 4. IISER Bhopal BS-MS -> 5. IISER TVM BS-MS -> 6. IISER Berhampur BS-MS -> 7. IISER Tirupati BS-MS -> 8. IISER Kolkata BS-MS (CDS) -> 9. IISER Bhopal B.Tech DSE -> 10. IISER Bhopal B.Tech EECS -> 11. IISER Bhopal B.Tech Chemical Engg -> 12. IISER Tirupati BS Econ & Stat Sci -> 13. IISER Bhopal BS Economic Sciences |
| `science_default` (`phy`) | `Physics reference` | 1. IISER Pune BS-MS -> 2. IISER Kolkata BS-MS -> 3. IISER Mohali BS-MS -> 4. IISER Bhopal BS-MS -> 5. IISER TVM BS-MS -> 6. IISER Kolkata BS-MS (CDS) -> 7. IISER Bhopal B.Tech DSE -> 8. IISER Bhopal B.Tech EECS -> 9. IISER Bhopal B.Tech Chemical Engg -> 10. IISER Tirupati BS-MS -> 11. IISER Berhampur BS-MS -> 12. IISER Tirupati BS Econ & Stat Sci -> 13. IISER Bhopal BS Economic Sciences |
| `science_default` (`mat`, `env`, `none`, `''`) | `Science / Default` | 1. IISER Pune BS-MS -> 2. IISER Kolkata BS-MS -> 3. IISER Mohali BS-MS -> 4. IISER Bhopal BS-MS -> 5. IISER TVM BS-MS -> 6. IISER Tirupati BS-MS -> 7. IISER Berhampur BS-MS -> 8. IISER Kolkata BS-MS (CDS) -> 9. IISER Bhopal B.Tech DSE -> 10. IISER Bhopal B.Tech EECS -> 11. IISER Bhopal B.Tech Chemical Engg -> 12. IISER Bhopal BS Economic Sciences -> 13. IISER Tirupati BS Econ & Stat Sci *(Note: ID `12` precedes `13` here, unlike `bio`/`che`/`phy`!)* |
| `data_science` | `Data Science` | 1. IISER Bhopal B.Tech DSE -> 2. IISER Bhopal B.Tech EECS -> 3. IISER Bhopal B.Tech Chemical Engg -> 4. IISER Kolkata BS-MS (CDS) -> 5. IISER Pune BS-MS -> 6. IISER Kolkata BS-MS -> 7. IISER Mohali BS-MS -> 8. IISER Bhopal BS-MS -> 9. IISER TVM BS-MS -> 10. IISER Tirupati BS-MS -> 11. IISER Berhampur BS-MS -> 12. IISER Tirupati BS Econ & Stat Sci -> 13. IISER Bhopal BS Economic Sciences |
| `engineering` | `Engineering` | 1. IISER Bhopal B.Tech DSE -> 2. IISER Bhopal B.Tech EECS -> 3. IISER Bhopal B.Tech Chemical Engg -> 4. IISER TVM BS-MS -> 5. IISER Kolkata BS-MS (CDS) -> 6. IISER Pune BS-MS -> 7. IISER Kolkata BS-MS -> 8. IISER Mohali BS-MS -> 9. IISER Bhopal BS-MS -> 10. IISER Tirupati BS-MS -> 11. IISER Berhampur BS-MS -> 12. IISER Tirupati BS Econ & Stat Sci -> 13. IISER Bhopal BS Economic Sciences |
| `economics` | `Economics` | 1. IISER Tirupati BS Econ & Stat Sci -> 2. IISER Bhopal BS Economic Sciences -> 3. IISER Kolkata BS-MS (CDS) -> 4. IISER Bhopal B.Tech DSE -> 5. IISER Bhopal B.Tech EECS -> 6. IISER Bhopal B.Tech Chemical Engg -> 7. IISER Pune BS-MS -> 8. IISER Kolkata BS-MS -> 9. IISER Mohali BS-MS -> 10. IISER Bhopal BS-MS -> 11. IISER TVM BS-MS -> 12. IISER Tirupati BS-MS -> 13. IISER Berhampur BS-MS |

---

### C. Step-by-Step Rule Pipeline & Precedence (`evaluateCollegeDecider`, `scoring.ts:327-952`)

Every evaluation starts with deterministic rules only—**`tagMatrix` and 0–5 Admin Strength Cards are ignored for ordering** (`scoring.ts:370`). Later rules overwrite positions produced by earlier rules, so **Step 3.7 always wins over Step 3.6**, **Step 3.6 overwrites Step 3.5 rejections**, **Step 3.5 overrides Steps 3.1–3.4**, and **Step 3.4 overrides Step 3.3**.

1. **Step 1 — Choose Track (`chooseDeciderTrack`, `scoring.ts:327-364`):** Evaluated in strict first-match order:
   - `economics`: `B === 'eco'` OR (`B` empty/`'none'`/`'skip'` AND `D === 'finance_policy'`).
   - `data_science`: `B === 'cs'` OR (`B` empty/`'none'`/`'skip'` AND `D === 'tech_data'`).
   - `engineering`:
     - `B === 'eng'` OR (`B` empty/`'none'`/`'skip'` AND `D === 'engineering'`), **OR**
     - `B` in `['bio','che','phy','env']` AND `E` is `dse|eecs|chem` AND `Maths !== 'no'` AND `scienceVsBranchChoice === 'branch'`, **OR**
     - `B` NOT in `['bio','che','phy','env','eco','cs','eng']` (i.e., `mat`, `'none'`, `'skip'`, `''`) AND `E` is `dse|eecs|chem` AND `G >= 4` *(note: does NOT check `hasMaths` here!)*.
   - `science_default`: Fallback for everything else.

2. **Step 2 — Load Starting Order (`getStartingOrderForEval`, `427-446`):** Uses `SUBJECT_REFERENCE_LISTS[B]` if `track === 'science_default'` and `B` is `'bio' | 'che' | 'phy'`; otherwise `TRACK_STARTING_LISTS[track]`.

3. **Step 3.1 — Preferred B.Tech Branch Slot Swap (`469-493`):**
   - If `E` is `'dse'` (`10`), `'eecs'` (`9`), or `'chem'` (`11`), locates the 3 indices currently holding `{10, 9, 11}` and puts `chosenBranchId` in the first of those 3 slots, keeping non-B.Tech programmes untouched. *(Note: On screen in `displayRows.ts:100-106`, even if the remaining B.Tech items were split/reordered, grouped rows always sort `chosenBranchId` first.)*

4. **Step 3.2 — Coding Boost (`496-515`):**
   - **Condition:** `track === 'science_default'` AND (`C` includes `'cs'` OR `codingComfort === 'love'`).
   - **Action:** Removes `[3, 10, 9]` (Kolkata CDS, Bhopal DSE, Bhopal EECS) from their current positions and inserts `[3, 10, 9]` immediately after `6` (IISER TVM), or at index `4` if `6` were absent. **Exception/Quirk:** `11` (Chemical Engineering) is NOT included in `boostIds`, splitting `[10, 9]` away from `11` unless Step 3.5 rejects B.Tech or `Physics` already had them grouped! Notice also it re-orders `[3, 10, 9]` fixedly, overriding Step 3.1's slot swap if `E === 'eecs'`!

5. **Step 3.3 — Secondary Economics Boost (`518-586`):**
   - **Condition:** `B !== 'eco'` AND `track !== 'economics'`.
   - `econWant` = `C` includes `'eco'` OR normalized `J === 'want'` -> removes `[13, 12]` and inserts `[13, 12]` at index `4` (0-based, i.e., `#5–#6`) if `track === 'data_science'`, else index `7` (`#8–#9`).
   - Else `econOpenTriggered` = normalized `J === 'open'` AND (`track === 'data_science'` OR `B === 'mat'` OR `subjectInterestRatings.mat === 5`) -> removes `[13, 12]` and inserts at index `7` (`#8–#9`).

6. **Step 3.4 — Institute Reputation & 150+ Marks Lock (`588-616`):**
   - **Condition:** (`track === 'data_science'` OR `track === 'engineering'`) AND **`G !== 5`** AND (`reportedMarks >= 150` OR `H > G`). Note: On `before_exam`, `reportedMarks` reads `expectedMarksBeforeExam`; on `after_exam`, it reads `modeB.marks` (falling back to `expectedMarksBeforeExam`).
   - **Action:** Moves `[1, 2, 4, 5]` (Pune, Kolkata BS-MS, Mohali, Bhopal BS-MS) to indices `0..3` (`#1–#4`). **Precedence:** Runs *after* Step 3.3, so on `data_science` it pushes B.Tech (`10,9,11`), CDS (`3`), and any Economics boost down by 4 slots!

7. **Step 3.5 — Rejections to Bottom (`618-672`):**
   - Collects rejected IDs without moving them yet, then moves **all** rejected IDs to the end preserving their current relative order:
     - `BTECH_IDS` `[10, 9, 11]` if `degreeTrack === 'bs_ms'` OR `btechFallback === 'prefer_bsms_instead'` OR `btechBranch === 'not_interested'`.
     - Other 2 B.Tech IDs (`!== chosenBranchId`) if `chosenBranchId !== null` AND (`btechBranchStrict === 'only_this'` OR `btechFallback === 'only_desired_branch'`).
     - `3` (Kolkata CDS) if normalized `K === 'only_pure_bsms'`.
     - `[12, 13]` if normalized `J === 'not_interested'`.
   - **Precedence:** Because rejected items keep their relative order at the tail, CDS (`3`), B.Tech, and Economics can overtake one another at the bottom depending on Steps 3.1–3.4.

8. **Step 3.6 — Explicit Picks (`L`) (`674-783`):**
   - **Gate:** Executes **ONLY** if `explicitPickConditionAccepted === true` and `explicitPicks.length > 0`. Deduplicates up to `MAX_EXPLICIT_PICKS = 3`.
   - **Qualification per pick:** A pick moves **ONLY if** (`hasMaths || !prog.mathsRequired`) AND (`rating >= 4`). Unaccepted/declined picks, Maths-ineligible picks, and ratings `0–3` are completely ignored here (even if Pick `#1` is ineligible/weak, Pick `#2` is NOT promoted to `#1` status!).
   - **Target position for Pick `#1` (`firstPickTargetPos`):**
     - High-rep core (`1, 2, 4, 5`) + eligible + rating `4–5` -> `0` (`#1`).
     - Lower-rep + eligible + rating `4–5` -> `0` (`#1`) **only** if `explicitPickPlacementChoice === 'exact_first' && explicitPickSubWarningAck === true`; otherwise `1` (`#2, never #1`).
   - **Target position for Picks `#2` & `#3` (`movingLaterPicks`):**
     - Every eligible pick `#2`/`#3` rated `4–5` is placed in pick order immediately after `#1` if `#1` moved; OR, if `#1` did *not* move (`firstPickTargetPos === null`) or chose `#2`, placed immediately after the **first Maths-eligible item** in `remaining` (`anchorIdx`), guaranteeing neither lower-rep `#1` nor `#2/#3` can float to index `0` after Step 3.7 removes Maths-ineligible items!
   - **Precedence:** Runs *after* Step 3.5, so if a user somehow created an explicit pick after visiting Step 4–6 and later flipped Step 4/5/6 to reject it via Back without opening Step 12, Step 3.6 would pull it back up!

9. **Step 3.7 — Class 12 Maths Eligibility Partition (`785-790`):**
   - If `hasClass12Maths === 'no'`, partitions `order` into `[...nonMathsRequired, ...mathsRequired]`, preserving relative order within both halves. **Overrides everything above**, including Step 3.6!

10. **Display Grouping (`buildDisplayRows`, `displayRows.ts:79-186`):**
    - Groups the 3 Bhopal B.Tech branches `{9, 10, 11}` into a single row (`IISER Bhopal B.Tech (Preferred, ...)`) whenever all 3 are contiguous, share `eligibleMaths`, AND are not split (`btechBranchStrict !== 'only_this'`, `btechFallback !== 'only_desired_branch'`, and not 1–2 B.Tech explicit picks). Creates an 11-row display when grouped, or 12–13 rows when split/non-contiguous.

11. **Manual Arrow Reordering (`900-927`):**
    - If `customOrderIds` has 13 unique IDs and (`customOrderRulesVersion` is `null`, `undefined`, or `3`), replaces `suggestedItems` order with `customOrderIds` (re-display-grouped), prepending `"Manually reordered by you using arrows."` to any moved item's `reasons`. Note: Moving a grouped B.Tech row swaps all 3 IDs cleanly (`moveDisplayRow`).

12. **Domain Treatments Summary:**
    - **Subjects (`B`/`C`)**: `B` chooses Track + Reference List; `C='cs'` boosts `[3,10,9]`; `C='eco'` triggers `econWant`; other `C` values do not reorder primary list (generate Alternative View PDF section + Deep Yellow badges).
    - **Subject Badges (`subjectBadges.ts:65-108`)**: Separate from ranking! If `eligibleMaths`, shows Navy Blue (`#0F172A`, code `biol/chem/phys/math/earths/code/engg/econ`) when Admin `subjectStrengthNudge.scores[id][tag] >= 4` (if set) OR fallback `tagMatrix[id][tag] >= 3`; shows Deep Yellow (`#CA8A04`) for secondary tag. Note: `subjectStrengthNudge.enabled` boolean is ignored—non-null numeric scores always apply!
    - **Marks & Chances (`evaluateChanceForProgram`, `scoring.ts:170-302`)**: Marks `>=150` lock `[1,2,4,5]` on DS/Eng unless `G=5`. In After Exam only (for `General`, `OBC-NCL`, `SC`, `ST`, `EWS`; `PwD`/`KM` -> `Not estimated`):
      - **CRL Rank takes priority over Marks** if valid (`>0`): `<= closing.lower` -> `Likely`; `<= closing.upper * 1.12` -> `Borderline`; else `Less likely, but possible`.
      - **Marks fallback:** Uses `evaluateProgramStanding(marks, targetRange)`: `'within'` -> `Likely`; `'borderline'` -> `Borderline`; `'below'` within `5` marks (`diffFromLower <= 5`) -> `Borderline`; else `Less likely, but possible`.
    - **Near Home**: Strictly advisory red `FREEZE` text (`I >= 4` + IISER state). Never alters order.

---

### D. Algorithm Flowchart & Pseudocode

```mermaid
flowchart TD
    Start([Start evaluateCollegeDecider]) --> S1{Step 1: chooseDeciderTrack}
    S1 -->|B='eco' or B empty & D='finance_policy'| T_ECON[Track: economics]
    S1 -->|B='cs' or B empty & D='tech_data'| T_DS[Track: data_science]
    S1 -->|B='eng' / D='engineering' / science+conflict='branch' / non-core+branch+G>=4| T_ENG[Track: engineering]
    S1 -->|Else| T_SCI[Track: science_default]

    T_SCI --> S2{B in bio/che/phy?}
    S2 -->|Yes| L_SUB[Load Bio / Che / Phy Reference List]
    S2 -->|No| L_SCI[Load Science/Default List]
    T_ECON & T_DS & T_ENG --> L_TRK[Load Track Starting List]

    L_SUB & L_SCI & L_TRK --> S31{Step 3.1: E is dse/eecs/chem?}
    S31 -->|Yes| DO31[Rotate chosen B.Tech ID first inside B.Tech slots]
    S31 -->|No| S32
    DO31 --> S32

    S32{Step 3.2: science_default & C='cs' or coding='love'?}
    S32 -->|Yes| DO32["Splice [3, 10, 9] right after ID 6 (TVM)"]
    S32 -->|No| S33
    DO32 --> S33

    S33{Step 3.3: B!='eco' & track!='economics'?}
    S33 -->|C='eco' or J='want'| DO33W["Move [13, 12] to idx 4 (DS) or idx 7"]
    S33 -->|J='open' & DS/B='mat'/matRating=5| DO33O["Move [13, 12] to idx 7"]
    S33 -->|Else| S34
    DO33W & DO33O --> S34

    S34{Step 3.4: DS/Eng & G!=5 & Marks>=150 or H>G?}
    S34 -->|Yes| DO34["Move [1, 2, 4, 5] to indices 0..3"]
    S34 -->|No| S35
    DO34 --> S35

    S35["Step 3.5: Move rejected B.Tech / CDS(3) / Econ(12,13) to tail preserving order"] --> S36
    S36{Step 3.6: Pick Condition Accepted & >=1 Pick?}
    S36 -->|Yes| DO36["Filter Maths-eligible picks rated 4-5; place Pick#1 at #1 or #2; #2,#3 after #1 or 1st eligible"]
    S36 -->|No| S37
    DO36 --> S37

    S37{Step 3.7: Class 12 Maths = 'no'?}
    S37 -->|Yes| DO37[Partition: Eligible first, 6 Maths-required IDs at bottom]
    S37 -->|No| NORM
    DO37 --> NORM[buildDisplayRows + Custom Manual Order + Chance Labels]
```

```text
FUNCTION evaluateCollegeDecider(mode, modeA, modeB, customOrderIds, customOrderRulesVersion):
  1. track = chooseDeciderTrack(modeA)
  2. order = (track == 'science_default' AND modeA.B in {bio,che,phy})
             ? SUBJECT_REFERENCE_LISTS[modeA.B] : TRACK_STARTING_LISTS[track]
  3. IF chosenBranchId IN {9,10,11}:
       rotate B.Tech slots in `order` so chosenBranchId comes first
  4. IF track == 'science_default' AND ('cs' in modeA.C OR modeA.codingComfort == 'love'):
       remove [3,10,9]; insert [3,10,9] after indexOf(6) (or idx 4)
  5. IF modeA.B != 'eco' AND track != 'economics':
       IF 'eco' in modeA.C OR J == 'want':
         remove [13,12]; insert at (track == 'data_science' ? 4 : 7)
       ELSE IF J == 'open' AND (track == 'data_science' OR B == 'mat' OR matRating == 5):
         remove [13,12]; insert at 7
  6. IF track IN {'data_science','engineering'} AND G != 5 AND (marks >= 150 OR H > G):
       remove [1,2,4,5]; prepend [1,2,4,5] to index 0
  7. rejected = union(bsmsOnly -> [10,9,11], strictBranch -> other2Btech, K=='only_pure_bsms' -> [3], J=='not_interested' -> [12,13])
     order = [id for id in order if id not in rejected] + [id for id in order if id in rejected]
  8. IF modeA.explicitPickConditionAccepted == true AND len(explicitPicks) > 0:
       p1 = explicitPicks[0]; rest = explicitPicks[1..2]
       p1Pos = (eligible(p1) AND rating(p1)>=4) ? (isHighRep(p1) OR (choice=='exact_first' AND subAck) ? 0 : 1) : null
       movingLater = [id for id in rest if eligible(id) AND rating(id)>=4]
       IF p1Pos == 0:
         order = [p1] + movingLater + remaining(order)
       ELSE IF p1Pos == 1 OR len(movingLater) > 0:
         anchor = first index in remaining(order) where Maths-eligible (fallback 0)
         block = (p1Pos == 1 ? [p1] : []) + movingLater
         order = remaining[0..anchor] + block + remaining[anchor+1..]
  9. IF modeA.hasClass12Maths == 'no':
       order = [eligible IDs in order] + [mathsRequired IDs in order]
 10. displayRows = buildDisplayRows(order, modeA) // merges contiguous {9,10,11} unless split
 11. IF valid customOrderIds AND rulesVersion in {null, undefined, 3}:
       reorder by customOrderIds; prepend "Manually reordered by you using arrows." on moved IDs
 12. Return track, ordered, suggestedOrderIds, activeOrderIds, notices, nearHomeNote, flags
```

---

### E. 12 Worked Examples Executed Live via `evaluateCollegeDecider`

> **Instrumentation Note:** Because `evaluateCollegeDecider` in `src/features/collegeDecider/scoring.ts` computes the final `order` in local variables without returning per-step snapshots, intermediate step-by-step arrays could not be logged directly from the function without editing app code (disallowed under read-only constraints). Below, the **final `1–13` `activeOrderIds` / `suggestedOrderIds`, `DisplayRows` count, and First-Pick/Notice outputs** are exact outputs verified by invoking the real exported `evaluateCollegeDecider`, `buildDisplayRows`, and `getFirstPickDisplayState` functions via `npx tsx -e` (with zero file changes), paired with the traced rule execution up to that output.

#### Example 1 — Biology Pure BS-MS, No Maths (`EX1`)
- **Inputs:** Mode `before_exam`, `Maths='no'`, `B='bio'`, `C=[]`, `D='research_phd'`, `degreeTrack='bs_ms'`, `E='not_interested'`, `J='not_interested'`, `K='only_pure_bsms'`, `G=4, H=3, I=2`.
- **Execution Trace:** Track `science_default` (`Biology reference` `[1,4,2,6,5,8,7,3,10,9,11,13,12]`) -> Step 3.5 moves B.Tech, CDS (`3`), and Econ (`13,12`) to tail (relative order `[3,10,9,11,13,12]` already matches) -> Step 3.7 keeps eligible `1..7` ahead of Maths-required `3,10,9,11,13,12`.
- **Final 1–13 Order:** `[1, 4, 2, 6, 5, 8, 7, 3, 10, 9, 11, 13, 12]`
  - 1. IISER Pune BS-MS, 2. IISER Mohali BS-MS, 3. IISER Kolkata BS-MS, 4. IISER TVM BS-MS, 5. IISER Bhopal BS-MS, 6. IISER Berhampur BS-MS, 7. IISER Tirupati BS-MS, 8. Kolkata CDS *(Inelig)*, 9–11. Bhopal B.Tech DSE/EECS/ChemE *(grouped as Row 9 Inelig)*, 12. Tirupati BS Econ&Stat *(Row 10 Inelig)*, 13. Bhopal BS Econ *(Row 11 Inelig)*.
- **DisplayRows:** `11` rows (`positions 8–11` ineligible).

#### Example 2 — Physics + Love Coding (`EX2`)
- **Inputs:** Mode `before_exam`, `Maths='yes'`, `B='phy'`, `C=['che']`, `D='research_phd'`, `degreeTrack='all'`, `E='any'`, `J='open'`, `K='open_cds'`, `coding='love'`, `G=4, H=3`.
- **Execution Trace:** Track `science_default` (`Physics reference` `[1,2,4,5,6,3,10,9,11,7,8,13,12]`) -> Step 3.2 moves `[3,10,9]` after `6` (keeps `10,9,11` contiguous for grouping!) -> Step 3.3 `J='open'` does *not* fire because track is `science_default`, `B='phy'`, `matRating=null`.
- **Final 1–13 Order:** `[1, 2, 4, 5, 6, 3, 10, 9, 11, 7, 8, 13, 12]` (11 DisplayRows; Row 7 grouped `B.Tech (DSE, EECS, Chemical)`).

#### Example 3 — Chemistry + Want Econ + Strict EECS (`EX3`)
- **Inputs:** Mode `before_exam`, `Maths='yes'`, `B='che'`, `E='eecs'`, `F='only_this'`, `J='want'`, `K='open_cds'`, `coding='basic'`, `G=3, H=3`.
- **Execution Trace:** Track `science_default` (`Chemistry reference` `[2,1,4,5,6,8,7,3,10,9,11,13,12]`) -> Step 3.1 puts `9` first in B.Tech slots (`[2,1,4,5,6,8,7,3,9,10,11,13,12]`) -> Step 3.3 `econWant` inserts `[13,12]` at index `7` (`[2,1,4,5,6,8,7,13,12,3,9,10,11]`) -> Step 3.5 `only_this` pushes rejected `[10,11]` to end after `9` (`10` & `11` after `9`).
- **Final 1–13 Order:** `[2, 1, 4, 5, 6, 8, 7, 13, 12, 3, 9, 10, 11]` (`13` DisplayRows—B.Tech split by `only_this`).

#### Example 4 — Biology + EECS Conflict = `'branch'` + 165 Marks (`G=4`) (`EX4`)
- **Inputs:** Mode `before_exam`, `Maths='yes'`, `B='bio'`, `E='eecs'`, `F='other_fine'`, `conflict='branch'`, `expectedMarks='165'`, `G=4, H=3`.
- **Execution Trace:** Track `engineering` (`[10,9,11,6,3,1,2,4,5,7,8,13,12]`) -> Step 3.1 puts `9` first among B.Tech (`[9,10,11,6,3,...]`) -> Step 3.4 **`150+` marks lock** (active because `G=4 != 5`) prepends `[1,2,4,5]` to top!
- **Final 1–13 Order:** `[1, 2, 4, 5, 9, 10, 11, 6, 3, 7, 8, 13, 12]` (`marksLockApplied: true`, `11` DisplayRows, Row 5 = `B.Tech (EECS, DSE, Chemical)`).

#### Example 5 — Same as EX4, but `G=5` (`EX5`)
- **Inputs:** Identical to `EX4` except `G=5`.
- **Execution Trace:** Track `engineering` -> Step 3.1 puts `9` first among B.Tech -> Step 3.4 **blocked because `G === 5`**!
- **Final 1–13 Order:** `[9, 10, 11, 6, 3, 1, 2, 4, 5, 7, 8, 13, 12]` (`marksLockApplied: false`, `11` DisplayRows, Row 1 = `B.Tech (EECS, DSE, Chemical)`).

#### Example 6 — CS Primary + Reputation Lock (`H=5 > G=3`) + Open Econ (`EX6`)
- **Inputs:** Mode `before_exam`, `Maths='yes'`, `B='cs'`, `J='open'`, `K='open_cds'`, `G=3, H=5`.
- **Execution Trace:** Track `data_science` (`[10,9,11,3,1,2,4,5,6,7,8,13,12]`) -> Step 3.3 `econOpenTriggered` inserts `[13,12]` at index `7` (`[10,9,11,3,1,2,4,13,12,5,6,7,8]`) -> **Step 3.4 `repLock` (`H=5 > G=3`) runs AFTER Step 3.3**, moving `[1,2,4,5]` to `0..3` and pushing Econ to indices `8–9`!
- **Final 1–13 Order:** `[1, 2, 4, 5, 10, 9, 11, 3, 13, 12, 6, 7, 8]` (`repLockApplied: true`, `11` DisplayRows).

#### Example 7 — Biology + Open Econ + `subjectInterestRatings.mat = 5` (`EX7`)
- **Inputs:** Mode `before_exam`, `Maths='yes'`, `B='bio'`, `subjectInterestRatings: { bio: 5, mat: 5 }`, `J='open'`, `G=4, H=3`.
- **Execution Trace:** Track `science_default` (`Biology reference`) -> Step 3.3 triggers `econOpenTriggered` *purely* via `mathsRating === 5`, inserting `[13,12]` at index `7`.
- **Final 1–13 Order:** `[1, 4, 2, 6, 5, 8, 7, 13, 12, 3, 10, 9, 11]` (`11` DisplayRows; demonstrates optional rating `mat=5` changing rank order!).

#### Example 8 — Physics + 3 Picks (Lower-Rep `#1` `'place_at_2'`, `#2` rate `5`, `#3` rate `3`) (`EX8`)
- **Inputs:** Mode `before_exam`, `Maths='yes'`, `B='phy'`, `explicitPicks: [7, 6, 1]`, `explicitPickRatings: { 7: 5, 6: 5, 1: 3 }`, `explicitPickConditionAccepted: true`, `explicitPickPlacementChoice: 'place_at_2'`, `explicitPickSubWarningAck: true`.
- **Execution Trace:** `Physics reference` -> Step 3.6: Pick `#1` (`7`, Tirupati, lower-rep) has `place_at_2` -> `firstPickTargetPos = 1`; Pick `#2` (`6`, TVM, rate `5`) qualifies (`movingLaterPicks = [6]`); Pick `#3` (`1`, Pune, rate `3 < 4`) does NOT move -> remaining starts with `1` (Pune) -> inserts `[7, 6]` after `1`.
- **Final 1–13 Order:** `[1, 7, 6, 2, 4, 5, 3, 10, 9, 11, 8, 13, 12]` (`FirstPick`: `activeFirstPickId: 7`, `actualDisplayRank: 2`, `showDarkBlueLegend: true`, `freezeNote`: *"First-pick note: If you freeze this college, you give up upgrades to every college listed above it."*).

#### Example 9 — Biology + Lower-Rep `#1` `'exact_first'` + `#2` rate `5` (`EX9`)
- **Inputs:** Mode `before_exam`, `Maths='yes'`, `B='bio'`, `explicitPicks: [7, 8]`, `explicitPickRatings: { 7: 5, 8: 5 }`, `explicitPickConditionAccepted: true`, `explicitPickPlacementChoice: 'exact_first'`, `explicitPickSubWarningAck: true`.
- **Execution Trace:** `Biology reference` -> Step 3.6: `firstPickTargetPos = 0` places `[7, 8]` at positions `#1` and `#2`.
- **Final 1–13 Order:** `[7, 8, 1, 4, 2, 6, 5, 3, 10, 9, 11, 13, 12]` (`FirstPick`: `activeFirstPickId: 7`, `actualDisplayRank: 1`, `freezeNote`: *"First-pick note: Since this college is already at #1, there is nothing higher to upgrade to."*).

#### Example 10 — Bio + No Maths + Pick `#1` DSE (Ineligible, `5`) + Pick `#2` TVM (`5`) (`EX10`)
- **Inputs:** Mode `before_exam`, `Maths='no'`, `B='bio'`, `explicitPicks: [10, 6]`, `explicitPickRatings: { 10: 5, 6: 5 }`, `explicitPickConditionAccepted: true`.
- **Execution Trace:** Step 3.6: Pick `#1` (`10`) is **ineligible** -> `firstPickTargetPos = null`. Pick `#2` (`6`, TVM) IS eligible & rated `5` -> placed after first eligible remaining item (`1`, Pune) at index `1` (never `#1`!) -> Step 3.7 moves Maths-required `[3,10,9,11,13,12]` to bottom. Because 1 B.Tech branch (`10`) was explicitly picked (`pickedBtechCount = 1 < 3`), `buildDisplayRows` splits B.Tech!
- **Final 1–13 Order:** `[1, 6, 4, 2, 5, 8, 7, 3, 10, 9, 11, 13, 12]` (`13` DisplayRows; `FirstPick`: `activeFirstPickId: null`, `showDarkBlueLegend: false`, `freezeNote: null`).

#### Example 11 — After Exam Economics Primary + 155 General + Kerala Near-Home (`EX11`)
- **Inputs:** Mode `after_exam`, `Maths='yes'`, `B='eco'`, `homeState='Kerala'`, `nearHomeImportance=5`, `modeB: { category: 'General', marks: '155' }`.
- **Execution Trace:** Track `economics` (`[13,12,3,10,9,11,1,2,4,5,6,7,8]`) -> `I=5` + `Kerala` emits red TVM `nearHomeNote` without changing order -> marks `155` General adds `'Likely'` chance labels.
- **Final 1–13 Order:** `[13, 12, 3, 10, 9, 11, 1, 2, 4, 5, 6, 7, 8]` (`11` DisplayRows; `nearHomeNote`: *"Near-home note: If studying near home is truly your priority, choose FREEZE when you are allotted IISER Thiruvananthapuram..."*).

#### Example 12 — After Exam Chem + OBC-NCL CRL `2100` + Pick `#1` Bhopal (`4`) + Custom Reorder TVM to `#1` (`EX12`)
- **Inputs:** Mode `after_exam`, `Maths='yes'`, `B='che'`, `explicitPicks: [5]`, `explicitPickRatings: { 5: 4 }`, `explicitPickConditionAccepted: true`, `modeB: { category: 'OBC-NCL', marks: '120', crlRank: '2100' }`, `customOrderIds: [6,5,2,1,4,8,7,3,10,9,11,13,12]`, `customOrderRulesVersion: 3`.
- **Execution Trace:** Suggested order from Steps 1–3.6 puts High-Rep Pick `#1` Bhopal (`5`) at `#1` (`[5,2,1,4,6,8,7,3,10,9,11,13,12]`) -> Manual custom order swaps `6` (TVM) to `#1` and pushes `5` to `#2` -> `getFirstPickDisplayState` reads the **active manually reordered** `displayRows` so First-pick note updates dynamically from `#1` text to *"already listed above it"* text!
- **Final 1–13 Order:** `[6, 5, 2, 1, 4, 8, 7, 3, 10, 9, 11, 13, 12]` (`FirstPick`: `activeFirstPickId: 5`, `actualDisplayRank: 2`, `freezeNote`: *"First-pick note: If you freeze this college, you give up upgrades to every college listed above it."*).

---

## 5. EVERYTHING SHOWN IN OUTPUT (RESULTS SCREEN vs. A4 PREVIEW vs. DOWNLOADABLE PDF)

### A. Side-by-Side Comparison Across Surfaces & Modes

| Section / Element | In-App Results (`CollegeDeciderFlow.tsx:2828-3686`) | A4 Preview (`PdfA4Preview.tsx:253-813`) & Downloadable PDF (`reportGenerator.ts:840-1505`) |
|---|---|---|
| **Letterhead & Document Title** | Top nav bar + IATX Edge Subscriber header (`Code: NSI27-...` pill in Student Header card). | Branded letterhead (`Anand IISER` / `SUBSCRIBER REPORT`, avatar/PWA icon), `NSICGP Doc MAIN`, `NETAJI SUBHAS IISER COUNSELLING GUIDE PREMIUM 2027`, `Personal Preference Order and Guide`. PDF stamps faded diagonal `IATX Edge` watermarks (`opacity 0.045`, `reportGenerator.ts:207-234`). |
| **1. Student Details** | Name (large), `Subscriber` badge, Mode badge, `Code`, Expected/Exact Marks `/240`, Edit/Delete buttons. **Does not display Home State, Category, CRL/Cat rank pills.** | Big `#00B050` green `Name`, Home State, bold Marks Heading, Rank Line (**After Exam only**), Category, Career Goal, Key Preferences, Counselling Code (`NSI27-BE-001` / `NSI27-AE-0001` / hash). |
| **What We Noticed** | Rendered **ONLY in After Exam** (`2903-2942`), right above preference list (`notices` + optional `nirfindia.org` link). | Placed inside Section 7 (`YOUR QUIZ ANSWERS AND SUMMARY`) -> rendered **ONLY in After Exam** (`PdfA4Preview.tsx:641-653`, `reportGenerator.ts:1310-1320`). Omitted in Before Exam. |
| **2. Preference Order (1–11 or 1–13)** | Both modes: Interactive Up/Down rows. **Mode B only:** clickable accordions (`Why this rank`, `Chance note`, 4 `programCards` boxes). Mode A shows dark-red projected banner (`BEFORE_EXAM_NOTICE_*`). Shows Chance pills (Mode B), Navy/Yellow badges, Red ineligible states, `[Reset to predicted]` when manually ordered, First-pick `#1E3A8A` text/legend/freeze note, legacy lower-pick box, Red Near-Home FREEZE box. | Both modes: Numbered `1–11` (or `1–13`), `[Maths required | Chance: ...]` brackets (Chance only in Mode B), Navy/Yellow badges, grouped B.Tech italic portal note, `#1E3A8A` First-pick text + legend + Freeze note, manual reorder italic note, Amber displaced-pick box, Red Near-Home FREEZE note. **Before Exam inserts dark-red Official Notice Box above the list.** |
| **Alternative View (`2nd Priority`)** | **Not shown** on in-app Results screen. | Both modes (whenever `secondarySubjects[0]` is valid & distinct): Full second list + subject legend + Before-Exam notice box (if Mode A). *(Bug: passes `session.modeA` instead of `altModeA` to `getFirstPickDisplayState`; see Section 7.)* |
| **3. When to Freeze or Float** | Shown inside Next Steps **only in After Exam AND only when `content?.verified2027 === true`** (`Float/Freeze/Reject/Withdraw` tabs). | **After Exam ONLY** (`!isBeforeExam`): Full SAF fee explanation (`safGeneral`/`safReserved`), FREEZE vs FLOAT rules, bold red per-round FLOAT warning, NSICGP Recommendation, `counsellingNoticeLine`. **Omitted in Before Exam.** |
| **4. College-Specific Justifications** | Shown per-row inside expandable accordions (**After Exam only** -> `"Why this rank"` + admin card fields, including `Good for`). | **After Exam ONLY:** Full numbered paragraphs per row via `buildProgrammeJustificationParagraph` (`reportNarratives.ts:640-775`). Uses `whatItOffers`, first 5 `researchAreas`, `checkBeforeChoosing` (omits `goodFor`!). Includes campus distinction, subject strength prose, near-home/region/climate/vibe commentary. **Omitted in Before Exam.** |
| **5 & 6. Final Counselling Advice & Final Career Advice** | **Not shown** as prose paragraphs in-app. | **After Exam ONLY:** Dynamic personalized paragraphs (`reportNarratives.ts:777-1032`) covering track choice, marks/chance framing, Float/Freeze, `homeState`, skill roadmap & internships. **Omitted in Before Exam.** |
| **7. Your Quiz Answers and Summary** | **Not shown** on Results screen (student can click `Edit Answers`). | **After Exam:** Contains `What We Noticed`, `Your Top 3` (with reasons), `Your Quiz Answers`, `Your Questions / Notes` (`modeB.notes`), `Counselling Next Steps` (`roundTips`), `Document Checklist` (`[ ] ...`), `Key Counselling Milestones`. **Before Exam:** Shows **ONLY** a standalone `YOUR QUIZ ANSWERS` section (`PdfA4Preview.tsx:750-757`, `reportGenerator.ts:1409-1413`) with red text on Maths-ineligible Question L picks. |
| **8. Other Institutions Accepting IAT Scores** | **Not shown** on Results screen. | **After Exam ONLY:** 6 numbered legal/advisory clauses incorporating `settings.otherInstitutesNote`. **Omitted in Before Exam.** |
| **9. Terms & Conditions and Disclaimer** | Not shown on Results screen. | **Both Modes:** 10 numbered Terms clauses + `#8B0000` bold `IMPORTANT DISCLAIMER & LIMITATION OF RESPONSIBILITY` (4 paragraphs). |
| **10. Important Links** | NIRF link conditional; Telegram/admissions links indirect in verified checklists. | **Both Modes:** 5 clickable hyperlinks (`IATX Edge Platform`, `Official Telegram Group`, `Official IISER Admissions Portal`, `NIRF Official Rankings`, `Anand IISERwallah YouTube Search`). |
| **Footer & Filename** | Copy button copies plain numbered text (`Copy my order`). | Preview footer: `"Estimate, not a guarantee. Living in a state gives no admission advantage."` PDF stamps every page bottom: `"Page X of Y · Estimate, not a guarantee. Living in a state gives no admission advantage."` Filename: `nsicgp-2027-college-decider-<safeName>.pdf`. |

### B. Client PDF Generation Details (`reportGenerator.ts:84-204, 1516-1537`)
- Dynamically imports `jspdf` (`A4`, portrait, pt units), loads local bundled `Arimo` TTF fonts (`fonts/arimo/Arimo-{Regular,Bold,Italic,BoldItalic}.ttf` falling back to `helvetica` and `'Rs '` if fetch fails), and crops mentor avatar / `pwa-192x192.png` on canvas for header logo.
- Exports `buildDeciderPdf`, `createDeciderPdfBlobUrl` (present in code, unused by UI), and `downloadDeciderPdf` (`pdf.save(filename)`).

---

## 6. DATA STORAGE, SECURITY RULES & ADMIN PANEL

### A. Browser Local & In-Memory State (`storage.ts`)
- **`localStorage` Key (`28, 72-74`):** `iatx_college_decider_draft_v2_<uid>` (or `_guest` fallback, though `saveLocalDeciderDraft` is only called when `uid && isEligible`). Automatically saved on every `session` state update (`CollegeDeciderFlow.tsx:272-276`), **even when the student clicks `"Continue without saving"` at the Privacy Gate**. Runs `migrateLegacyModeA` on load and discards `customOrderIds` if `customOrderRulesVersion !== 3`.
- **In-Memory Cache (`66-70`):** `cachedAccessConfig` holds `siteConfig/collegeDeciderAccess` until `forceRefresh = true` (passed on flow mount and Admin panel reload) or `clearDeciderMemoryCaches()` is called.

### B. All Firestore Collections & Documents Touched

| Collection / Doc Path | Who Reads / Writes | Schema & Field Constraints (`firestore.rules:554-683, 1032-1192`) | Exact Read / Write / Delete Triggers |
|---|---|---|---|
| **`siteConfig/collegeDeciderAccess`** | Read: Any signed-in/public client via `get` (`list: false`).<br>Write: Admin only (`delete: false`). | `{ accessMode: 'subscribers_only' \| 'subscribers_and_selected' \| 'all_verified', allowedUserIds: string[] (max 150), updatedBy, updatedAt }`. | **Read:** `RankPredictorPage`, `StudentDashboardPage`, `CollegeDeciderFlow` mount, Admin panel load.<br>**Write:** Admin clicks `Save Access`. |
| **`collegeDeciderContent/main`** | Read: Eligible users (`hasCollegeDeciderAccess()`) + Admin (`onSnapshot` real-time listener).<br>Write/Delete: Admin only. | `{ version: int >=1, verified2027: bool, unverifiedBannerText: string <=400, tagMatrix: map, programCards: map, counselling: map (guides, checklist, deadlines, roundTips, saf*, minMarks*, URLs, notes, subjectStrengthNudge), updatedBy, updatedAt }`. | **Read:** `subscribePremiumDeciderContent` when `isEligible && uid`, and Admin panel.<br>**Write:** Admin `Save Settings` or `Save Content to DB` (`adminSeed.ts` auto-seeded if doc missing when saving settings). |
| **`collegeDeciderSubmissions/{uid}`** | Read: Owner + Admin.<br>Create/Update: Owner (if eligible/admin).<br>Delete: **Owner + Admin**. | `ownerId`, `studentName` (<=120), `mode` (`before_exam`\|`after_exam`), `homeState` (<=80), `hasClass12Maths`, `category` (<=32), `marks` (`null \| 0..240`), `expectedMarks` (`null \| 0..240`), `crlRank` (<=32), `mattersMore` (<=32), `economicsInterest`, `cdsPreference`, `btechFallback`, `finalOrderIds` (`list <=13`), `notes` (<=600), `modeASummary` (21-key map), `ratings` (8-key map), optional `counsellingCode`/`beforeExamCode`/`afterExamCode` (<=40), `updatedAt`. | **Read:** On flow mount & Admin load (capped `limit(100)`).<br>**Write:** `persistSubmissionIfAgreed` (when `saveToCloudAgreed === true`, or silently on Preview/Download if `hasCloudRecord === true`!).<br>**Delete:** Student clicks `Delete my answers` OR Admin clicks `Delete data`. |
| **`collegeDeciderUsage/{uid}`** | Read: Owner + Admin.<br>Create/Update: Owner (eligible/admin); Admin can only toggle `adminSeen`.<br>Delete: **Admin only**. | `{ userId, studentName <=120, email (matches auth token email, <=180), usedCollegeDecider: true, pdfDownloaded: bool, adminSeen: false (on student write), lastUsedAt }`. Preserves `existingPdfDownloaded \|\| pdfDownloaded`. | **Read:** Admin load (capped `limit(200)`), and `recordDeciderUsage` reads own doc.<br>**Write:** Called by `persistSubmissionIfAgreed` (`pdfDownloaded: false`) AND **`handleDownloadPdf` unconditionally** (`pdfDownloaded: true` even if `saveToCloudAgreed === false`!).<br>**Delete:** Admin `Delete data` (student cannot delete!). |
| **`collegeDeciderCounters/{mode}`** (`before_exam`, `after_exam`) | Read: Eligible users + Admin.<br>Create/Update: Eligible users + Admin (`lastIssued` must be `1` on create, `existing + 1` on update).<br>Delete: **`false` (never)**. | `{ mode: 'before_exam' \| 'after_exam', lastIssued: int >=1, updatedAt }`. | **Read:** `runTransaction` in `issueOrAdvanceCounsellingCode` & Admin (`adminLoadDeciderModeCounters`).<br>**Write:** Atomically incremented when issuing a student's first `BE` or `AE` code. |
| **`collegeDeciderCodes/{uid}`** | Read: Owner + Admin.<br>Create/Update: Owner (eligible/admin). Base code & number immutable once set; editCount `0` or `+1` only; `legacyCode` immutable once set.<br>Delete: **Admin only** (never called in app!). | `{ userId, beforeExamBaseCode? ('NSI27-BE-001'), beforeExamNumber?, beforeExamEditCount?, beforeExamLatestCode?, afterExamBaseCode? ('NSI27-AE-0001'), afterExamNumber?, afterExamEditCount?, afterExamLatestCode?, legacyCode?, updatedAt }`. | **Read:** On flow mount & Admin load (capped `limit(250)`).<br>**Write:** Transaction in `issueOrAdvanceCounsellingCode` on Quiz Finish, `Preview PDF`, or `Download PDF` (whenever no code exists for active mode OR `pendingEditRevisionRef` is `true`—regardless of Privacy Gate!). |

### C. Sequential Counselling Codes (`counsellingCode.ts:18-265`)
- **Format:** `NSI27-BE-001` (zero-padded 3+ digits for Before Exam) and `NSI27-AE-0001` (zero-padded 4+ digits for After Exam).
- **Edit Suffixes (`-ED-N`):** Triggered if `pendingEditRevisionRef.current[mode] === true` when finishing the quiz, clicking `Preview PDF`, or clicking `Download PDF`. The flag is set by: (a) clicking `Start` in `confirm_session` when a code already exists for that mode (`570-574`), (b) clicking `Edit Answers` on Results (`2870-2874`), or (c) clicking Up/Down reorder arrows (`708-712`). Each mode tracks its own `BaseCode`, `Number`, `EditCount`, and `LatestCode` independently inside `collegeDeciderCodes/{uid}`. Legacy hash codes (`NSI27-<FNV1a-base36>`) are preserved in `legacyCode` while new students start cleanly at `001` and `0001`.

### D. Admin Panel (`AdminCollegeDeciderSection.tsx:1-2194`)
1. **Top Quick Bar & Reload:** `[Reload Decider Data]`.
2. **Editable Settings Panel:** Edits 9 keys on `collegeDeciderContent/main` (`safGeneral`, `safReserved`, `minMarksGeneral`, `minMarksReserved`, `eligibilityUrl`, `admissionsUrl`, `telegramUrl`, `counsellingNoticeLine`, `otherInstitutesNote`) with validation (`https://` URLs, positive integers, `<=100%`, char limits `400`/`1200`) and `[Reset to Default]`.
3. **1. Access Control:** Switch `accessMode` (`subscribers_only`, `subscribers_and_selected`, `all_verified`) + search & toggle allowlisted users from up to 40 filtered `users` (max `150` saved UIDs) + `[Save Access]`.
4. **2. College Cards, Matrix & Counselling Guide:** Shows `verified2027` toggle (`Unverified (with caution banner)` vs `Verified for 2027`), button to load/seed defaults (`adminSeed.ts`), `unverifiedBannerText`, SAF/Float/Freeze/Reject/Withdraw/Tips/Checklist/Deadlines editors, single-college selector for editing 0–3 `tagMatrix` + `programCards` (`whatItOffers`, `researchAreas`, `goodFor`, `checkBeforeChoosing`, `campusTip`), and **Per-College Subject Strength Cards (0–5)** grid (with `All / BS-MS / B.Tech / BS Econ` filters and `Reset` buttons).
5. **3. Student Usage List:** Displays `Before-Exam Codes Issued` (`modeCounters.beforeExamIssued`) and `After-Exam Codes Issued` (`modeCounters.afterExamIssued`), search bar, unread `"new"` badges, `[Mark seen]`, and two-step `[Delete data]` -> `[Confirm delete]` (deletes `usage` + `submissions`, leaving `codes` intact).
6. **4. Student Counselling Submissions:** Searchable read-only cards showing name, `BE:` / `AE:` / `Code:` badges, mode, category, marks/expectedMarks/CRL, homeState, Maths status, Top 3 short names, Economics/CDS/BTech tags, and student `notes`.

---

## 7. LIMITS AND PROBLEMS (VERIFIED IN CURRENT CODE)

### A. Confirmed Bugs & Logic Defects
1. **Alternative View First-Pick Leak (`reportModel.ts:439-442`):** When building `alternativeView` (using `altModeA`, which intentionally strips `explicitPicks: []`), `buildDeciderReportModel` passes `modeA: session.modeA` instead of `altModeA` into `getFirstPickDisplayState(...)`. **Impact:** Even though Pick `#1` was NOT placed by explicit pick rules in the Alternative View order, its name still turns Dark Blue `#1E3A8A`, renders the `"Dark blue marks your first pick."` legend, and prints the `"First-pick note:"` based on its incidental position in the secondary subject list!
2. **Step 3.6 Moved Pick Explanation Bugs (`scoring.ts:776-780`):** Every programme moved by Step 3.6 (Explicit Picks `L`) gets `recordReason(movedId, "Placed at #${finalPos} by the ${subjLabel} reference list.")`. **Two bugs:** (a) It blames the *subject reference list* instead of telling the student it moved because of their *explicit pick & 4–5 rating in Question L*, and (b) `finalPos` is captured **before Step 3.7 (No-Maths) and before `buildDisplayRows` B.Tech grouping**, so the `#N` position in the justification text can be stale/wrong!
3. **Removing Last Pick Resets Acceptance to `undefined`, Triggering False Legacy Notice (`CollegeDeciderFlow.tsx:1815, 1970`):** Clicking a selected explicit pick to remove the last one sets `explicitPickConditionAccepted: undefined` instead of `null`/`false`. If the user immediately clicks another college chip, the UI renders `"You have saved college pick(s) from before this rule was added. Please confirm them again below to continue."` even though it is a brand-new pick.
4. **Re-accepting Warning Does Not Auto-Open Lower-Rep Pop-up (`CollegeDeciderFlow.tsx:1857-1868, 1980-1985`):** `setSubPopupOpen(true)` only triggers inside `setPickRating`. If a user already rated a lower-reputation Pick `#1` as `4` or `5` (or went Back to change picks/accept later), clicking `Accept Condition` keeps the pop-up closed; the student must notice and click `"Choose Placement"` in the amber banner.
5. **Engineering Track Triggered Without Maths (`scoring.ts:357-360`):** When `primarySubject` is `'mat'` or `'none'` (`Not sure`), choosing a B.Tech branch in `E` and `G >= 4` switches `chooseDeciderTrack` to `'engineering'` without checking `hasClass12Maths !== 'no'` (unlike the science conflict branch on line `354`). Step 3.7 still catches it at the end by pushing B.Tech to the bottom, but notices say *"Engineering list"* and TVM jumps above Pune/Kolkata BS-MS (`[10,9,11,6,3,1,2,4,5,...]`).
6. **Contradiction & No-Maths Enforcement Gaps (`CollegeDeciderFlow.tsx:1203-1231, 1920`):**
   - Step 7 (`Question K` — Kolkata CDS) has **no** No-Maths warning despite ID `3` requiring Class 12 Maths.
   - Step 12 contradictions only block UI progress inside Step 12; navigating Back to Steps 4–6 (`degreeTrack = 'bs_ms'`, `btechBranchStrict = 'only_this'`, `economicsInterest = 'not_interested'`) and jumping via other controls—or having Step 3.5 run *before* Step 3.6—means an accepted strong pick in Step 3.6 (`scoring.ts:685-783`) **overrides** Step 3.5 rejections!
7. **Alternative View Loses Before-Exam Contradiction/Explicit-Pick Rank vs Main Note (`reportModel.ts:437, 551-565`):** `altTopPickDisplacedNote` checks `explicitPicks[0]` on `altEval` (`explicitPicks: []`) when `!explicitPickConditionAccepted`, which works for legacy unaccepted picks, whereas `altFirstPickDisplay` falsely triggers for accepted picks (Bug #1).

### B. Copy vs. Code Discrepancies
1. **Subject Badge Shape, Color, and Abbreviation Text Mismatches (`subjectBadges.ts:18-27`, `CollegeDeciderFlow.tsx:3332`, `PdfA4Preview.tsx:98`, `AdminCollegeDeciderSection.tsx:1616, 1831-1837`):**
   - **Actual UI/PDF:** Rounded-rectangle pills (`rounded-md`, PDF rounded rects) in **Navy Blue `#0F172A`** (1st priority) and **Deep Yellow `#CA8A04`** (2nd priority) containing `biol, chem, phys, math, earths, code, engg, econ`.
   - **In-App Results Legend Footnote (`CollegeDeciderFlow.tsx:3332`):** Still says *"Both **circles** appear only..."* (A4 Preview/PDF updated to *"A **pill** marks..."*).
   - **Admin UI & Admin Guide (`AdminCollegeDeciderSection.tsx:1616, 1831-1837`):** Claims badges are *"green (1st priority) / blue (2nd priority) **circles**"* with legacy codes *"B, C, P, M, ES, CS, E, EC"*. `reportModel.ts:445` comment still says `green/blue` too.
2. **Degree Focus Copy (`Question 5`, `CollegeDeciderFlow.tsx:1505, 1511`):** Prompt asks *"5-year BS-MS only, or stay open to B.Tech / BS Econ?"* and button says *"5-yr BS-MS only (move B.Tech to end)"*, yet Step 3.5 (`scoring.ts:620-632`) moves **only the 3 B.Tech programmes**—not BS Economics (`12, 13`) or Kolkata CDS (`3`).
3. **Optional Ratings Copy (`Question 3`, `CollegeDeciderFlow.tsx:1409`):** Tells students *"Used in your explanations and advice **without overriding your suggested list**"*, yet rating **Mathematics = 5** silently triggers `econOpenTriggered` (`scoring.ts:463-466, 523`) when `J = 'open'`, moving Economics `[13, 12]` to positions `8–9`!
4. **Checklist / Fee Redundancy (`CollegeDeciderFlow.tsx:3583-3588`):** Renders `content.counselling.seatAcceptanceFeeNote` (which in `adminSeed.ts:236` already prints ₹35,000 / ₹17,500) directly above a second hardcoded line printing `resolvedSettings.safGeneral` and `resolvedSettings.safReserved`. If Admin edits `safGeneral`, the stale number in `seatAcceptanceFeeNote` stays visible right above it unless separately edited.
5. **Offer Helper Rank vs. Display Row Index (`CollegeDeciderFlow.tsx:411-436, 3503`):** Offer Helper lists raw `1–13` indices (`evaluation.ordered`), even when B.Tech branches are grouped `1–11` on the main screen, so `#N` in Offer Helper can differ from the numbered row in Predicted Preference Order when B.Tech sits above an institute.

### C. Privacy, Consent & Tracking Edge Cases
1. **No Privacy Gate Before Mode A (`CollegeDeciderFlow.tsx:583-588`):** After-Exam shows `privacy_gate`, whereas Before-Exam enters `mode_a_quiz` straight from `confirm_session` (`saveToCloudAgreed` remains `null` unless set previously).
2. **`"Continue without saving"` Still Writes Codes & Usage to Firestore (`CollegeDeciderFlow.tsx:515-563, 773-851`):** Clicking `"Continue without saving"` sets `saveToCloudAgreed = false`, which blocks `collegeDeciderSubmissions/{uid}` writes in `persistSubmissionIfAgreed` **EXCEPT**:
   - Sequential codes (`collegeDeciderCodes/{uid}` + `collegeDeciderCounters/{mode}`) are **always** written on Quiz Finish, `Preview PDF`, and `Download PDF`.
   - Clicking `Download PDF` **always** writes `collegeDeciderUsage/{uid}` (`studentName`, `email`, `pdfDownloaded: true`, `lastUsedAt`), regardless of `saveToCloudAgreed`.
   - **Silent Cloud Resync (`788-796, 822-830`):** If `hasCloudRecord === true` (e.g., student agreed earlier, later clicked `"Continue without saving"` on a fresh run, and clicks `Preview PDF` or `Download PDF`), `CollegeDeciderFlow` **flips `saveToCloudAgreed` back to `true` and overwrites `collegeDeciderSubmissions/{uid}`**!
3. **`Print / Save PDF` Side Effect Difference (`PdfA4Preview.tsx:222-228`):** Clicking `Print / Save PDF` prints via browser `window.print()` without setting `pdfDownloaded: true` or forcing code issuance (code was already issued on entering `Preview PDF`).
4. **Incomplete Deletion (`storage.ts:670-681`, `CollegeDeciderFlow.tsx:737-750`):**
   - Student `"Delete my answers"` deletes **only** `collegeDeciderSubmissions/{uid}`, leaving `collegeDeciderUsage/{uid}` and `collegeDeciderCodes/{uid}` intact.
   - Admin `"Delete data"` deletes `collegeDeciderUsage/{uid}` + `collegeDeciderSubmissions/{uid}`, leaving `collegeDeciderCodes/{uid}` and `collegeDeciderCounters/{mode}` intact (`delete: false` on counters).

### D. Sequential Code Over-Incrementing (`-ED-N`)
Clicking `Start` in `confirm_session` (`570-574`), `Edit Answers` (`2870-2874`), or Up/Down arrows (`708-712`) sets `pendingEditRevisionRef.current[mode] = true`. Even if a user makes **zero** answer changes (e.g., clicks `Start` -> finishes quiz) or clicks `Preview PDF` after one arrow tap, `ensureModeCounsellingCode` permanently increments `-ED-1`, `-ED-2`, etc. Conversely, clicking `"Jump to your predicted order"` on `mode_picker` skips `pendingEditRevisionRef`.

### E. Dead / Unused / Legacy Code
- `tagMatrix` ranking math: Removed; matrix is used only for subject badges and justification wording (`scoring.ts:370`).
- `subjectStrengthNudge.enabled` flag (`types.ts:103`, `adminSeed.ts`): Never checked by `isProgramStrongInSubject` or `getSubjectFitSentence`; any saved non-null `scores[id][tag]` applies immediately.
- `mattersMore` (`types.ts:173`): No quiz input renders it; legacy migration maps it if present, and cloud writes default empty to `'Equal'`.
- `degreeTrack` values `'btech' | 'bs_econ' | 'none' | 'skip'` & `btechFallback` (`types.ts:11,61`): No quiz UI sets them anymore (kept for migration/backward compatibility).
- `cappedPickIds` / `cappedPickNotices` (`scoring.ts:684, 819-834`): Hardcoded `[]` (`LOWER_PICK_NOTE` only still triggers via `displayRows` rank check on Results/PDF if `explicitPickConditionAccepted !== true` and a legacy pick exists).
- `createDeciderPdfBlobUrl` (`reportGenerator.ts:1516-1525`): Exported but unused (A4 preview renders HTML instead of PDF iframe).
- `unverifiedBannerText` (`types.ts:132`): UI & PDF now read `counselling.counsellingNoticeLine` instead, though `firestore.rules:565` still requires `unverifiedBannerText` on admin writes.
- `AdminCollegeDeciderSection.tsx:180,2186`: Searches in Admin placeholder mention old format `NSI-XXXXXX` (actual legacy format is `NSI27-XXXXX`).

### F. Hard Caps & Annual Maintenance Points
- **Query/UI Caps:** `submissions` capped at `100` (`storage.ts:537`), `usage` at `200` (`storage.ts:633`), `codes` at `250` (`counsellingCode.ts:270`), `allowedUserIds` at `150` (`storage.ts:235, 259`), Admin user filter list at `40` rendered rows (`AdminCollegeDeciderSection.tsx` filter slice), `notices` sliced at `.slice(0, 8)` (`scoring.ts:943`).
- **2027 -> 2028 Update Touchpoints:** Hardcoded `"2027"` / `NSI27` strings exist across `counsellingCode.ts` (`NSI27-BE-` / `NSI27-AE-`), `firestore.rules` (regexes on lines `657-678`!), `programs.ts` (`verified2027` in `types.ts` + `firestore.rules:565,571`!), `reportModel.ts` (`filename`, clauses, headings), `PdfA4Preview.tsx`, `reportGenerator.ts`, `settings.ts`, `scoring.ts` (eligibility notice), `adminSeed.ts`, and `storage.ts`. Updating the year requires updating **both** TypeScript files **and** `firestore.rules` (otherwise sequential code writes would fail `matches('^NSI27-...')`!).

---

## 8. DESIGNER SUMMARY

### A. 1-Page Visual User Journey Map

```text
[Entry] Hash /rank-predictor /my-account /Utility Buttons
   │
   ▼  Gate: Auth + Email Verified + Not Suspended + AccessConfig (subs / selected / all_verified)
[Checking...] ──fail──▶ [Locked Screen: Sign In / My Account / View Plans]
   │ pass
   ▼
[Stage 1: Mode Picker] ──(existing draft)──▶ [Jump to Results]
   ├── Before Exam ──▶ [Confirm Start] ──────────────────────────────────▶ [18-Step Quiz (Mode A)]
   └── After Exam  ──▶ [Confirm Start] ──▶ [Privacy Gate: Agree / Skip] ─▶ [18-Step Quiz (Mode B)]
                                                                                │
   ┌────────────────────────────────────────────────────────────────────────────┘
   ▼
[Stage 5: Results Screen] ──(Edit Answers / Up-Down Arrows flag -ED-N)
   ├── Both Modes: Summary + Sequential Code + 1-11/13 Reorderable List + Copy + Preview/Download PDF + Helpful Vote
   ├── Before Exam extras: Dark-red "PROJECTED OUTCOME ONLY" banner; hides cards/guides/What-We-Noticed
   └── After Exam extras: "What We Noticed" + Expandable College Cards + Chance Pills + Offer Helper + Checklist + Float/Freeze Guide (if verified2027)
         │
         ▼ [Preview PDF]
[Stage 6: A4 Preview Overlay] ──(Print / Save PDF | Download PDF -> logs pdfDownloaded=true)
```

### B. Question -> System Effect Reference Table

| Step | Letter & Topic | Required? | Order / Ranking Effect | Output (Screen / A4 / PDF) Effect |
|---|---|---|---|---|
| Q1 | **A.** Class 12 Maths | Yes | Moves 6 Maths programmes to bottom (Step 3.7); blocks `engineering` conflict & ineligible picks | Red `"Not eligible"` rows, strips badges/chances, hides Question L dark-blue note if `#1` ineligible |
| Q2 | **B.** 1st Subject Priority | Yes | **Highest:** Picks Track + Starting Reference List (`bio/che/phy/cs/eng/eco`) | Navy badge, PDF title, Primary label, Alt View preservation, Prose, Rating contradiction check |
| Q3 | **C.** 2nd Subject + 5 Ratings | C: Yes<br>Ratings: No | `cs` triggers Step 3.2; `eco` triggers Step 3.3 `want`; **`mat=5` triggers `econOpen`** | Deep Yellow badge, entire **Alt View** section in Preview/PDF, contradiction note, Quiz Answers |
| Q4 | **D.** Main Career Goal | Yes | Fallback Track choice **only if B is empty/`Not sure`** | Student Details, Quiz Answers, Career Advice skills/internships prose |
| Q5 | Degree Focus (`BS-MS` vs `All`) | Yes | Moves **only** the 3 B.Tech IDs (`10,9,11`) to bottom (Step 3.5); sets `E='not_interested'` | Blocks B.Tech picks in L; printed in Quiz Answers if `bs_ms` |
| Q6 | **E (+F).** Bhopal B.Tech & Strictness | Yes | `dse/eecs/chem` shifts track (via conflict or `G>=4`), rotates Step 3.1; `F='only_this'` rejects other 2 & splits B.Tech row | Splits grouped row `11 -> 13`; blocks mismatched B.Tech picks in L; Key Preferences & Quiz Answers |
| Q7 | **J.** Economics Interest | Yes | `want` (`#5–6`/`#8–9`) & `open` (`#8–9` if DS/Mat/`mat=5`) in Step 3.3; `not_interested` moves `[12,13]` to bottom | Blocks Econ picks in L; Key Preferences & Quiz Answers |
| Q8 | **K.** Kolkata CDS Preference | Yes | `only_pure_bsms` moves `3` to bottom (Step 3.5) | Missing No-Maths warning; Key Preferences & Quiz Answers |
| Q9 | **G.** 1st Priority Strength (`1–5`) | Yes | `>=4` triggers `engineering` fallback track; **`=5` blocks Step 3.4 locks** | Shown in Quiz Answers |
| Q10 | **H.** Institute Reputation (`1–5`) | Yes | If `H > G` & `G != 5` on DS/Eng, locks `[1,2,4,5]` at `#1–4` (Step 3.4) | Shown in Quiz Answers |
| Q11 | Home State / UT | Yes | **None** | Paired with `I >= 4` for Red Near-Home `FREEZE` note + Mode B prose + Legacy hash |
| Q12 | **I.** Near Home Matter (`1–5`) | Yes | **None** | `>=4` + IISER state triggers Red Near-Home `FREEZE` note & justifications |
| Q13 | **L.** Explicit Picks (`0–3`) | Yes (`None` or gated) | Step 3.6 moves Maths-eligible `4–5` rated picks (after Warning Accept + Criteria + optional Lower-Rep `#1` modal) | Dark Blue `#1E3A8A` text on `#1` pick + Legend + Dynamic `First-pick note:` |
| Q14 | Name, Marks, Rank, Category | Name (`*`); Mode B adds Marks+Cat (`*`) | **Marks `>=150`** triggers Step 3.4 `[1,2,4,5]` lock on DS/Eng unless `G=5` | Live CRL preview (UI only); PDF Name, Marks, Mode B Chance Labels & Rank line |
| Q15 | Coding Comfort | Yes | `'love'` triggers Step 3.2 Coding Boost (`[3,10,9]` after `6`) on `science_default` | Quiz Answers & Career Advice skills/internships |
| Q16 | Campus Vibe | Yes | **None** | Quiz Answers & Mode B Justifications |
| Q17 | Region (`*`) & Climate (Opt) | Region: Yes | **None** | Quiz Answers & Mode B Justifications |
| Q18 | NIRF (`*`), Maturity (`*`), Notes (Mode B Opt) | NIRF/Maturity: Yes | **None** | `nirf>=4` adds `nirfindia.org` reminder; Mode B prints `Your Questions / Notes` |

### C. Top Open Product Design Decisions & Tensions
1. **Fix `altFirstPickDisplay` Bug (`reportModel.ts:440`) vs. Intentional Pick Highlighting in Alt View:** Currently `Alternative View` strips explicit picks from its ranking but leaks the Dark Blue `#1` pick highlight and `First-pick note:` from `session.modeA`. Decide whether Alternative View should hide all explicit-pick highlights (`altModeA`) or keep the explicit pick even during Alternative View.
2. **Privacy Gate Consistency Across Before Exam & Downloads:** Should Mode A also show the Privacy Gate, and should clicking `"Continue without saving"` also skip issuing `collegeDeciderCodes` / writing `collegeDeciderUsage` / silently re-syncing prior `hasCloudRecord` submissions?
3. **Align Badges & Degree Copy:** Update Results footnote (`"circles"`), Admin UI/Guides (`"green/blue circles"`, `"B, C, P..."`), and Question 5 (`"5-yr BS-MS only"`) so UI copy matches the actual Navy/Yellow rounded pills (`biol/chem/...`) and B.Tech-only Step 3.5 rule—or expand Question 5 to also reject BS Econ/CDS if truly intended.
4. **Preventing Accidental `-ED-N` Increments:** Decide if tapping an Up/Down arrow or clicking `Start` without saving changes should burn an `-ED-N` revision suffix, or whether `-ED-N` should only increment when quiz/order data actually changes and is confirmed/saved.
5. **Hidden Ranking Effect of Optional `mat = 5` Rating & Missing Step 7 Warning:** Decide whether to remove `mathsRating === 5` from Step 3.3 so Question C's `"without overriding your suggested list"` claim holds true, and add the No-Maths warning to Step 7 (Question K: Kolkata CDS) + Maths eligibility check to `chooseDeciderTrack`'s `G >= 4` branch.
6. **Fixing Step 3.6 Reason Text & Pre-Group Rank Index:** Update `scoring.ts:779` so explicitly moved picks explain *Question L + rating `4–5`* (using final display rank after Step 3.7 and `buildDisplayRows`) rather than blaming *"the Biology/science reference list"* with a pre-grouping index.

### D. Items Marked `Unknown` (Unconfirmed Without Live Environment Inspection)
1. **Live Production `siteConfig/collegeDeciderAccess` State:** **`Unknown`** — Static code defaults to `'subscribers'` (`settings.ts:26-34`), and the fallback/live setting saved in production Firestore (`subscribers` vs. `selected_users` vs. `all_verified`, plus `allowedUserIds` / `allowedEmails`) cannot be confirmed without reading the live Firestore database.
2. **Live Production `collegeDeciderSettings/main` & `collegeDeciderContent/main` Values:** **`Unknown`** — Live admin overrides (such as `verified2027`, `cutoffYear`, `safGeneral`, `safReserved`, or customized counselling/program narratives) cannot be confirmed from static defaults (`DEFAULT_DECIDER_SETTINGS`, `adminSeed.ts`) alone.
3. **Live `collegeDeciderCounters/before_exam` & `after_exam` Sequence Numbers:** **`Unknown`** — Starting sequence counters are hardcoded (`001` / `0001`), while the current live `nextSeq` values depend on existing production Firestore documents.
4. **Local vs. Deployed `firestore.rules` Parity:** **`Unknown`** — Local `/firestore.rules` was read directly, but whether those exact rules are currently deployed to the live Firebase project cannot be verified in read-only source inspection.
5. **Analytics Transport Destination (`src/services/analytics.ts`):** **`Unknown`** — `CollegeDeciderFlow.tsx` invokes `trackEvent(...)` on access, start, step view, finish, feedback, and PDF download, but the destination/implementation inside `src/services/analytics.ts` was not inspected.
6. **Mobile / iOS WebView `jsPDF.save(...)` Download Behavior:** **`Unknown`** — Runtime browser handling of client-side blob downloads (`doc.save(filename)` in `reportGenerator.ts`) across iOS Safari or embedded WebViews cannot be verified statically.
