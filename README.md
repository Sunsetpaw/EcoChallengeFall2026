# GreenStep — Employee Sustainability Challenge

A gamified web platform that replaces manual, spreadsheet-based sustainability tracking with a fast, team-based digital experience. Municipal and organizational employees join sustainability challenges via shareable invite links or six-character join codes, log eco-friendly actions, earn points and badges, build daily streaks, and compete on live team and individual leaderboards during events such as Earth Month.

**Minnesota GreenStep Cities** and **Minnesota Pollution Control Agency (MPCA)** staff use the integrated **Administrative Management Console** (`/admin`) to create and clone challenges, configure reusable templates and one-way action catalogs, invite employees via email or evergreen onboarding links, review team requests, manage per-challenge participation with verified Role-Based Access Control (RBAC), and export RFC-4180, Excel-safe compliance CSV reports.

Developed during **CISC480-D02 Senior Capstone (Fall 2026)** at the University of St. Thomas for community partner **Minnesota GreenStep Cities / MPCA** (Kristin Mroz-Risse), building on the Spring 2026 CISC480 baseline and prior CISC489 HCI design research.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 15 (`^15.2.3`, App Router, TypeScript 5, React 19) |
| **Styling** | Tailwind CSS v3 (`^3.4.1`) |
| **Authentication & RBAC** | Clerk (`@clerk/nextjs` `^7.9.11`) with verified-email `SUPERADMIN_EMAILS` & `publicMetadata.role` |
| **Database & ORM** | PostgreSQL (Neon serverless) + Prisma ORM (`^6.0.0`) |
| **Validation** | Zod (`^4.6.7`) |
| **Data Visualizations** | Recharts (`^3.8.1`) |
| **Icons & Assets** | `lucide-react` (`^0.577.0`) |
| **Hosting & Deploy** | Vercel (Edge Middleware + Node.js Serverless Functions) |

---

## Project Structure

