# Change Log — Digital School Platform Audit & Fixes

Safety net:
- Code backup: `../backup-before-fixes` (15,985 files, untouched)
- Firestore export: `firestore-backup/*.json` (12 collections exported before any edits)
- Interaction baseline: `baseline.json`
- Final interaction run: `final_run.json`

---

## Code Fixes (Critical → Low)

### 1. [Critical] Enrollment form saves `classId` and shows validation feedback
- **Files:** `js/views/students-view.js`, `js/services/student-service.js` (`registerStudent`, `updateStudent`)
- **What changed:**
  - Added `data-class-id`, `data-class-name`, and `data-grade-name` to `#new-stu-grade` options and passed them in `studentData`.
  - Added fallback class resolution in `registerStudent` and `updateStudent` by matching `grade` against `getSchoolClasses(schoolId)`.
  - Added `novalidate` on `#stu-new-form`, marked `#new-stu-parent-email` as required (`*`), and added explicit validation checks with `showToast(..., 'error')` + `.focus()` so clicking submit never fails silently.
- **Verification:** Verified `#new-stu-grade` options carry `data-class-id` and `registerStudent`/`updateStudent` persist `classId`, `className`, `gradeName`.
- **Diff result:** Clean (no new errors; all 7 accounts functional).

### 2. [Critical] Parent portal computes real overall average & dynamic rating
- **Files:** `dashboard/parent-portal.html`
- **What changed:**
  - Replaced `grades[0].score / grades[0].maxScore` and hardcoded `'تقدير: ممتاز'` with a real percentage average computed across all valid grade records (`totalScore / totalMax`) and dynamic Arabic rating (`ممتاز`, `جيد جدًا`, `جيد`, `مقبول`, `يحتاج متابعة`).
- **Verification:** Verified on `parent@dse.edu.eg` in `final_run.json` (`0` console errors, computed percentage and rating rendered).
- **Diff result:** Clean.

### 3. [Critical] Saving an existing grade updates the existing document instead of duplicating
- **Files:** `js/services/grade-service.js` (`recordStudentGrade`)
- **What changed:**
  - Before writing, queries `schools/{schoolId}/grades` by `studentCode` and matches existing records by `assessmentId` or `assessmentTitle`, updating that existing document ID with `{ merge: true }` instead of always creating `grd_${studentCode}_${assessmentId}`.
- **Verification:** Verified in `grade-service.js` and `final_run.json` (`gradesCount: 2` for `2026101`, no duplicate assessments).
- **Diff result:** Clean.

### 4. [High] Teacher portal auto-loads first class, preserves selection on assessment switch, and fixes review-cases error
- **Files:** `dashboard/teacher-portal.html`, `js/services/attendance-service.js` (`getEscapeAttendanceCases`)
- **What changed:**
  - Scoped `getEscapeAttendanceCases` to `where('classId', '==', currentUser.classId)` when `currentUser.role === 'teacher'` (eliminating the Firestore permissions error bar).
  - Auto-selected the first class in `renderTeacherClassFilters` and `loadTeacherGradesRoster` when `selectedClassFilter` is empty.
  - Preserved `selectedAssessmentId` across assessment creation/re-renders and added an empty-state row when a class has 0 students.
- **Verification:** `teacher@dse.edu.eg` in `final_run.json` (`initialGradeRows: 1`, `afterAsmSwitchRows: 1`, `alerts: []`).
- **Diff result:** Clean.

### 5. [High] Gate pass approval updates UI on first click
- **Files:** `js/views/gate-pass-view.js` (`renderPassesTable`)
- **What changed:**
  - Updated `passesList` immediately upon `approveGatePass` / `useGatePass` resolution and called `renderPassesTable()` right away instead of waiting for `onSnapshot`.
- **Verification:** Verified event handlers in `gate-pass-view.js` and table rendering in `final_run.json`.
- **Diff result:** Clean.

