# Birhan Tutors — Architecture Analysis & Future Implementation Design

**Date:** December 22, 2026  
**Scope:** Full-stack analysis of the current **Birhan Tutors** platform (`birhan-tutors`) and a phased design blueprint for future implementation.  
**Core Rule:** Preserve all existing features, database records, manual Telebirr receipt verification, commission rules, and broker-first storage-saving architecture.

---

## 1. Current State Analysis

### Stack Snapshot
- **Frontend:** React 19, Vite 8, Tailwind CSS 4, TypeScript, `vite-plugin-pwa`, Lucide icons
- **Backend / API Proxy:** Express (`server.ts`) in dev/Node; Netlify Functions (`netlify/functions/learning-api.mjs`) mapped via `netlify.toml` redirects (`/api/learning/*`)
- **Database & Auth:** Firebase Authentication (Google Sign-In) + Cloud Firestore (`ai-studio-90259f8e-e54f-42a3-a4b8-2cb34a5e3b52`)
- **AI Integration:** Server-side Gemini default (with optional OpenAI fallback), `store: false` for assessment generation
- **Languages:** English (`en`), Amharic (`am`), Afaan Oromo (`om`), Tigrigna (`ti`)

### Strengths Already Built
- **Broker-first Online Learning hub:** 7 external platforms (ChatGPT, Google Gemini, YouTube, Khan Academy, CK-12, BBC Learning English, Wayground), 11-step KG 1–Grade 12 learning flow, estimated session tracking via visibility events, reusable-first + on-demand 5–10 question assessments, and retention controls.
- **Agency core workflows:** Parent & tutor registration with required sub-city, Fayda ID/CV private verification, 6-role RBAC admin portal, manual Telebirr receipt verification, live verified-only parent testimonials, searchable Subject & City datalists with **Other** custom fields, multilingual FAQ, and Policy Modal.
- **Exact business rules enforced:** Home-to-home first-month-only 10% commission on agreed 12-hour salary for both parent & teacher; **0%** commission on online 1-to-1 tutoring.

### Concrete Gaps & Technical Debt Found
| Area | Evidence in Codebase | Impact |
| :--- | :--- | :--- |
| **No Code Splitting** | Zero `React.lazy()` / `Suspense` usage across `src/` | Slower initial load on mobile 3G/4G networks in Ethiopia because Admin & Online Learning ship in the main bundle |
| **Large Monolith Components** | 8 files total **14,560 lines**: `AdminPortalSection.tsx` (2,792), `OnlineLearningPage.tsx` (2,396), `ExternalLearningBroker.tsx` (1,753), `DirectorySection.tsx` (1,710), `LearnOnlineSection.tsx` (1,660), `AgreementsSection.tsx` (1,483), `App.tsx` (1,455), `HomeSections.tsx` (1,311) | Harder to test, review, and evolve features safely |
| **Inline Translations** | `src/i18n/` contains only `translations.ts`, while `HomeSections.tsx`, `PolicyModal.tsx`, and `ExternalLearningBroker.tsx` store local inline dicts | Risk of drift across `en` / `am` / `om` / `ti` |
| **Policy Body Localization** | `PolicyModal.tsx` localizes tab labels/title, while section paragraphs remain English-only | Amharic/Oromo/Tigrigna families need localized legal & commission text |
| **PWA Theme Color Mismatch** | `vite.config.ts` line 28 sets `manifest.theme_color: '#0F766E'` (old teal) while `index.html` uses `#1D4ED8` (Birhan blue) | Inconsistent installed app splash/title bar color |
| **Legacy Rule Draft** | `DRAFT_firestore.rules` sits beside active `firestore.rules` at repo root | Confusion during future security audits |
| **Node Start Script** | `package.json` uses `"start": "node server.ts"` (works with `tsx` in dev, not raw Node on all hosts) | Requires build step or `tsx` if ever deployed outside Netlify |
| **Manual Data Retention** | Expired `brokerSessions` purge is triggered manually by an admin button | Scheduled cleanup reduces storage and maintenance overhead |

