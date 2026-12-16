# GreenStep Employee Sustainability Challenge — Final Project Report

**Document Filename:** `docs/project_report.md` (PDF export: `docs/project_report.pdf`)  
**Descriptive Title:** GreenStep Employee Sustainability Challenge: Full-Stack Platform Hardening, Administrative Governance & Technical Handoff Report  
**Document Type:** Final Capstone Project Report  
**Authors:** Uyen Thy Duong, Eyoel Woldehawariat, Ebin Thomas, Anna Mary Southern  
**Class & Section:** CISC480-D02 — Senior Capstone  
**Instructor:** Dr. Priscilla Jimenez Pazmino  
**Community Partner:** Kristin Mroz-Risse, Minnesota Pollution Control Agency (MPCA) / Minnesota GreenStep Cities  
**Submission Date:** December 9, 2026  

> **Identification & Sharing Notice (CISC480 §4.1):** This formal grading report lists all Fall 2026 team members on the title block. If shared externally with communities or future cohorts requiring anonymized attribution, author names may be replaced with *"CISC480-D02 Fall 2026 Team 02"*.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
   - [1.1 Problem Statement](#11-problem-statement)
   - [1.2 Purpose](#12-purpose)
   - [1.3 Target Users](#13-target-users)
   - [1.4 Constraints](#14-constraints)
   - [1.5 Proposed Solution](#15-proposed-solution)
   - [1.6 Technology Stack](#16-technology-stack)
   - [1.7 Expected Benefits](#17-expected-benefits)
2. [Current Functionality & Features](#2-current-functionality--features)
   - [2.1 System Architecture Summary](#21-system-architecture-summary)
   - [2.2 Participant Console Capabilities](#22-participant-console-capabilities)
   - [2.3 Administrative & SuperAdmin Console Capabilities](#23-administrative--superadmin-console-capabilities)
   - [2.4 Visual Walkthrough & Screenshot Status](#24-visual-walkthrough--screenshot-status)
3. [To-Do List, Known Defects & Architectural Roadmap](#3-to-do-list-known-defects--architectural-roadmap)
   - [3.1 Consolidated Known Defects Summary](#31-consolidated-known-defects-summary)
   - [3.2 Prioritized Next-Semester Engineering Roadmap](#32-prioritized-next-semester-engineering-roadmap)
4. [References (IEEE Format)](#4-references-ieee-format)
5. [Appendix: Critical Decisions and Software Development Lifecycle (SDLC) Alignment](#5-appendix-critical-decisions-and-software-development-lifecycle-sdlc-alignment)

---

## 1. Project Overview

### 1.1 Problem Statement

Minnesota GreenStep Cities and the Minnesota Pollution Control Agency (MPCA) encourage municipal employees and partner organizations to adopt everyday environmentally sustainable practices through time-bounded competitions such as Earth Month and Commute Week. Historically, local coordinators managed these initiatives using shared spreadsheets where employees entered actions manually and administrators tallied totals at the end of a sprint. This spreadsheet workflow introduces severe operational friction: employees receive no immediate feedback or recognition, participation decays mid-challenge, coordinators lack standardized action libraries across cities, and MPCA directors cannot easily aggregate cross-challenge participation metrics or verify data integrity without hours of manual cleanup.

### 1.2 Purpose

The **GreenStep Employee Sustainability Challenge** platform replaces manual spreadsheets with a unified, zero-cost, gamified web application. For employees, it provides instant point feedback, milestone badges, daily streaks, team collaboration, and dense-ranked leaderboards. For municipal coordinators and MPCA staff, it delivers a role-protected **Administrative Management Console** (`/admin`) featuring live database telemetry, reusable challenge templates, a one-way Global Action Catalog, evergreen invitation onboarding, per-challenge participant governance, and RFC-4180, Excel-safe compliance CSV exports.

### 1.3 Target Users

The platform serves three distinct user personas verified in `prisma/schema.prisma` (`UserRole` enum) and `lib/authz.ts`:

1. **General Users / Municipal Employees (`GENERAL_USER`):** City, agency, or organizational staff who join challenges via invite links or six-character join codes, log sustainable actions on desktop or mobile browsers, earn points and badges, and join or request teams.
2. **Municipality / Department Administrators (`ADMIN`):** Local sustainability coordinators who create and clone challenges, customize in-challenge actions, manage departments and member rosters, review team creation requests, deactivate participants within specific challenges, and export filtered CSV reports.
3. **MPCA SuperAdmins (`SUPERADMIN`):** Statewide program directors who hold all `ADMIN` capabilities plus exclusive authority to promote/demote roles and perform irreversible structural deletions (challenges, departments, teams, user accounts, global catalog items, and templates), backed by verified-email `SUPERADMIN_EMAILS` configuration.

### 1.4 Constraints

- **Zero Ongoing Budget:** Infrastructure must operate entirely on free serverless tiers (Vercel Hobby/Edge, Clerk Free tier, Neon Serverless PostgreSQL).
- **No Dedicated DevOps Staff:** Deployment, database migrations, and role synchronization must require minimal maintenance via declarative configuration (`postinstall: prisma generate`, `prisma/seed.ts`, and `scripts/sync-clerk-roles.js`).
- **One-Semester Capstone Window (10+ Weeks):** Fall 2026 development spanned Sprints 1–4 (September–December 2026) by a four-person engineering team, inheriting a Spring 2026 prototype and unifying a previously separate admin repository into a single codebase.
- **Honor-System Participation & Privacy:** By community partner agreement (November 5, 2026 stakeholder consultation), action logging remains honor-system based (no pre-award moderation bottleneck), while photo evidence is restricted to the user and administrators rather than exposed publicly.
- **Regional Timezone Accuracy:** Challenge start/end cutoffs and 14-day grace periods must evaluate against Minnesota Central Time (`America/Chicago`), including Daylight Saving Time transitions, rather than UTC midnight.

### 1.5 Proposed Solution

GreenStep is engineered as a **3-tier layered modular monolith** built on Next.js 15 App Router. Rather than maintaining separate frontend, participant backend, and admin repositories, all participant routes (`(auth)`, `(dashboard)`), admin routes (`admin/`), 10 Server Action modules (`app/actions/`), and 14 REST API handlers (`app/api/`) share one unified Prisma PostgreSQL schema (`11` domain models, `5` enums) and centralized authorization (`lib/authz.ts`) and lifecycle (`lib/challenge-lifecycle.ts`, `lib/challenge-logging.ts`) modules.

### 1.6 Technology Stack

| Architectural Layer | Technology & Version (`package.json`) | Purpose in GreenStep |
|---|---|---|
| **Web Framework** | Next.js `^15.2.3` (App Router) | Server Components, Edge Middleware, Server Actions, REST APIs |
| **UI & Language** | React `^19.0.0`, TypeScript `^5` | Type-safe full-stack UI and domain logic |
| **Styling & Icons** | Tailwind CSS `^3.4.1`, `lucide-react ^0.577.0` | Responsive mobile-first participant UI & desktop admin shell |
| **Authentication & RBAC** | Clerk (`@clerk/nextjs ^7.9.11`) | OAuth/email login, batch invitations, `publicMetadata.role` |
| **Database & ORM** | Neon PostgreSQL + Prisma ORM `^6.0.0` | Serverless relational persistence, transactions, projections |
| **Charts & Validation** | Recharts `^3.8.1`, Zod `^4.6.7` | Participant trend charts, admin bar charts, form schema checks |
| **Deployment** | Vercel | Automatic GitHub CI previews, Edge middleware, Serverless runtime |

*Table 1: Verified Fall 2026 technology stack from `package.json`.*

### 1.7 Expected Benefits

- **Eliminates Manual Tallying:** Real-time Prisma aggregations (`groupBy`, `aggregate`, `count`) replace manual spreadsheet aggregation across departments and challenges.
- **Sustains Participant Engagement:** Immediate point awards, 18 badges, 5 achievement levels, daily streaks, and dense-ranked leaderboards reward consistent participation.
- **Protects Historical Program Integrity:** One-way catalog overrides (`pinInheritedValues`), per-challenge deactivation (`UserChallenge.deactivatedAt`), and SuperAdmin-only hard deletions prevent accidental data loss during active municipal campaigns.
- **Audit-Ready State Reporting:** `/api/export/csv` produces UTF-8 BOM, RFC-4180 compliant spreadsheets protected against Excel formula injection (`CWE-1236`).

---

## 2. Current Functionality & Features

### 2.1 System Architecture Summary

GreenStep Employee adopts a modular three-tier Next.js 15 architecture designed for zero-cost serverless scalability and strict server-side governance. The diagrams below summarize the high-level structural and persistence boundaries, while the complete C4 Levels 1–4 model, Structural UML Class diagram, and Behavioral UML Sequence, State Machine, and Activity models are detailed in [Technical Design Document (`docs/technical_design_doc.md`)](technical_design_doc.md).

**Figure 1** represents the logical 3-tier client-server separation across the React 19 Presentation Tier, the Next.js 15 Application & Business Logic Tier (`middleware.ts`, `lib/authz.ts`, `app/actions/*`, `app/api/*`, `lib/*`), and the Prisma/Neon Persistence Tier. Its purpose is to enforce clean separation of concerns so UI views depend on verified server contracts rather than direct database queries. Within the overall system design, this pattern serves as the structural frame connecting user-facing workflows to database transactions and Clerk session verification.

![3-Tier Layered Client-Server Architecture Pattern](diagrams/approved/3-Tier%20Layered%20Client-Server%20Architecture%20Pattern.png)  
*Figure 1: Three-tier layered client-server architecture of GreenStep EcoChallenge showing presentation, application logic, Prisma data access, and external Clerk/Neon services (`docs/diagrams/approved/3-Tier Layered Client-Server Architecture Pattern.png`).*

**Figure 2** illustrates the **C4 Level 1 (System Context)** diagram, representing the GreenStep platform at the center of external human actors (Participants, Municipality Admins, MPCA SuperAdmins) and managed cloud providers (Clerk Auth, Neon PostgreSQL). Its purpose is to delineate trust, identity, and network boundaries at a stakeholder-accessible level of abstraction. In relation to the overall system design, this context diagram defines every external touchpoint that the C4 Container, Component, Code (Level 4), and Deployment views in `docs/technical_design_doc.md` progressively decompose.

![C4 Level 1 System Context Diagram](diagrams/approved/Architectural%20Design%20-%20C4%20Level%201.png)  
*Figure 2: C4 Level 1 System Context diagram illustrating interactions among Participants, Municipality Admins, MPCA SuperAdmins, Clerk Auth, and Neon PostgreSQL (`docs/diagrams/approved/Architectural Design - C4 Level 1.png`).*

**Figure 3** presents the unified 12-table PostgreSQL **Entity-Relationship (E-R)** model matching `prisma/schema.prisma`, covering user identity, departments, multi-challenge enrollments (`UserChallenge`), isolated teams, the Global Action Catalog (`ActionCatalog` and `ChallengeAction`), challenge templates, and immutable audit logs (`ActivityLog`). Its purpose is to capture relational keys, uniqueness constraints, and `SetNull` / cascade policies in one canonical schema view. Within the overall system design, this data model underpins tenant isolation, one-way action overrides, and auditable admin operations across all Server Actions and REST endpoints.

![Database Entity-Relationship Diagram](diagrams/approved/E-R%20Diagram.png)  
*Figure 3: Unified Neon PostgreSQL Entity-Relationship diagram matching `prisma/schema.prisma` (12 tables across users, challenges, teams, action catalogs, templates, and audit logs; `docs/diagrams/approved/E-R Diagram.png`).*

### 2.2 Participant Console Capabilities

Verified directly across `app/(auth)/*`, `app/(dashboard)/*`, `app/actions/*`, and `app/api/*`:

1. **Public Landing & Evergreen Invitation Onboarding (`/`, `/join`, `/onboarding`):**
   - `app/page.tsx` presents GreenStep's value proposition and redirects authenticated users to `/dashboard`.
   - `app/(auth)/join/page.tsx` and `app/actions/join.ts` provide an evergreen, token-free public invitation link (`/join`) plus challenge-scoped deep links (`/join?code=<CODE>&dept=<DEPT_ID>`). Visitors enter a work email (optionally restricted by `JOIN_ALLOWED_EMAIL_DOMAINS`) and department; `lib/invitations.ts` dispatches a Clerk email invitation and pre-creates a pending `User` (`status: INVITED`) and `UserChallenge` enrollment.
   - On first sign-in, `app/(dashboard)/dashboard/page.tsx` links the Clerk `userId` to the pre-created email row, activates `status: ACTIVE`, auto-enrolls the user in the permanent `"global"` challenge, and routes un-onboarded users to the 7-step wizard (`app/(dashboard)/onboarding/page.tsx`), locking pre-assigned departments.
2. **Scoped Participant Dashboard (`/dashboard`):**
   - `DashboardClient.tsx` provides four tabs (*Dashboard*, *Leaderboard*, *Activity*, *Teams*), challenge switching (`getUserChallenges` filters out completed, archived, and past-grace challenges via `isVisibleToParticipant`), **Join by Code** modal (`joinChallenge`), **Share Challenge Invite Link** (`handleShareChallenge` using `challengeInvitePath`), and **Leave Challenge** (`DELETE /api/challenge/leave`).
   - Gamification spans 5 levels (*Green Starter* 0–99 pts through *Eco Hero* 1,000+ pts), 18 milestone badges, animated counters respecting `prefers-reduced-motion` (`useCountUp.ts`), and Recharts line charts comparing personal vs. community average points (`GET /api/stats`).
3. **Live Action Logging & Lifecycle Guardrails (`/log-action`, `/log-action/[actionType]`, `POST /api/actions`):**
   - `/log-action` fetches challenge-specific actions (`ChallengeAction` with `titleOverride` and `pointsOverride`) from `GET /api/actions/catalog` and provides search, category tabs, and sorting.
   - `/log-action/[actionType]` computes optional story notes (+10 pts) and photo uploads (+15 pts, client-side max 10 MB) and prevents rapid double-clicks via `submitLockRef`.
   - `POST /api/actions` verifies challenge enrollment (returning HTTP `403` if unjoined), checks per-challenge deactivation (`isDeactivatedInChallenge`), enforces `loggingBlockedReason` (blocking `ARCHIVED` challenges and entries past the 14-day `America/Chicago` grace period), runs a `Serializable` Prisma transaction enforcing a 10-second duplicate submission guard (`HTTP 409`), and updates the user's daily streak.
4. **Dense-Ranked Leaderboards & Team Collaboration (`/api/leaderboard`, `/api/team/*`):**
   - `GET /api/leaderboard` computes 1-based dense rankings (tied entries share a rank without skipping numbers) across team standings and four individual boards (*Streak*, *Diverse*, *Rising*, *Champs*).
   - Participants can join or leave teams (`POST /api/team/join`, `DELETE /api/team/leave`, capped at one team per challenge) or submit team creation requests (`POST /api/team/request`), all guarded against challenge-deactivated participants.

### 2.3 Administrative & SuperAdmin Console Capabilities

Verified across `app/admin/**`, `app/(admin-public)/admin/unauthorized/page.tsx`, and `app/actions/admin-*.ts`:

1. **Defense-in-Depth RBAC & Role Separation (`middleware.ts`, `lib/authz.ts`, `app/admin/layout.tsx`):**
   - `requireAdmin()` enforces Clerk authentication and `admin`/`superadmin` privileges, redirecting unauthorized or demoted users to `/admin/unauthorized`. Client admin pages wrap calls with `unstable_rethrow(err)` (PR #99) so redirect signals propagate cleanly instead of showing `NEXT_REDIRECT` errors.
   - `isSuperAdminUser()` checks `publicMetadata.role === "superadmin"` or **verified-only** Clerk emails matching `SUPERADMIN_EMAILS`.
   - `AdminLayout` renders a live `RoleBanner` distinguishing *Admin mode* from *SuperAdmin mode*, and `ConfirmActionButton` protects destructive actions behind confirmation dialogs.
2. **Master Admin Telemetry Dashboard (`/admin`, `app/actions/admin-dashboard.ts`):**
   - Executes 10 parallel Prisma queries (`Promise.all`) omitting `Action.imageUrl` to display Active/Upcoming challenges, Total Actions, Estimated CO2 (`totalActionsTaken * 0.27`), Active Users, Total Points, Top 5 Contributors, Category Distribution, and the 10 most recent submissions with non-blocking refresh (`useTransition` + `router.refresh()`).
3. **Challenge Lifecycle, Cloning, Reopening & Invites (`/admin/challenges*`, `app/actions/admin-challenges.ts`):**
   - Filterable directory (`All`, `Active`, `Upcoming`, `Completed`, `Archived`), creation via **Template Quick-Start** or **Clone Past Challenge** (preserving action overrides), Zod-validated editing (`endDate > startDate`, Central Time `checkStatusAgainstDates`), reopening archived/completed annual challenges, `InviteLinkCard` (`?code=&dept=`), per-challenge participant deactivation (`ParticipantStatusButton`), and SuperAdmin-only permanent challenge deletion.
4. **One-Way Global Action Catalog & Templates (`/admin/actions`, `/admin/challenges/[id]/actions`, `/admin/templates*`):**
   - Global catalog CRUD (`ActionCatalog` where `isGlobal = true`) uses `pinInheritedValues` inside `db.$transaction` before mutating base title/points so active/historical challenges keep inherited values.
   - Challenge-level edits store `pointsOverride` and `titleOverride` on `ChallengeAction`, supporting private challenge-only actions (`isGlobal: false`) and one-click promotion (`contributeActionToGlobalCatalog`).
   - Reusable `ChallengeTemplate` authoring bundles catalog actions and brand theme colors.
5. **Users, Bulk Invitations, Departments & Team Approvals (`/admin/users*`, `/admin/groups*`):**
   - Searchable/filterable user directory (`UsersTable.tsx`) with debounced search (300 ms), client-side CSV export, batch invitations (`/admin/users/new`, up to 200 emails per batch), two-way Clerk + Prisma role synchronization (`updateUserRole` updates Clerk `publicMetadata` first), audit trails (`ActivityLog`), and SuperAdmin-only user purge (`deleteUserPermanent` revokes pending invitations or deletes Clerk user first).
   - Department CRUD (`/admin/groups`, `/admin/groups/[id]`), inline member add/remove (`DepartmentControls.tsx`), and transactional approval/rejection of `TeamRequest` rows (`lib/team-requests.ts`).
6. **Filtered Reports & OWASP-Safe CSV Export (`/admin/reports`, `app/api/export/csv/route.ts`):**
   - Cross-challenge, category, and date-range filtering with Recharts bar chart (`Actions by Category`), KPI cards, and `/api/export/csv` streaming UTF-8 BOM (`\uFEFF`), CRLF-terminated RFC-4180 CSVs that neutralize leading `=`, `+`, `-`, `@`, `\t`, `\r` (and full-width equivalents) with a leading single quote.

### 2.4 Visual Walkthrough & Screenshot Status

> **Screenshot Refresh Note:** Figures 4–7 reflect the core participant screens from `report/figures/`, and **Figure 8** shows the verified Administrative Management Console (`/admin`). Newly added Fall 2026 administrative and invite routes (`/join`, `/admin/challenges/[id]/edit`, `/admin/challenges/[id]/actions`, `/admin/actions`, `/admin/users/new`, and `/admin/reports`) remain candidates for additional screenshot expansion.

**Figure 4** captures the public Landing Page (`/`), representing the unauthenticated entry point into GreenStep EcoChallenge with municipal sustainability branding, program highlights, and Clerk sign-in triggers. Its purpose is to orient prospective municipal employees before redirecting them into challenge onboarding or enrollment. Within the overall system design, this screen gates unauthenticated traffic ahead of `middleware.ts` protected dashboard routes.

![Public Landing Page](../report/figures/screenshot-landing.png)  
*Figure 4: Public landing page (`/`) featuring GreenStep branding, value-proposition cards, and Clerk sign-in entry point.*

**Figure 5** displays the Participant Dashboard (`/dashboard`), representing an enrolled employee's active workspace with level progress, the challenge switcher, summary statistics, streak badges, and weekly activity charts. Its purpose is to deliver immediate feedback on sustainability points and challenge standing scoped to the selected challenge. In relation to the overall system design, this client-coordinated view aggregates live data from `/api/me`, `/api/stats`, and `/api/actions`.

![Participant Dashboard](../report/figures/screenshot-dashboard.png)  
*Figure 5: Participant Dashboard (`/dashboard`) displaying level progress bar, challenge switcher, quick stats, badges, and activity chart.*

**Figure 6** illustrates the Log Action Browser (`/log-action`), representing the interactive catalog of sustainable activities grouped by category (`WASTE`, `ENERGY`, `TRANSPORT`, `WATER`, `FOOD`, `OTHER`) with live search and point values. Its purpose is to let participants select pre-configured actions (reflecting any challenge-specific `ChallengeAction` overrides) and submit verified entries. Within the system design, this interface triggers the validated `POST /api/actions` pipeline modeled behaviorally in `docs/technical_design_doc.md`.

![Log Action Browser](../report/figures/screenshot-log-action.png)  
*Figure 6: Participant Action Browser (`/log-action`) displaying category tiles, search, and point-annotated action cards.*

**Figure 7** shows the Leaderboard view inside `/dashboard`, representing dense-ranked individual and team standings across the active challenge context. Its purpose is to drive friendly inter-department and municipal competition without leaking private participant identifiers. Relative to the overall system design, this component consumes aggregated rankings computed server-side by `/api/leaderboard` and scoped to `Team` memberships.

![Leaderboard View](../report/figures/screenshot-leaderboard.png)  
*Figure 7: Participant Leaderboard tab showing dense-ranked team and individual standings.*

**Figure 8** captures the **Administrative Management Console (`/admin`)**, representing the dedicated governance workspace restricted by `requireAdmin()` / `requireSuperAdmin()` with summary KPIs, Quick Actions, a Live Recent Activity Feed, and Top Participants. Its purpose is to centralize challenge creation, user provisioning, team request moderation, action catalog management, and MPCA compliance reporting in one role-gated interface. Within the overall system design, this console serves as the primary operational hub for Municipality Admins and MPCA SuperAdmins alongside the participant portal.

![Admin Console Overview](figures/screenshot-admin.png)  
*Figure 8: Administrative Management Console (`/admin`) showcasing KPI cards, quick actions, and live telemetry.*

---

## 3. To-Do List, Known Defects & Architectural Roadmap

### 3.1 Consolidated Known Defects Summary

Full reproduction steps and expected vs. actual test observations are documented in `docs/qa/qa_activities_report.md` and `docs/qa/participant_console_qa_audit.md`. As of the December 9, 2026 code freeze (`main` at `3170b19`), **21 open items** remain cataloged across the participant and legacy admin surfaces:

| Severity | Count | Key Open Items |
|---|---|---|
| **Critical** | 1 | `DEF-PART-01`: `POST /api/actions` trusts client-supplied `points` and any truthy `imageUrl` string rather than computing points server-side from `ChallengeAction` / `ActionCatalog`. |
| **Major** | 6 | `DEF-PART-02` (unconfigured actions accepted by `POST /api/actions`); `DEF-PART-03` (catalog API falls back to master catalog when challenge has 0 actions); `DEF-PART-04` (Popular/Recent tabs unscoped); `DEF-PART-05` (Join modal gives no confirmation or auto-switch); `DEF-PART-06` (Leave error renders outside modal); `DEF-PART-09` (`/onboarding` repeatable & trusts client points). |
| **Minor** | 10 | `DEF-PART-07`, `08` (stale leave error / delayed Community Feed refresh); `DEF-PART-10` (onboarding name unsaved); `DEF-PART-11` (no locked state banner on closed challenge `/log-action`); `DEF-PART-12` (`isTeamBased` flag ignored); `DEF-PART-13` (team request form active while on team); `DEF-PART-14` (streak day boundary uses server local TZ instead of `APP_TIME_ZONE`); `DEF-PART-15` (base64 images stored in DB `Action.imageUrl`); `DEF-PART-19` (ended challenges stay marked `ACTIVE` in admin views); **`DEF-ADM-01`**: `app/admin/users/[id]/edit/page.tsx` still imports `app/admin/users/mock-data.ts` instead of live Prisma updates. |
| **Cosmetic** | 4 | `DEF-PART-16` (`text-slate-500` challenge code 4.8:1 contrast vs. 7:1 AAA goal); `DEF-PART-17` (Join code input contrast & missing autofocus); `DEF-PART-18` (Rising Star badge earned with 0 points); `DEF-PART-20` (mobile bottom-nav label mismatch between `/dashboard` and `/log-action`). |

*Table 2: Summary of open defects at Fall 2026 handoff (`20` from Issue #80 audit + `1` legacy mock-data route `DEF-ADM-01`).*

### 3.2 Prioritized Next-Semester Engineering Roadmap

1. **Priority P0 — Server-Side Integrity & Authorization Hardening (Weeks 1–2):**
   - Resolve `DEF-PART-01`, `02`, `03`, `04`, and `09`: compute points strictly on the server from `ChallengeAction.pointsOverride ?? ActionCatalog.points`, reject actions not attached to the target challenge, remove the master catalog fallback when a specific challenge has no actions, and guard `POST /api/onboarding` against repeat runs.
   - Enforce `Challenge.isTeamBased` in both `DashboardClient.tsx` and `app/api/team/*` (`DEF-PART-12`), and migrate `POST /api/actions` streak computation to `APP_TIME_ZONE` (`DEF-PART-14`).
2. **Priority P1 — Cloud Object Storage Migration & Legacy Mock Removal (Weeks 3–5):**
   - **Issue #61 (`DEF-PART-15`):** Replace base64 `FileReader.readAsDataURL` payloads in `log-action/[actionType]/page.tsx` with direct presigned uploads to **Vercel Blob** or **AWS S3**, validate MIME type/byte limits server-side, and implement the partner-requested **admin toggle to enable/disable photo submissions per challenge** plus 14-day post-challenge retention cleanup.
   - Wire `app/admin/users/[id]/edit/page.tsx` (`DEF-ADM-01`) to a real Prisma `updateAdminUserProfile` Server Action and remove deprecated `mock-data.ts` files (`challenges/mock-data.ts`, `groups/mock-data.ts`, `users/mock-data.ts`).
3. **Priority P2 — Frontend Modularization, Lifecycle Automation & Automated Testing (Weeks 6–10):**
   - Refactor `app/(dashboard)/dashboard/DashboardClient.tsx` (currently `2,165` lines) into focused tab components (`HomeTab`, `LeaderboardTab`, `ActivityTab`, `TeamsTab`) and a shared `useActiveChallenge` hook (`DEF-PART-05`–`08`, `13`, `17`, `18`, `20`).
   - Add a Vercel Cron / scheduled endpoint to transition past-end-date `ACTIVE` challenges to `COMPLETED` automatically (`DEF-PART-19`).
   - Establish automated **Vitest** unit tests (`lib/challenge-logging.ts`, `lib/authz.ts`, `escapeCsvCell`) and **Playwright** end-to-end regression suites in CI.

---

## 4. References (IEEE Format)

[1] Vercel Inc., *Next.js 15 App Router Documentation*, 2025. [Online]. Available: https://nextjs.org/docs

[2] Meta Open Source, *React 19 Documentation*, 2025. [Online]. Available: https://react.dev/

[3] Clerk Inc., *Clerk Next.js SDK (`@clerk/nextjs`) & Invitations API Reference*, 2025. [Online]. Available: https://clerk.com/docs

[4] Prisma Data Inc., *Prisma ORM Documentation: Schema, Transactions & Field Omission*, 2025. [Online]. Available: https://www.prisma.io/docs

[5] Neon Inc., *Neon Serverless PostgreSQL Technical Documentation*, 2025. [Online]. Available: https://neon.tech/docs

[6] Tailwind Labs, *Tailwind CSS v3 Utility-First Framework Documentation*, 2024. [Online]. Available: https://v3.tailwindcss.com/docs

[7] OWASP Foundation, *CSV Injection (Formula Injection) Prevention Cheat Sheet*, 2024. [Online]. Available: https://owasp.org/www-community/attacks/CSV_Injection

[8] Y. Shafranovich, *Common Format and MIME Type for Comma-Separated Values (CSV) Files*, IETF RFC 4180, Oct. 2005. [Online]. Available: https://datatracker.ietf.org/doc/html/rfc4180

[9] World Wide Web Consortium (W3C), *Web Content Accessibility Guidelines (WCAG) 2.1*, Jun. 2018. [Online]. Available: https://www.w3.org/TR/WCAG21/

[10] S. McConnell, *Code Complete: A Practical Handbook of Software Construction*, 2nd ed. Redmond, WA: Microsoft Press, 2004.

[11] Google LLC, *Google TypeScript Style Guide*, 2024. [Online]. Available: https://google.github.io/styleguide/tsguide.html

[12] University of St. Thomas CISC489 HCI Design Team and Spring 2026 CISC480 Capstone Team (O. Gurmessa, H. Shaar, N. Srivastav, and N. Agbemadon), *GreenStep Employee Sustainability Challenge Prior Design & Baseline System*, St. Paul, MN, May 2026.

---

## 5. Appendix: Critical Decisions and Software Development Lifecycle (SDLC) Alignment

| Critical Decision | Alternatives Considered | Justification | SDLC Phase(s) | Impact on Project |
|---|---|---|---|---|
| **1. Unified Next.js 15 Modular Monolith + Neon PostgreSQL + Clerk v7 RBAC** (`prisma/schema.prisma`, `lib/authz.ts`) | (a) Separate admin & participant repositories; (b) Custom JWT auth + self-hosted Postgres; (c) Legacy Supabase + Material UI admin stack | Satisfies MPCA's $0 budget via Vercel/Neon/Clerk free tiers, eliminates cross-repo schema drift, and shares one Prisma schema and Tailwind design system across participant and admin views. | Requirements, Design, Implementation, Deployment | Unified 41+ routes and 11 schema models into a single deployable Vercel unit with zero hosting fees and consistent TypeScript contracts. |
| **2. One-Way Global Action Catalog with Transactional Override Pinning** (`pinInheritedValues` in `app/actions/admin-actions.ts`) | (a) Two-way live references where catalog edits overwrite active challenges; (b) Deep-copying catalog rows on every challenge creation (no reuse tracking) | Prevents global library edits from silently altering mid-flight challenge points/titles while allowing per-challenge overrides (`ChallengeAction.pointsOverride`, `titleOverride`) and optional promotion of private actions. | Design, Implementation, Testing | Guaranteed historical and active challenge score stability across PR #65 and PR #96; validated during acceptance testing. |
| **3. Central Time (`America/Chicago`) DST-Aware Boundary Normalization & 14-Day Grace Period** (`lib/challenge-lifecycle.ts`, `lib/challenge-logging.ts`) | (a) Server UTC midnight comparisons; (b) Hard cutoffs immediately on `endDate`; (c) Client-side date filtering only | UTC midnight closes challenges at 6:00 PM CST/CDT in Minnesota; Nov 5 stakeholder consultation required a 14-day grace period and annual challenge reopening (`isReopening`). | Requirements, Design, Implementation, Testing | Prevented premature Evening CST cutoffs (PR #100), enforced 403 logging blocks post-grace (PR #71), and hid expired challenges from participant switchers (PR #98). |
| **4. Selective Column Projection (`omit: { imageUrl: true }`) & Per-Request `React.cache(currentUser)`** (`admin-dashboard.ts`, `admin-challenges.ts`, `admin-reports.ts`, `lib/authz.ts`) | (a) Returning full `Action` rows in list queries; (b) Caching Clerk user state across requests in Redis; (c) Immediate S3 migration blocking all other sprint work | Base64 photos in `Action.imageUrl` (up to ~13 MB/row) caused severe payload bloat; `omit` eliminated multi-MB reads immediately, and `React.cache` reduced Clerk network round-trips from 3 to 1 per request without stale role state. | Implementation, Testing, Maintenance | Significantly reduced dashboard/report/CSV latency (PR #73) while keeping role demotions effective on the very next HTTP request. |
| **5. Verified-Email `SUPERADMIN_EMAILS` Hardening & `unstable_rethrow` Redirect Handling** (`lib/authz.ts`, `app/admin/**`) | (a) Matching all Clerk `emailAddresses` regardless of verification; (b) Catching all errors in client `try/catch` blocks; (c) Database-only SuperAdmin flags | An attacker could add an unverified email matching `SUPERADMIN_EMAILS` to gain root privileges; client `try/catch` swallowed Next.js `redirect()` signals, displaying raw `"NEXT_REDIRECT"` errors to demoted admins. | Design, Implementation, Testing, Maintenance | Closed a critical privilege-escalation vector and ensured demoted admins land cleanly on `/admin/unauthorized` (PR #99). |
| **6. Per-Challenge Participant Deactivation & SuperAdmin-Only Structural Deletion** (`UserChallenge.deactivatedAt`, `lib/participation.ts`, `requireSuperAdmin`) | (a) Banning the user's entire Clerk account; (b) Deleting deactivated users' historical `Action` rows; (c) Allowing regular `ADMIN` users to hard-delete challenges | Per Nov 5 stakeholder rules, municipal teams must keep historical team points if a member steps back from one challenge, while irreversible deletions must be gated to MPCA `SUPERADMIN` accounts. | Requirements, Design, Implementation | Preserved leaderboard and MPCA audit accuracy while blocking deactivated users from logging actions or changing teams in the scoped challenge (PR #67, #72). |
| **7. RFC-4180 + OWASP Formula-Injection CSV Hardening & `postinstall` Prisma Generation** (`app/api/export/csv/route.ts`, `package.json`) | (a) Client-side raw CSV string concatenation; (b) Unquoted numeric/text cells; (c) Manual `prisma generate` before builds | Unescaped leading `=`, `+`, `-`, `@` values execute formulas in Excel; missing UTF-8 BOM mangled participant names; fresh `npm install` on Vercel/CI failed without `postinstall`. | Implementation, Testing, Deployment | Delivered Excel-safe MPCA compliance downloads (PR #96) and reliable zero-config builds across Vercel and developer machines (PR #101). |

*Table 3: Critical engineering decisions mapped to alternatives, rationale, SDLC phases, and project impact.*