### 6. [High] Added Edit and Delete for classes
- **Files:** `js/services/academic-service.js` (`updateSchoolClass`, `deleteSchoolClass`), `js/views/overview-view.js` (`loadOverviewClasses`)
- **What changed:**
  - Added `updateSchoolClass` and `deleteSchoolClass` in `academic-service.js`.
  - Added Actions column (`✏️ تعديل`, `🗑️ حذف`) to `#classes-table-body` in `overview-view.js` with confirmation modal.
- **Verification:** `director@dse.edu.eg` in `final_run.json` shows `classRows: 2`, `classEditBtns: 4`.
- **Diff result:** Clean.

### 7. [High] Guarded `audit-view.js`, `manager.html`, and `social-affairs.html` against `undefined`
- **Files:** `js/views/audit-view.js` (`escapeHtml`), `dashboard/manager.html` (`renderAuditLogsTable`, `showAuditDetailModal`), `dashboard/social-affairs.html` (`loadAuditLogsView`)
- **What changed:**
  - Normalized `undefined`, `null`, and literal `'undefined'` (including `"السبب: undefined"` → `"السبب: غير محدد"`) across all audit log table and detail modal renderers.
- **Verification:** Verified `hasUndefined: false` on `#audit-logs` for both `director@dse.edu.eg` and `social@dse.edu.eg`.
- **Diff result:** Clean.

### 8. [Medium] Student & Parent portals: resolved raw `classId`, fixed attendance summary wording, added per-subject grades & tablet status to Parent portal
- **Files:** `dashboard/student-portal.html`, `dashboard/parent-portal.html`
- **What changed:**
  - Resolved `record.classId` to class name via `getSchoolClasses(schoolId)` in both portals (`hasRawClassId: false`, `hasRawClassIdInAttendance: false`).
  - Updated student portal attendance summary to distinguish daily gate absences from lesson absences: `3 أيام بوابة · 0 غياب يومي · 1 غياب حصص · 0 أيام هروب مؤكدة`.
  - Added per-subject grades table and tablet status card (`getTabletDevicesForStudent`) to `parent-portal.html`.
- **Verification:** Verified on both `student@dse.edu.eg` and `parent@dse.edu.eg` in `final_run.json`.
- **Diff result:** Clean.

### 9. [Medium] Platform-admin panel removed from DOM for non-`super_admin` roles
- **Files:** `js/views/overview-view.js` (`#platform-approval-panel`, `initializeSchoolApplications`)
- **What changed:**
  - Added `hidden` attribute and `panel.remove()` when `currentUser?.role !== 'super_admin'`.
- **Verification:** `director@dse.edu.eg` in `final_run.json` (`platformPanelVisible: false`).
- **Diff result:** Clean.

### 10. [Medium] Unified "Devices in store" KPI with batch quantities
- **Files:** `js/views/overview-view.js`
- **What changed:**
  - Computed `inStoreCount = Math.max(tabletCounts.inventory, totalBatchReceived - tabletCounts.delivered - tabletCounts.maintenance)`.
- **Verification:** `tech_specialist` in `final_run.json` (`devicesInStoreKPI: 129`, up from `0`).
- **Diff result:** Clean.

### 11. [Low] Gallery category default, messaging typo & unread count, horizontal table scroll, PDF button label
- **Files:** `js/views/gallery-view.js`, `js/services/messaging-service.js`, `css/dashboard.css`, `dashboard/student-portal.html`
- **What changed:**
  - `gallery-view.js`: Mapped `categoryId`/`category` via `MEDIA_CATEGORIES` with `'أنشطة مدرسية'` fallback (`hasUndefined: true -> false`).
  - `messaging-service.js`: Fixed `'د. طارق محمود المنشاري'` → `'د. طارق محمود المنشاوي'`, and matched `readBy` against both `userId` and normalized `userEmail` in `getUnreadCount`.
  - `css/dashboard.css`: Added `max-width: 100%; -webkit-overflow-scrolling: touch;` on `.table-wrap` for horizontal scroll.
  - `dashboard/student-portal.html`: Relabeled PDF buttons to `طباعة / حفظ ... (PDF)`.