---

## 2. Target System Architecture

```mermaid
flowchart TB
  subgraph Client["Client PWA (React 19 + Vite 8 + Lazy Routes)"]
    Pub["Public Homepage & Directory"]
    Learn["Online Learning Broker"]
    Dash["Parent / Tutor / Student Dashboards"]
    Admin["Admin Portal (6-Role RBAC)"]
  end

  subgraph Edge["Serverless / API Layer (Netlify Functions / Express)"]
    AIAPI["/api/learning/* (Gemini / OpenAI, store:false)"]
    TG["/api/notify/telegram (Planned Bot Webhook)"]
    Cron["Scheduled Retention & Digest Job (Planned)"]
  end

  subgraph Data["Firebase Platform"]
    Auth["Firebase Auth (Google + Optional Phone/OTP)"]
    FS["Cloud Firestore (Minimal Metadata Only)"]
  end

  subgraph External["External Learning Platforms (New Tab Links Only)"]
    Ext["Khan Academy · CK-12 · YouTube · BBC English · Wayground · ChatGPT · Gemini"]
  end

  Client --> Auth
  Client --> FS
  Learn -. "Opens external URL + tracks return time" .-> Ext
  Learn --> AIAPI
  Admin --> TG
  Cron --> FS
  Cron --> TG
```

---

## 3. Phased Implementation Roadmap

### Phase 1 — Performance, Brand Consistency & Code Hygiene (High Impact, Low Risk)
**Goal:** Faster mobile loading, cleaner maintenance, and 100% visual/translation polish.

1. **Route-Level Code Splitting (`React.lazy` + `Suspense`)**
   - Lazy-load `AdminPortalSection`, `OnlineLearningPage`, `AgreementsSection`, and `ChatSection` with lightweight skeleton fallbacks matching the page layout.
   - Keep `HeroShowcase`, `DirectorySection`, and `HomeSections` in the initial entry chunk for fast first paint.
2. **PWA Brand Alignment**
   - Update `manifest.theme_color` in `vite.config.ts` from `#0F766E` to `#1D4ED8`.
   - Verify `apple-touch-icon.png` and maskable icon backgrounds match the royal blue brand.
3. **Full Localization & Centralized i18n**
   - Move inline copy dictionaries out of `HomeSections.tsx`, `PolicyModal.tsx`, and `ExternalLearningBroker.tsx` into modular files under `src/i18n/`:
     - `src/i18n/home.ts`
     - `src/i18n/policies.ts`
     - `src/i18n/broker.ts`
   - Translate the full body copy of **Privacy Policy**, **Terms & Free Replacement Guarantee**, and **Commission & Telebirr Policy** into `am`, `om`, and `ti` (reviewed by a native legal/editorial reviewer before launch).
4. **Repository & Build Cleanup**
   - After final sign-off on live `firestore.rules`, archive or delete `DRAFT_firestore.rules`.
   - Change `package.json` `"start"` only if deploying to a standalone Node host (either compile `server.ts` to `dist-server/` or document `npx tsx server.ts`).
5. **Modular Folder Refactor (Incremental)**
   - Break up oversized components into focused feature folders without changing behavior:
     ```text
     src/features/
       admin/          # Split AdminPortalSection into focused panels
       directory/      # Filters, cards, compare modal, detail modal
       home/           # Hero, About, Services+Datalists, Testimonials, FAQ, Contact
       learning/       # Broker flow, assessments, resources, dashboard
       agreements/     # Match lifecycle, receipts, session logs, reviews
     ```

---

### Phase 2 — Ethiopian Agency Operations & Automation (High Business Value)
**Goal:** Cut manual coordinator response time and strengthen trust for both parents and tutors.