```text
app/
  (auth)/
    join/
      page.tsx                          # Evergreen public invite link (/join?code=&dept=)
      JoinForm.tsx                      # Email + department form dispatching Clerk invitations
    sign-in/[[...sign-in]]/page.tsx     # Clerk sign-in route
    sign-up/[[...sign-up]]/page.tsx     # Clerk sign-up route
  (admin-public)/
    admin/unauthorized/page.tsx         # 403 notice for non-admin / demoted accounts
  (dashboard)/
    dashboard/
      page.tsx                          # Server: links Clerk user/invitee -> Neon DB
      DashboardClient.tsx               # Participant console (tabs, charts, teams, modals)
      helpers.ts                        # Levels, dense rank grouping, pill styles, timeAgo
      types.ts                          # Shared client dashboard TypeScript interfaces
      useCountUp.ts                     # Reduced-motion-aware counter animation hook
    log-action/
      page.tsx                          # Browse/search challenge-scoped actions to log
      [actionType]/page.tsx             # Action detail submission (+10 note / +15 photo bonus)
    onboarding/page.tsx                 # 7-step first-run onboarding wizard
  admin/                                # Protected Admin & SuperAdmin Console
    layout.tsx                          # Admin shell: AdminSidebar, AdminTopBar, RoleBanner
    loading.tsx                         # Admin route loading fallback
    page.tsx                            # Master Admin Dashboard (Server Component)
    DashboardView.tsx                   # KPI cards, leaderboard, category mix, recent stream
    dashboard-display.ts                # Category color tokens & relative timestamp helper
    actions/page.tsx                    # Global Action Catalog management (CRUD)
    challenges/
      page.tsx                          # Challenge directory (status tabs & search)
      new/page.tsx                      # Create challenge (Template Quick-Start & Clone)
      ChallengeFormFields.tsx           # Shared create/edit challenge form fields
      [id]/
        page.tsx                        # Challenge detail, InviteLinkCard, roster & actions
        InviteLinkCard.tsx              # Copyable /join?code=&dept= link card
        ParticipantStatusButton.tsx     # Per-challenge participant deactivate/reactivate
        edit/
          page.tsx                      # Edit & reopen challenge page
          EditChallengeForm.tsx         # Central Time lifecycle validation & status form
        actions/page.tsx                # In-Challenge Action CRUD & One-Way Catalog Import
    groups/
      page.tsx                          # Departments directory & pending team requests queue
      new/page.tsx                      # Create department form
      [id]/
        page.tsx                        # Department detail, member roster & SuperAdmin delete
        DepartmentControls.tsx          # Inline edit department & add/remove member controls
    reports/
      page.tsx                          # Cross-challenge reports, Recharts bar chart & CSV
      actions.ts                        # Re-exports live report Server Actions
    templates/
      page.tsx                          # Reusable MPCA challenge templates directory
      new/page.tsx                      # Template creation route
      [id]/edit/page.tsx                # Template edit route
      TemplateForm.tsx                  # Shared template authoring & action bundle form
    users/
      page.tsx                          # User directory (search, role, status & dept filters)
      UsersTable.tsx                    # Interactive users table with client CSV export
      user-display.ts                   # Role/status badges & formatting helpers
      new/
        page.tsx                        # Bulk email invite + CopyJoinLinkButton
        InviteUsersForm.tsx             # Batch email parser & invitation results list
      [id]/
        page.tsx                        # User detail server page
        UserDetail.tsx                  # Role dropdown, stats, challenge breakdown, audit log
        edit/page.tsx                   # Legacy edit form (pending live DB migration)
  actions/                              # Next.js Server Actions (10 modules)
    admin-actions.ts                    # Global catalog & one-way pinInheritedValues overrides
    admin-challenges.ts                 # Challenge CRUD, cloning, reopening, per-challenge status
    admin-dashboard.ts                  # Parallel telemetry KPIs with imageUrl omitted
    admin-groups.ts                     # Department CRUD, member management & team request review
    admin-reports.ts                    # Filtered report queries & category groupBy
    admin-session.ts                    # SuperAdmin visibility helper for client buttons
    admin-templates.ts                  # Challenge template CRUD
    admin-users.ts                      # User queries, Clerk role sync, bulk invites, hard delete
    challenge.ts                        # Participant joinChallenge & getUserChallenges
    join.ts                             # Public /join domain-checked invitation dispatcher
  api/                                  # REST API Route Handlers (14 endpoints)
    actions/
      route.ts                          # GET feeds/popular/recent/user; POST log + 10s dedupe
      catalog/route.ts                  # GET ChallengeAction list with global fallback
    challenge/leave/route.ts            # DELETE leave challenge (blocks deactivated users)
    export/csv/route.ts                 # GET RFC-4180 + formula-safe MPCA CSV download
    leaderboard/route.ts                # GET team, streak, diverse, rising, champs dense ranks
    me/route.ts                         # GET current-user summary scoped to challenge/category
    onboarding/route.ts                 # GET departments; POST onboarding actions & status
    stats/route.ts                      # GET week/month/alltime performance chart buckets
    team/
      create/route.ts                   # POST admin direct team creation
      join/route.ts                     # POST join challenge team (1 team per challenge)
      leave/route.ts                    # DELETE leave challenge team
      list/route.ts                     # GET teams for a challenge
      request/route.ts                  # GET/POST participant team creation requests
      request/[requestId]/route.ts      # PATCH admin approve/reject team request
  layout.tsx / page.tsx                 # Root ClerkProvider layout & public landing page
  error.tsx / not-found.tsx             # Error & 404 boundaries
components/
  FeatureCard.tsx                       # Landing page feature card
  admin/ConfirmActionButton.tsx         # Confirmation modal for archive/delete actions
  admin/CopyJoinLinkButton.tsx          # Clipboard helper for evergreen /join URL
  layout/AdminSidebar.tsx               # Admin console sidebar navigation
  layout/AdminTopBar.tsx                # Admin console top bar with SuperAdmin badge
lib/
  actions-data.ts                       # Legacy static action types & fallback lookup
  authz.ts                              # Request-cached currentUser, RBAC & verified-email checks
  categories.ts                         # ActionCategory normalization & display labels
  challenge-invite.ts                   # Builds /join?code=&dept= relative invite paths
  challenge-lifecycle.ts                # America/Chicago status & reopen validation helpers
  challenge-logging.ts                  # DST-safe midnight math & 14-day grace period checks
  constants.ts                          # GLOBAL_CHALLENGE_ID ("global"), APP_TIME_ZONE ("America/Chicago")
  csv.ts                                # Client-side CSV export utility
  db.ts                                 # PrismaClient singleton
  email-list.ts                         # Pure email batch parser & MAX_INVITES_PER_BATCH (200)
  global-challenge.ts                   # Ensures "global" Challenge row exists
  invitations.ts                        # Clerk invitation dispatch & revocation helpers
  participation.ts                      # Per-challenge deactivation check helper
  team-requests.ts                      # Shared team request creation & transactional review
prisma/
  schema.prisma                         # Unified PostgreSQL schema (11 models, 5 enums)
  seed.ts                               # Idempotent seed script for departments, catalog, challenges, users
scripts/                                # Standalone DB/Clerk CLI utilities
middleware.ts                           # Clerk edge route protection (/, /sign-in, /sign-up, /join public)
next.config.ts                          # Legacy /admin/admin/* and /superadmin/* redirects
```

