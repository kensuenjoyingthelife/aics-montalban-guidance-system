# Student Portal ↔ Guidance Desktop — integration rules

For: whoever builds the **student web / mobile portal** in this same repository.
The desktop app (Guidance Office) is built in parallel. Follow these rules so both work together.

> ## ⚠ UPDATE 2026-12-02: read this before you change the portal (commit 60721dd)
>
> The desktop side changed **portal files** in a security fix that the user asked for. Please pull before you edit, and do not revert these changes:
> `StudentAuthGate.tsx`, `StudentDashboard.tsx`, `studentAuthService.ts`, `App.tsx`, `staffAuth.ts`, plus the new `src/services/portalApi.ts`.
>
> **1. The portal can no longer use tables with the anon key.** The database refuses (401) any direct `/rest/v1/` read or write on `students`, `portal_accounts`, `student_concerns`, `concern_messages` and `chat_typing`.
>
> **2. Everything goes through `src/services/portalApi.ts`,** using the student's **session token**. That token is `user.sessionToken`, which Sign In, PIN unlock and Create Account return.
>
> | Need | Use |
> |---|---|
> | Create Account picker (max 20, unregistered only) | `pickStudents(grade, query)` |
> | Create Account save | `registerStudentPortalAccount()` (calls RPC `portal_register`) |
> | PIN unlock | `verifyStudentQuickPin()` (RPC `portal_pin_login`; 5 wrong = 15 min lock) |
> | My reports | `portal.fetchMyConcerns(token)` |
> | Send a report | `portal.addConcern(token, payload)`. The server forces `status = 'Pending'` and the student's own number. |
> | Chat | `portal.fetchMessages / sendMessage / fetchChatState / markChatSeen / setChatTyping(token, ...)` |
> | "Who was involved" search (max 8) | `portal.findStudents(token, query)` |
>
> **3. Expired session:** when a function answers `session`, `portalApi` raises `PORTAL_SESSION_EVENT`. The dashboard then signs the student out and the Sign In screen explains why.
>
> **4. Never add a password, token or test login to the code.** The `?qa=staff` auto sign-in with a hard-coded staff password (commit 7409000) let anyone on the internet sign in as Guidance staff. It is removed and the password is rotated. `?qa=staff` and `?qa=student` now work only on the dev server (`import.meta.env.DEV`).
>
> **5. Student numbers** in the masterlist have a dash (`25-0001`). Sign In works with or without the dash.
>
> **6. After merging:** redeploy Vercel and build a new APK. The old builds can no longer sign in or send reports.
>
> Database files: `supabase/security-b3-portal.sql`, `supabase/security-qa-fixes-2026-12-02.sql`. Each has a `-rollback` version, used only if something breaks.

## 1. Which files belong to whom

| Owner | Files |
|---|---|
| **Portal** | `src/pages/StudentAuthGate.tsx`, `src/pages/StudentDashboard.tsx`, `src/services/studentAuthService.ts`, `src/services/devicePerformance.ts`, new `src/portal/**` files |
| **Desktop** (do not edit) | `src/pages/DashboardPage.tsx`, `Stage3CasesHub.tsx`, `ParentsHub.tsx`, `ConcernsHub.tsx`, `ReferralQueue.tsx`, `AuditTrail.tsx`, `ReportsHub.tsx`, `SettingsPage.tsx`, `LoginGate.tsx`, `src/components/cases/**`, `src/components/students/**`, `src/services/appConfig.ts`, `concernsDb.ts`, `referralsDb.ts`, `auditDb.ts`, `reportStats.ts`, `printForms.ts`, `scheduling.ts`, `parentComms.ts`, `server/**`, `scripts/*.sql` |
| **Shared** (small, careful edits only; never reformat the whole file) | `src/App.tsx`, `src/index.css`, `src/context/*`, `src/services/supabaseClient.ts` |

Never run code formatters on the whole repo.

**Git: never undo the desktop's work.** Both tools edit this folder at the same time, and desktop changes are often not committed yet.
- Do **not** run `git checkout -- <file>`, `git restore`, `git reset --hard`, `git stash`, or `git clean` on files you do not own (or on the whole repo). On 2026-11-12 22:31 this erased desktop work in `DashboardPage.tsx` and `stage3MockData.ts`.
- Commit only your own files: `git add <your files>`, never `git add -A` / `git commit -a` when desktop files show as changed.
- If a desktop file blocks you, leave it and tell the user.

## 2. The tables a concern lands in (reference only)

Since 2026-12-02 the portal does **not** write these tables directly. It sends the fields below through `portal.addConcern(token, ...)`, and the server saves them.

### `student_concerns`: one row per concern
| column | value from the portal |
|---|---|
| `referral_code` | unique, e.g. `CON-<time-base36>` |
| `student_name`, `grade_section`, `student_number` | from the signed-in student |
| `account_id` | `portal_accounts.id` of the student |
| `submitted_by` | `'Student portal'` |
| `category` **and** `concern_type` | type of concern (same text in both) |
| `summary_en`, `summary_tl` | first 160 letters of what happened |
| `what_happened`, `happened_when`, `happened_where`, `who_involved`, `witnesses` | the guided statement |
| `is_urgent` (bool), `urgency` (`'Urgent'` / `'Normal'`) | "Happening now" toggle |
| `is_confidential` (bool) | Normal / Confidential toggle |
| `truthful` (bool) | Statement of truthfulness (required = true) |
| `status` | always `'Pending'` when sent |

The office sets `status` to `'Approved'` or `'Rejected'` (with `reject_reason`, which the student may see), and sets `chat_status` to `'None'`, `'Open'` or `'Closed'`.

### `concern_messages`: the chat (only when `chat_status = 'Open'`)
`concern_id` (bigint → `student_concerns.id`), `sender` = `'student'` (office messages are `'office'`, shown as "Guidance Office"), `body` (1–2000 letters). Messages cannot be edited or deleted.

### `portal_accounts`: student accounts
`student_number`, `full_name`, `email`, `status` (`'Active'` / `'Deactivated'`). A deactivated account must not be able to sign in or send concerns. The office blocks fake accounts from the desktop app.

## 3. Rules from the manuscript (must hold in the portal)
- A student **never** sees case records, offenses, other students or any office data. Show only **their own** concerns, status and chat.
- No anonymous reports (confidential is allowed). No chat before the office approves the concern.
- No emergency alarm; "Happening now" only marks the concern as urgent.
- **Security before going live:** turn on Row Level Security so a student can read and write only their own `student_concerns`, `concern_messages` and `portal_accounts` rows. Today the anon key can read every table, and the office data must not be reachable from a student device.

- **Storage privacy (fix now):** the `student-ids` bucket is **public**, so anyone with a link can open a student's ID or selfie. Make it **private** (`public = false`) and show the photos only through short-lived **signed URLs**, the way the desktop's `case-evidence` bucket does (`src/services/evidenceDb.ts` → `signedEvidenceUrl`). Delete the photos after the number of days in Settings › Backup & retention (`app_settings.retention.idImageDays`).

## 4. Running both apps
- Desktop app: in Tauri, or in the browser with `?mode=staff`.
- Student portal: default web route.
- Do not change table columns that the desktop uses. Add new columns instead, and tell the desktop side.