1. **Telegram Bot Alert Integration (Server-Side)**
   - Add `netlify/functions/telegram-notify.mjs` (or `/api/notify/telegram`) using server-only `TELEGRAM_BOT_TOKEN` and `TELEGRAM_ADMIN_CHAT_ID` env vars.
   - Trigger concise, privacy-safe notifications (no Fayda IDs or full addresses in Telegram!) for:
     - New parent tutor request (grade, subject, city/sub-city, online vs. home)
     - New tutor application awaiting review
     - Manual Telebirr receipt screenshot uploaded (with link to Admin Verification panel)
     - Free Replacement / complaint request submitted
   - Optional opt-in link so matched parents and tutors receive lesson reminders via Telegram.
2. **Staged Tutor Verification Pipeline**
   - Upgrade tutor approval from binary `pending / approved` to explicit stages:
     `applied` → `phone_screened` → `id_verified` → `demo_lesson` → `approved` (plus `suspended` / `needs_renewal`).
   - Add internal admin-only checklist fields (`idCheckedBy`, `idCheckedAt`, `demoNotes`) strictly hidden from public reads.
3. **Automated Data Retention Cleanup**
   - Add a **Netlify Scheduled Function** (`@netlify/functions` cron, e.g., daily at 03:00 EAT) reading `learningSettings/default.retentionDays` and deleting expired `brokerSessions` documents in bounded batches (max 200/run) to keep Firestore storage and costs flat.
4. **Scheduled Backups & Audit Snapshots**
   - Enable automated Firestore backups (or monthly JSON/CSV export workflow from Admin Portal) for `matchAgreements`, `paymentReceipts`, and `tutorReviews`.

---

### Phase 3 — Family Retention, Scheduling & Smart Matching
**Goal:** Turn one-time placements into long-term multi-term relationships.

1. **Multi-Child Family Accounts**
   - Allow one parent account to add multiple learner profiles (`KG 1` to `Grade 12`) under `/families/{parentUid}/learners/{learnerId}`.
   - Link tutor requests, external learning sessions, and weekly progress reports to a specific child.
2. **Session Attendance Sign-Off & Calendar Export (`.ics`)**
   - Connect `ClassTimetablePanel` and `SessionLogPanel` to:
     - One-tap **Parent Confirm Lesson** toggle (prevents billing/hour disputes).
     - Downloadable `.ics` calendar invites compatible with Google/Apple Calendar.
     - Live progress bar toward the 12-hour monthly base agreement.
3. **Weekly Parent Digest & Printable Term Certificates**
   - Combine confirmed tutor hours + `ExternalLearningBroker` quiz scores into a clean, print/PDF-ready **Weekly Progress Card** (already shares style with `WeeklyReportModal`).
   - Add milestone certificates (e.g., *Completed 20 Math Assessments*, *Consistent Term Learner*) to boost student motivation.
4. **Smart Matching Engine v2**
   - Extend `src/utils/tutorMatcher.ts` with transparent weighted scoring:
     - Sub-city / village proximity match (home-to-home)
     - Exact subject & grade-band overlap
     - Teaching language overlap (`en`/`am`/`om`/`ti`)
     - Budget alignment (hourly ETB rate)
     - Verified parent rating & completed sessions count
   - Surface a **"Top 3 Recommended Tutors"** shortlist inside the Admin Assign Tutor panel.
5. **Interactive Neighborhood Coverage Map**
   - Enhance `VillageCoverageMap.tsx` with optional regional pins (Addis Ababa sub-cities + major Ethiopian cities) showing **approximate zone counts only** — never exact street addresses or home pins.

---

### Phase 4 — Scale, Broker Ecosystem & Automated Quality Assurance
**Goal:** Prepare for nationwide multi-city growth while staying lean and reliable.

1. **Server-Side Broker Quota Enforcement**
   - Move daily free vs. premium assessment limits from client-side checks to `learning-api.mjs` / `server.ts` using a lightweight counter doc (`/brokerUsage/{uid}_{YYYY-MM-DD}`).
   - Keep **manual Telebirr receipt verification** for activating premium packages (never add an unauthorized payment gateway).