---

## Fall 2026 Highlights & Architecture

- **Role Separation & Security Hardening (PR #67, #99):** Regular `ADMIN` users can create/edit/archive challenges, manage departments/teams, and deactivate participants per challenge, while permanent structural deletions (`deleteChallenge`, `deleteDepartment`, `deleteTeam`, `deleteUserPermanent`, `deleteGlobalAction`, `deleteAdminTemplate`, `removeActionFromChallenge`) and role demotions require `SUPERADMIN`. `SUPERADMIN_EMAILS` matches **verified** Clerk email addresses only, and `unstable_rethrow` ensures demoted admins redirect cleanly to `/admin/unauthorized`.
- **One-Way Global Action Catalog (PR #65, #96):** Editing challenge actions updates `ChallengeAction.pointsOverride` and `ChallengeAction.titleOverride` without mutating `ActionCatalog`. Editing a global catalog action executes `pinInheritedValues` inside a Prisma transaction so active/past challenges retain the exact values participants already saw.
- **Central Time Lifecycle & 14-Day Grace Period (PR #70, #71, #76, #100):** Challenge dates, end cutoffs, and the 14-day post-challenge logging grace period evaluate in `America/Chicago` with DST-aware boundary math (`lib/challenge-logging.ts`). Completed/archived/past-grace challenges are hidden from the participant switcher (`lib/challenge-lifecycle.ts`, PR #98), and admins can edit or reopen archived annual challenges.
- **Evergreen & Challenge-Scoped Onboarding (PR #68, #102):** Public `/join` and `/join?code=&dept=` invite links pre-create `INVITED` user rows with pre-assigned departments and challenge enrollments, dispatch Clerk email invitations, and seamlessly link accounts on first sign-in.
- **Per-Challenge Participant Deactivation (PR #72):** Deactivation is scoped to `UserChallenge.deactivatedAt` rather than disabling the user's account, preserving historical team scores and other active challenges while blocking new action logs and team changes in the deactivated challenge.
- **Performance & Compliance Exports (PR #73, #96):** Telemetry queries omit large `Action.imageUrl` base64 blobs (`omit: { imageUrl: true }`), `React.cache(fetchCurrentUser)` deduplicates Clerk lookups per request, and `/api/export/csv` emits UTF-8 BOM, CRLF-terminated RFC-4180 CSVs with OWASP formula-injection neutralization.

---

## Getting Started

### 1. Clone & Install

```bash
git clone https://github.com/eyoelshim/EcoChallengeFall2026.git
cd EcoChallengeFall2026
npm install
```

> `npm install` automatically triggers `postinstall` (`prisma generate`).

### 2. Environment Configuration

```bash
cp .env.example .env.local
```

Configure the environment variables in `.env.local` (or Vercel Project Settings):

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | Neon PostgreSQL pooled connection string (`postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require`) |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes | Clerk publishable key from [Clerk Dashboard](https://dashboard.clerk.com) |
| `CLERK_SECRET_KEY` | Yes | Clerk secret key for server verification, metadata sync, and invitations |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Yes | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Yes | `/sign-up` |
| `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL` | Yes | `/dashboard` |
| `NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL` | Yes | `/dashboard` |
| `SUPERADMIN_EMAILS` | Recommended | Comma-separated verified emails always granted `SUPERADMIN` access |
| `JOIN_ALLOWED_EMAIL_DOMAINS` | Optional | Comma-separated email domain allow-list for `/join` (e.g. `stpaul.gov,minneapolismn.gov`); empty allows any domain |

### 3. Synchronize Database & Seed

```bash
npm run db:generate
npm run db:push
npm run db:seed
```

`npm run db:seed` runs `prisma/seed.ts` using idempotent upserts to populate 5 MPCA departments, 15 `ActionCatalog` actions, 3 challenges (`EM-S24`, `WR-S26`, `CW-F26`), 3 challenge templates, and 8 sample users across all roles.

### 4. Run, Lint & Build

```bash
npm run dev    # Starts Next.js dev server on http://localhost:3000
npm run lint   # Runs Next.js ESLint checks
npm run build  # Compiles production build & verifies TypeScript
```

Visit [http://localhost:3000](http://localhost:3000) for the participant app, [http://localhost:3000/join](http://localhost:3000/join) for the evergreen invite page, or [http://localhost:3000/admin](http://localhost:3000/admin) for the Administrative Management Console.

### 5. Sync Clerk Roles (Optional)

```bash
node scripts/sync-clerk-roles.js         # Dry run: previews Clerk -> Neon role changes
node scripts/sync-clerk-roles.js --apply # Writes detected role changes to Neon
```

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Starts Next.js development server on port 3000 |
| `npm run build` | Compiles optimized production build (`next build`) |
| `npm run start` | Launches production server (`next start`) |
| `npm run lint` | Runs Next.js ESLint validation (`next lint`) |
| `npm run db:generate` | Regenerates Prisma Client types |
| `npm run db:push` | Pushes Prisma schema changes to Neon PostgreSQL |
| `npm run db:migrate` | Runs Prisma development migrations |
| `npm run db:studio` | Opens Prisma Studio GUI |
| `npm run db:seed` | Seeds baseline MPCA data via `prisma/seed.ts` |

---

## Documentation Package (`docs/` & Guidelines)

All Fall 2026 CISC480-D02 Capstone deliverables are maintained in Markdown and PDF formats:

| Deliverable | Markdown Source | PDF Export |
|---|---|---|
| **Cover Letter** | [`docs/cover_letter.md`](docs/cover_letter.md) | [`docs/cover_letter.pdf`](docs/cover_letter.pdf) |
| **Final Project Report & SDLC Appendix** | [`docs/project_report.md`](docs/project_report.md) | [`docs/project_report.pdf`](docs/project_report.pdf) |
| **Product Requirements Document (PRD)** | [`docs/prd.md`](docs/prd.md) | [`docs/prd.pdf`](docs/prd.pdf) |
| **UX & Interface Design Specification** | [`docs/ux_design_spec.md`](docs/ux_design_spec.md) | [`docs/ux_design_spec.pdf`](docs/ux_design_spec.pdf) |
| **Technical Design Document (TDD)** | [`docs/technical_design_doc.md`](docs/technical_design_doc.md) | [`docs/technical_design_doc.pdf`](docs/technical_design_doc.pdf) |
| **Source Code Documentation** | [`code_guidelines.md`](code_guidelines.md) | [`docs/source_code_documentation.pdf`](docs/source_code_documentation.pdf) |
| **QA Activities Report & Defect Catalog** | [`docs/qa/qa_activities_report.md`](docs/qa/qa_activities_report.md) | [`docs/qa/qa_activities_report.pdf`](docs/qa/qa_activities_report.pdf) |
| **Participant Console QA Audit (Issue #80)** | [`docs/qa/participant_console_qa_audit.md`](docs/qa/participant_console_qa_audit.md) | — |
| **Architecture & UX Diagrams** | [`docs/diagrams/`](docs/diagrams/) | Core architecture & E-R `.png` diagrams in `docs/diagrams/approved/`; C4 L4 / UML Class, UML State Machine, UML Activity, Sequence & UX `.mmd`/`.puml` sources + `.png` renders in `docs/diagrams/rendered/` |
| **Academic Honesty Statement** | [`HONESTY.md`](HONESTY.md) | — |

> **Anonymization & Sharing Note:** Formal grading copies include full author names on title pages per CISC480 §4.1. Prior to external public redistribution, author names may be replaced with `"CISC480-D02 Fall 2026 Team 02"` in document metadata headers. Historical Spring 2026 LaTeX archives are retained under `report/` for reference only.

---

## Team

### Fall 2026 Capstone Team (CISC480-D02)
- **Uyen Thy Duong**
- **Eyoel Woldehawariat**
- **Ebin Thomas**
- **Anna Mary Southern**

### Prior Contributors (Spring 2026 Baseline & CISC489 HCI Design)
- Oli Gurmessa, Hadi Shaar, Naisha Srivastav, Nathanael Agbemadon (Spring 2026 CISC480)
- University of St. Thomas CISC489 HCI Design Team