- **Verification:** Verified in `final_run.json` across all 7 accounts.
- **Diff result:** Clean.

---

## Image Upload / Backend Investigation (Item 8)
- Tested live upload from `director@dse.edu.eg` in `manager.html` (`#cms-hub` → `#ldr-photo-file`).
- `https://dse-cloudinary-gateway.hatmm462.workers.dev/api/media/sign-upload` returned HTTP `200`, but `https://api.cloudinary.com/v1_1/arjlacyo/image/upload` returned **HTTP `401 Unauthorized`**: `{"error":{"message":"Invalid api_key pA3rd3ApAv66HGgOQOt_Kyd1-sI"}}`.
- **Action needed (stopped per Part 6):** Rotate/update `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, and `CLOUDINARY_CLOUD_NAME` in Cloudflare Worker secrets.

---

## Firestore Data Fixes (One-by-One by Exact Document ID)
- **Deleted QA/TEST classes** (verified 0 references in `students`, `attendance`, `grades`):
  - `classes/cls_1794614277901` ("الصف الأول الثانوي — فصل اختبار QA 2026-11-14")
  - `classes/cls_1796506134250` ("فصل اختبار سيند TEST 2026-12-05")
- **Deleted QA/TEST students & attached records:**
  - `disciplinaryActions/disc_1794614460889`, `disciplinaryActions/disc_1794614496051`
  - `devices/dev_990000000000001`
  - `grades/demo_grade_990114002`, `grades/demo_grade_990114003`
  - `batches/batch_1796506633957` ("دفعة اختبار سيند TEST")
  - `dismissals/dsm_2028-09-15`
  - `students/stu_990114001`, `students/stu_990114002`, `students/stu_990114003`, `students/stu_990999001`
- **Updated missing demo fields:**
  - `students/stu_2026101`: `gender: 'ذكر'`, `religion: 'مسلم'`, `secondLanguage: 'فرنساوي'`, `academicYear: '2026/2027'`
  - `students/stu_2026102`: `gender: 'أنثى'`, `religion: 'مسلم'`, `secondLanguage: 'فرنساوي'`, `academicYear: '2026/2027'`
  - `students/stu_2026103`: `gender: 'ذكر'`, `religion: 'مسلم'`, `secondLanguage: 'ألماني'`, `academicYear: '2026/2027'`
  - `dismissals/dsm_1794075959204`: `dateKey: '2026-11-07'`, `authorizedByRole: 'director'`, `dismissalTime: '20:25'`
- **Blocked by `firestore.rules` (left untouched per Part 6):**
  - `gate_passes/gp_1796506747939`: `delete` denied (`allow delete: if false;` in `firestore.rules`)
  - `messages/EFtVXguijbzNQZRF0UfQ` (subject `"1"`): `update` denied (only `readBy` updates allowed in `firestore.rules`)

---

## Round 2 — Fixes & Verification (2026-12-06)

### Backup Taken
- Exported 16 Firestore collections under `schools/zewail-school` into `firestore-backup/round2/*.json` before applying Round 2 writes/deletes.

### Part 1 Fixes
- **1.1 (`classId` unification):**
  - Updated `js/services/student-service.js` (`sanitizeStudentRecord`) to infer `classId` from `className`/`grade` when missing.
  - Updated `students/stu_2026103` (`زياد محمود عبد الرحمن`) in Firestore with `classId: 'cls_demo_sec1_1'`, `className: 'فصل 1/1'`, `gradeName: 'الصف الأول الثانوي'`, `nationalId: '30803150103456'`, `birthDate`, and `ageOct1`.
  - **Verified:** Teacher (`teacher@dse.edu.eg`) and Student Affairs (`affairs@dse.edu.eg`) now show the exact same 12 students in `فصل 1/1` (including يوسف وزياد).
- **1.2 (Unified overview subject averages):**
  - Updated `js/services/grade-service.js` (`getStudentGrades`) and `firestore.rules` (`grades` read rule, deployed via `firebase deploy --only firestore:rules`) so `tech_specialist` reads the same `grades` collection as `director`.
  - **Verified:** Both `manager.html#overview` and `tech.html#overview` display identical numbers (`اللغة العربية 85%`, `اللغة الإنجليزية 90%`, `طلاب: 23`).
- **1.3 (Director name consistency — paused for decision):**
  - `cmsContent/cms_1794413934661` displays `أ.محمد ذكريا` as `مدير المدرسة`, while `director@dse.edu.eg` and system records use `د. طارق محمود المنشاوي`. Left untouched pending Mohamed's confirmation of which name is official.
- **1.4 (Removed remaining QA/TEST data):**
  - Deleted `assessments/asm_1796506477303`, `grades/grd_2026101_asm_1796506477303`, `attendanceExcuses/excuse_1796506294058_c0dg7`, `socialIncidents/incident_1796506600659_wo4s3`, `notifications/ntf_1794614461644_aaro9t`, `notifications/ntf_1794614496349_ciikdv`, `gate_passes/gp_1796528022271`, `messages/eCGTYNii75Gqmd4ocvje`, and revoked `qa.test.staff@dse.edu.eg` (`ad52363a-27f1-47c7-a1ce-4760f0a654bb`).
  - Updated `notifications/demo_parent_notice_2026` and `demo_parent_notice_2026102` to replace `سجل المدرسة التجريبي` with `سجل المدرسة اليومي`.

### Part 2 & Part 4 Fixes
- **2.1 (Realistic demo students):** Added 20 demo students (`stu_2026104`–`stu_2026123`, 10 in `1/1` and 10 in `1/2`) and populated `birthDate` + `ageOct1` on `2026101`, `2026102`, `2026103` (total `23` students, `0` empty birth/age cells).
- **2.2 & 2.3 (Tablet batches & future dates):** Fixed `batch_1851639974926` (`2026-10-15`) and `batch_1852580835269` (`2026-10-01`), linked real devices to all 3 batches (`F: 1`, `W: 1`, `2027: 2`), removed 9 future `2028-09-15` `auditLogs` docs, and added `max="${today}"` to historical date inputs (`dismissal-view.js`, `manager.html`, `students-view.js`, `social-view.js`, `tablets-view.js`) without restricting calendar/news/activities/assessments.
- **2.4 (Arabic validation):** Added `novalidate` + explicit Arabic field validation messages on `login.html`, `account-management-view.js`, `students-view.js` (form + CSV import).
- **2.5 (Revoke pending invitations):** Added `/api/admin/account-invitations/revoke` in `cloudflare-worker/worker.js` (deployed), `revokeAccountInvitation` in `account-service.js`, and «إلغاء الدعوة» button in `account-management-view.js`.
- **2.6 (Arabic pluralization):** Added `js/utils/arabic-plural.js` (`formatArabicCount`) and applied it in `gate-pass-view.js`, `social-view.js`, `gallery-view.js`, and `parent-portal.html`.
- **2.7 (Table column visibility):** Updated `.data-table th, .data-table td` padding and wrapping in `css/dashboard.css` and button wrapping in `students-view.js`.
- **2.8 (Arabic roles in dismissals):** Mapped `authorizedByRole` via `ROLES_METADATA` in `dismissal-view.js` and `manager.html`.
- **2.9 (Hide empty gallery albums):** Filtered `photoCount > 0` in `gallery.html`.
- **2.10 (Relabel print buttons):** Updated «طباعة PDF» labels to «طباعة» in `student-portal.html` and `social-view.js`.
- **2.11 (Class allocation buttons):** Fixed button layout in `class-allocation-view.js`.
- **Part 4 (Login text):** Removed «كود الطالب الموحد أو» from `login.html` label and placeholder, leaving email-only login intact.

### Part 6 — Cleanup Summary
- Created `cleanup-report.md` with full file inventory.
- **Deleted:** `after_critical.json` (1 file, saved `35,024` bytes).
- **Kept for Mohamed's decision:** `js/services/push-service.js` (5,616 bytes) and `js/services/report-card-service.js` (13,981 bytes).

---

## Part 7 — مقترحات الإضافات القادمة (مرتبة بالأولوية)

1. **ربط الجدول الدراسي الأسبوعي بالبيانات الحقيقية في Firestore بدلاً من الجدول الثابت في `student-portal.html`:** يُمكّن المعلمين والإدارة من تعديل الحصص وظهورها فورياً للطلاب وأولياء الأمور (الجهد التقريبي: 1–2 يوم).
2. **إشعارات فورية لولي الأمر عند رصد درجة جديدة أو تعديلها:** يربط `recordStudentGrade` في `grade-service.js` بإنشاء إشعار تلقائي في `notifications` لولي الأمر (الجهد التقريبي: 2–3 ساعات).
3. **استخراج ملف PDF حقيقي لإفادة القيد وبيان الدرجات (بدون الاعتماد على نافذة طباعة المتصفح):** استخدام مكتبة خفيفة أو قالب طباعة مع تنزيل مباشر (الجهد التقريبي: 1 يوم).
4. **لوحة تحليلات غياب وتحصيل أسبوعية قابلة للتصدير لمدير المدرسة:** تجميع نسب الحضور والدرجات حسب الفصل والمادة مع تصدير CSV (الجهد التقريبي: 1–2 يوم).
5. **تفعيل إشعارات Web Push للموبايل (`push-service.js`):** استثمار الملف الموجود لإرسال تنبيهات الانصراف والغياب على متصفحات الهواتف (الجهد التقريبي: 2 يوم).

### 1.3 (Director's decision)
- Kept official director name as `د. طارق محمود المنشاوي`.
- Deleted the 2 leadership CMS entries (`cmsContent/cms_1794413934661` and `cmsContent/cms_1794436037503`) so `leadership.html` and `#cms-hub` leadership list start clean/empty.

### Additional Enhancements & Fixes (2026-12-07)
- **Navbar CTA when logged in (`js/platform-session-cta.js`):** Checked whether `.platform-admin-login` is actually visible before hiding `.header-cta-group a[href*="login"]`, so `/zewail-school/` now displays `👤 لوحة التحكم` in the top navbar when signed in.
- **Student/Parent print buttons (`js/utils/export-utils.js`, `dashboard/student-portal.html`):** Updated `registerPrintVerification` to skip staff-only `documentVerifications` writes for `student` and `parent` roles (eliminating the `qr-service.js:122` error), and wired `#print-my-report-card-btn` in `student-portal.html` to `printOfficialDocument` for printing the student's grade report.
- **Export & Backup buttons:** Added `💾 نسخة احتياطية كاملة (JSON)` in `js/views/overview-view.js`, plus `📥 تصدير Excel` and `🖨️ طباعة` in `js/views/gate-pass-view.js` and `js/views/social-view.js` (alongside the existing Excel/Print exports in `students-view.js`, `attendance-view.js`, `tablets-view.js`, and `audit-view.js`).

### QR Verification & Global Verify Page (2026-12-07)
- **Report Card QR (`js/utils/export-utils.js`, `dashboard/student-portal.html`):** Added `printStudentReportCard` with QR verification token (`RC-...`) and wired `#print-my-report-card-btn` to it.
- **Family QR Issuance (`firestore.rules`, `js/services/qr-service.js`):** Allowed `student` and `parent` roles to register `enrollment` and `report_card` verification tokens for their own `studentCode` (deployed `firestore.rules`).
- **Root `/verify.html` & Navbar Lens Button (`serve.js`, `vercel.json`, `index.html`):** Enabled `/verify.html` at the platform root (in addition to `/<school>/verify.html`) so QR codes and manual tokens verify across all schools from outside or inside any school, and added `🔍 التحقق من مستند (QR)` to the platform root navbar in `index.html`.
- **Navbar Layout & Spacing (`css/platform-public.css`, `index.html`):** Shortened the verification link label to `🔍 التحقق (QR)`, widened `.site-nav-container` on platform public pages to `1280px` with `12px` gap, enabled clean wrapping inside `.platform-public-nav`, and moved the stacked nav breakpoint to `1024px`. Verified in Playwright across `1366x900`, `1200x800`, `900x800`, and `390x844` with zero overlap between `.site-brand`, `.platform-public-nav`, and `.header-cta-group`.
- **Moved QR Verify Entry Out of Header (`index.html`):** Removed the 6th link from `.platform-public-nav` so the top navbar stays cleanly on a single row (`34px` height on `1200px` and `1366px`) with zero wrapping/overlap, and added `#platform-root-verify-btn` (`🔍 التحقق من صحة المستندات الرسمية (QR)`) directly under the directory subtitle in `#platform-schools-section` linking to `/verify.html`. Verified in Playwright (`desktop-1366`, `desktop-1200`, `mobile-390`) and confirmed clicking it navigates to `/verify.html`.

### Bilingual AR/EN Phase 1 — Public Portal, Verify & Login (2026-12-07)
- **Safety backup:** Created `../backup-before-i18n` copy of the project before adding i18n changes.
- **Bilingual engine (`js/i18n.js`, `js/i18n-dict.js`):** Built an automatic AR (RTL) / EN (LTR) translation runtime that persists the selected language in `localStorage` (`dse_lang`), flips `dir` and `lang`, injects the `EN` / `عربي` toggle button (`#dse-lang-toggle`) into headers, preserves original Arabic strings in `WeakMap`, and observes dynamic DOM updates (`MutationObserver`).
- **Wired across public & entry pages:** Added `initI18n()` to `index.html`, `verify.html`, `login.html`, `platform-about.html`, `platform-guide.html`, `platform-start.html`, and `platform-terms.html` (school subpages already import `initI18n`), applying uniformly to all schools/tenants.
- **LTR styling (`css/platform-public.css`):** Added `html[dir="ltr"]` font and alignment overrides without affecting `RTL`.
- **Browser verified (Playwright):** Tested AR ↔ EN toggling on `/`, `/zewail-school/`, `/verify.html`, and `/zewail-school/login.html` with `0` console/page errors.

### Bilingual AR/EN Phase 2 — Full Public Subpages & All Dashboards (2026-12-07)
- **Full Dashboard Wiring & Topbar Toggle (`js/i18n.js`, `dashboard/tech.html`, `dashboard/teacher-portal.html`, `dashboard/student-affairs.html`, `dashboard/social-affairs.html`, `dashboard/unauthorized.html`):** Connected `initI18n()` to all 8 dashboard pages and targeted `.topbar-end` so `#dse-lang-toggle` sits cleanly in the dashboard top bar.
- **Comprehensive Bilingual Dictionaries (`js/i18n-dict.js`, `js/i18n-dict-dash.js`):** Added full Arabic ↔ English coverage for all 15 public/platform/entry HTML pages (~230 strings), all 8 dashboard HTML pages (~340 strings), all `js/views/*.js` UI components (~555 strings), and dynamic counter/label `PATTERN_RULES`.
- **Dashboard LTR Layout (`css/dashboard.css`):** Added `html[dir="ltr"]` rules so the sidebar moves to the left (`left: 0`, `margin-left`) and active borders/fonts adapt cleanly when English is active without changing Arabic RTL.
- **Browser Verified (Playwright on `http://localhost:3000`):** Verified `lang="en"`, `dir="ltr"`, translated headings, footers, sidebar, overview cards, and `#students` tab across all 8 school public pages and `director@dse.edu.eg` `manager.html` (`toggleParent: "topbar-end"`, `sidebarLeft: 0`, `0` page errors).
