# GreenStep Employee Sustainability Challenge — UX & Interface Design Specification

**Document Filename:** `docs/ux_design_spec.md` (PDF export: `docs/ux_design_spec.pdf`)  
**Descriptive Title:** GreenStep Employee Sustainability Challenge: User Experience & Interface Design Specification  
**Document Type:** Product Documentation — UX & Interface Design Specification  
**Authors:** Uyen Thy Duong, Eyoel Woldehawariat, Ebin Thomas, Anna Mary Southern  
**Class & Section:** CISC480-D02 — Senior Capstone  
**Submission Date:** December 9, 2026

---

## Table of Contents

1. [User Assumptions & Target Personas](#1-user-assumptions--target-personas)
2. [Environmental & Usage Constraints](#2-environmental--usage-constraints)
3. [Visual User Story Map](#3-visual-user-story-map)
4. [Interaction Flows & Information Architecture](#4-interaction-flows--information-architecture)
5. [Accessibility & Inclusive Design Audit](#5-accessibility--inclusive-design-audit)
6. [Known UX & Visual Polish Defects](#6-known-ux--visual-polish-defects)
7. [References (IEEE Format)](#7-references-ieee-format)

---

## 1. User Assumptions & Target Personas

GreenStep serves three user groups with distinct expectations and technical comfort levels:

1. **Municipal Employees (`GENERAL_USER`):**
   - *Assumptions:* Possess everyday smartphone and web browser literacy; need zero formal training or technical documentation. Participation is voluntary or organizationally encouraged during workplace campaigns (e.g., Earth Month, Commute Week).
   - *Behavioral Pattern:* Short, frequent 30–60 second mobile or desktop sessions—typically logging 1–3 actions per day after commuting or during work breaks. Guided by progressive disclosure in the 7-step onboarding wizard (`/onboarding`) so users do not need prior knowledge of point weights or MPCA categories.
2. **Municipality / Department Coordinators (`ADMIN`):**
   - *Assumptions:* Comfortable managing web forms, spreadsheets, and employee rosters on desktop viewports (`>= 1280 px`), without programming or database administration background.
   - *Behavioral Pattern:* Periodic administrative sessions to launch challenges from templates/clones, copy `/join?code=&dept=` invite links, approve participant team requests, deactivate challenge participants if needed, and export Excel-ready CSV reports.
3. **MPCA Program Directors (`SUPERADMIN`):**
   - *Assumptions:* Statewide program leads overseeing multiple municipalities who require clear visual cues distinguishing reversible actions (archiving, deactivation) from irreversible structural deletions (`RoleBanner` purple badge + `ConfirmActionButton`).

---

## 2. Environmental & Usage Constraints

- **Mobile-First Participant Context vs. Desktop-First Admin Context:** Employees frequently log actions on mobile browsers (`375 px`–`414 px`) while commuting or away from desks, requiring a fixed bottom navigation bar (`lg:hidden`) and `>= 44 px` touch targets. Conversely, `/admin` workflows use a persistent 240 px sidebar (`w-60`) and wide data tables (`overflow-x-auto`) optimized for desktop screens.
- **Public & Shared Workplaces / Mixed Devices:** Evergreen `/join` URLs (`app/(auth)/join/page.tsx`) require zero login tokens or expiration windows so coordinators can embed links in newsletters, flyers, or QR codes, while existing members signing in are routed seamlessly to `/dashboard?code=...`.
- **Minnesota Central Time Alignment (`America/Chicago`):** Employees and coordinators expect challenge deadlines and the 14-day logging grace period to align with Minnesota midnight rather than UTC, preventing unexpected evening lockouts.
- **Variable Network Reliability & Double-Tap Risk:** Commuters on cellular networks may tap submit repeatedly on slow connections; `/log-action/[actionType]` disables the submit button and enforces `submitLockRef` alongside the server's 10-second duplicate submission guard (`HTTP 409`).
- **Low-Friction Honor System:** By stakeholder agreement (November 5, 2026), logging awards points immediately upon submission rather than holding entries in a manual photo-approval queue, preserving instant gamified gratification.

---

## 3. Visual User Story Map

**Figure 1** represents the complete GreenStep **User Story Map**, organizing platform functionality across six horizontal backbone activities (*Onboard & Access*, *Log Eco-Actions*, *Track Progress & Compete*, *Manage Teams & Groups*, *Govern Challenges & Catalog*, and *Audit & Export Compliance*) and three release slices (Spring 2026 MVP, Fall 2026 Sprints 1–4 hardening, and the next-semester roadmap). Its purpose is to align functional user capabilities cleanly with iterative capstone milestones so engineering and product stakeholders share one prioritized backlog view. Within the overall system design, this story map links user-facing interaction requirements directly to the Next.js routes, Server Actions, and Prisma entities documented in `docs/technical_design_doc.md`.

![GreenStep User Story Map](diagrams/rendered/figure11_user_story_map.png)  
*Figure 1: Visual User Story Map organizing backbone activities across Spring 2026 MVP, Fall 2026 Sprints 1–4 deliverables, and Release 3 roadmap items (`docs/diagrams/figure11_user_story_map.mmd`).*

---

## 4. Interaction Flows & Information Architecture

**Figure 2** illustrates the end-to-end **UX User Journeys & Information Architecture** verified across the App Router tree (`app/`), contrasting Participant paths (`/join`, `/onboarding`, `/dashboard`, `/log-action`, `/profile`) with role-guarded Admin and SuperAdmin routes (`/admin/*`, `/admin/unauthorized`). Its purpose is to document route transitions, authentication/RBAC redirects, and error/guardrail recovery flows so designers and engineers maintain consistent navigation states. Relative to the overall system design, this diagram connects surface-level UI navigation directly to the edge middleware (`middleware.ts`), authorization guards (`lib/authz.ts`), and lifecycle rules enforced on the server.

![GreenStep User Journeys](diagrams/rendered/figure12_ux_user_journeys.png)  
*Figure 2: Primary interaction flows across Participant Console (`/join`, `/onboarding`, `/dashboard`, `/log-action`) and Admin Console (`/admin/*`, `/admin/unauthorized`) (`docs/diagrams/figure12_ux_user_journeys.mmd`).*

### Key Interface Patterns Implemented

| Surface | Design Pattern & Verified Implementation |
|---|---|
| **Evergreen & Challenge Invite (`/join`)** | Single-card progressive form (`JoinForm.tsx`) with pre-populated challenge title/department from `?code=&dept=`, clear warning banner for expired codes, and instant state transition to `"Check your inbox"` or `"You already have an account"`. |
| **7-Step Onboarding (`/onboarding`)** | Step progress header (`1`–`7` with animated width bar), locked department feedback (`"Assigned by your invitation."`), one-category-per-step progressive disclosure, and summary review before `/dashboard`. |
| **Participant Dashboard (`/dashboard`)** | Sticky desktop top bar + fixed mobile bottom nav; challenge switcher hiding completed/archived/past-grace challenges (`getUserChallenges`); loading skeletons (`isChallengeDataLoading`) preventing stale UI flashes during fast switches (PR #73/feat); animated `useCountUp` level progress and 18 hover-animated badges (`helpers.ts`). |
| **Action Logging (`/log-action` & `[actionType]`)** | 7-tile horizontal category carousel, live search + sort dropdown, two-column desktop / single-column mobile detail layout, dynamic `+10 story` and `+15 photo` tally preview, and celebratory confirmation overlay. |
| **Admin Console (`/admin/*`)** | Persistent `AdminSidebar` (7 primary sections) + `AdminTopBar` + contextual `RoleBanner` (emerald *Admin mode* vs. purple *SuperAdmin mode*); `ConfirmActionButton` modal with explicit impact summary before archive or deletion; `InviteLinkCard` with one-click clipboard copy. |

*Table 1: Verified UX patterns across participant and administrative interfaces.*

---

## 5. Accessibility & Inclusive Design Audit

### Verified Implemented Safeguards

1. **Touch Target Sizing (WCAG 2.5.5 / Mobile Ergonomics):** Primary buttons and mobile navigation links use `min-h-11` (44 px), `min-h-12` (48 px), and `min-h-14` (56 px) utilities across `/dashboard`, `/log-action`, `/log-action/[actionType]`, `/onboarding`, and `/join`.
2. **Reduced Motion Compliance (WCAG 2.3.3):** `app/(dashboard)/dashboard/useCountUp.ts` queries `window.matchMedia("(prefers-reduced-motion: reduce)")` and skips `requestAnimationFrame` interpolation when reduced motion is enabled.
3. **Keyboard Focus Visibility (WCAG 2.4.7):** Interactive links and controls apply explicit `focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0b5d1e]` or `focus:ring-2 focus:ring-emerald-500/30` styles; `InviteLinkCard` auto-selects the read-only URL on focus (`event.currentTarget.select()`).
4. **Non-Color-Only Status Encoding (WCAG 1.4.1):** Challenge statuses (`ACTIVE`, `UPCOMING`, `COMPLETED`, `ARCHIVED`), role badges (`SuperAdmin`, `Admin`, `General User`), and sustainability categories always pair color pills with explicit text labels and icons.
5. **Responsive Mobile Overflow Prevention:** Verified at `375 px` and `414 px` mobile viewports in Issue #80 QA testing with zero horizontal page overflow across `/dashboard`, leaderboards, charts, and `/log-action`.
6. **Semantic Form Controls & Labels:** `<label>` elements, `aria-label` attributes on search inputs and selects (`UsersTable.tsx`, `AdminChallengesPage`, `InviteLinkCard`), and `role="tablist"` / `aria-selected` on challenge status filter tabs.

### Color Contrast Reference

| Token / Usage | Foreground / Background | Approximate Contrast Ratio | WCAG 2.1 Status |
|---|---|---|---|
| Primary Action Green (`#0b5d1e` on `#ffffff`) | `#0b5d1e` on `#ffffff` | ~8.0:1 | Passes AA & AAA |
| Primary Heading Text (`#111827` on `#ffffff`) | `#111827` on `#ffffff` | ~17.7:1 | Passes AA & AAA |
| Secondary Muted Slate (`text-slate-500` on `#ffffff`, 14 px) | `rgb(100,116,139)` on `#ffffff` | ~4.8:1 | Passes AA; below 7:1 AAA (`DEF-PART-16`) |
| Modal Close / Mobile Inactive Nav (`text-[#9ca3af]` on `#ffffff`) | `#9ca3af` on `#ffffff` | ~2.5:1 | Below AA for text/icons (`DEF-PART-20`) |

*Table 2: Verified contrast measurements and open WCAG remediation items.*

---

## 6. Known UX & Visual Polish Defects

Tracked in `docs/qa/participant_console_qa_audit.md` and `docs/qa/qa_activities_report.md` for next-semester polish:

- **`DEF-PART-05` / `06` / `07` / `08` (Dashboard State & Modal Feedback):** Joining a challenge closes the modal without confirmation or switching to the newly joined challenge; Leave Challenge errors appear in a top-of-page banner outside the modal and persist after rejoining; Community Feed temporarily shows empty after leaving until refresh.
- **`DEF-PART-11` (Closed Challenge Indicator on `/log-action`):** `/log-action` ignores `?challengeId=` query parameters, displays a green active badge for past-grace challenges read from `localStorage`, and lacks a grace-period countdown banner.
- **`DEF-PART-16` / `17` / `20` (Contrast, Autofocus & Mobile Tab Naming):** Challenge codes (`text-slate-500`) target higher contrast (`text-slate-700`); Join Challenge modal code input has faint text and lacks initial autofocus; mobile bottom navigation in `/log-action/page.tsx` labels tabs *"Ranks"* and *"Stats"* (linking back to `/dashboard` Home) instead of *"Board"* and *"Activity"* used on `/dashboard`.

---

## 7. References (IEEE Format)

[1] World Wide Web Consortium (W3C), *Web Content Accessibility Guidelines (WCAG) 2.1*, Jun. 2018. [Online]. Available: https://www.w3.org/TR/WCAG21/

[2] Tailwind Labs, *Tailwind CSS v3 Documentation — Accessibility & Responsive Design*, 2024. [Online]. Available: https://v3.tailwindcss.com/docs

[3] University of St. Thomas CISC489 HCI Design Team and Spring 2026 CISC480 Team, *GreenStep UX and Interface Design Specification (Baseline)*, May 2026.