2. **Official External Platform Connectors (Conditional)**
   - Add OAuth/API/LTI integrations **only** when a platform publishes an authorized public API with explicit user consent.
   - Maintain the core broker rule: do not scrape, do not store copyrighted videos/PDFs, and never claim to track activity inside third-party websites.
3. **Automated Test Suite**
   - Expand `firestore.rules.test.ts` with emulator tests covering all 6 RBAC roles, `externalPlatforms`, `brokerSessions`, `reusableQuestions`, `tutorReviews`, and parent/tutor privacy boundaries.
   - Add Playwright end-to-end smoke tests for:
     - Google sign-in mock / public directory browse
     - Homepage **Subjects & Cities datalist + Other** flow
     - Parent registration with required `subCity`
     - Online Learning broker launch → return → assessment flow
     - Manual Telebirr receipt upload & admin review
4. **Privacy-Safe Error Monitoring**
   - Add lightweight global error reporting (`ErrorBoundary` + server API handler) that strips all PII, phone numbers, Fayda IDs, receipt URLs, and AI conversation payloads.

---

## 4. Proposed Additive Firestore Schema (Future Phases)

All additions are **backward-compatible** and require zero breaking migrations:

| Collection / Path | Purpose | Privacy / Retention Rule |
| :--- | :--- | :--- |
| `/families/{parentUid}/learners/{learnerId}` | Multi-child profiles (`firstName`, `grade`, `subjects[]`, `preferredLanguage`) | Owner parent + admin only |
| `/tutorProfiles/{id}` (optional fields) | `verificationStage`, `idCheckedBy`, `idCheckedAt`, `internalNotes` | Internal fields stored in admin-only subcollection `/tutorPrivate/{id}` (never public!) |
| `/brokerUsage/{uid}_{yyyyMmDd}` | Server-enforced daily AI evaluation count (`count`, `tier`, `updatedAt`) | Server Admin SDK write only; TTL/cleanup after 7 days |
| `/lessonConfirmations/{logId}` | Parent sign-off on logged tutoring hour (`confirmed`, `confirmedAt`, `note`) | Matched parent + matched tutor + admin only |
| `/notificationPrefs/{uid}` | Opt-in Telegram chat link & reminder frequency | Owner + admin only |

> **Security Principle:** Always keep private documents (Fayda IDs, CVs, exact home addresses, phone numbers, Telebirr receipts, internal screening notes) inside owner/admin-only collections—never mixed into public directory documents.

---

## 5. Non-Negotiable Product Constraints
1. **Manual Telebirr verification only** — no automated payment gateways, no Telebirr APIs, no hardcoded Telebirr phone numbers.
2. **Commission policy** — one-time first-month-only **10%** on the agreed 12-hour salary for both parent & teacher on **home-to-home** tutoring; **0%** commission on **online 1-to-1** tutoring.
3. **Broker-first architecture** — store only external links and minimal metadata; never upload/store external videos, textbooks, large PDFs, external passwords, or permanent AI conversations.
4. **Honesty & trust** — zero fake testimonials, zero simulated external grades, and clearly labeled *estimated* session durations.
5. **Multilingual & mobile-first** — every new feature ships in `en`, `am`, `om`, and `ti` with light/dark mode parity and responsive phone/tablet/desktop layouts.

---

## 6. Recommended First Implementation Sprint
If implementing next, start with these three high-ROI items first:
1. **Add `React.lazy()` code splitting** for Admin, Online Learning, Agreements, and Chat + fix `manifest.theme_color` to `#1D4ED8`.
2. **Translate `PolicyModal.tsx` body copy** into Amharic, Afaan Oromo, and Tigrigna and consolidate inline dicts into `src/i18n/`.
3. **Build the server-side Telegram admin notification hook** for new parent requests, tutor applications, and Telebirr receipt uploads.
