# PRIMA Website 2.0 - Build Progress

Stack: Next.js 16 (App Router, Turbopack) + TypeScript + Tailwind v4 + next-intl v4 + Supabase (Postgres, Auth, Storage) + @react-pdf/renderer. Feature-based clean architecture: thin routes in `src/app/`, feature modules in `src/features/`, shared infrastructure in `src/lib/`, shared UI in `src/components/`. See README.md for setup and deployment.

## Slice 1: Scaffold + branded public shell + home page (DONE)

- Scaffolded with create-next-app (TS, Tailwind v4, ESLint, src dir). Deps: next-intl, @supabase/supabase-js, @supabase/ssr, @react-pdf/renderer, zod, lucide-react (pg + tsx as dev deps).
- Brand theme in `src/app/globals.css` from the PRIMA logo: green #018F55, dark green #00492B, bright green #5CB531, navy #1E2A54. Fonts: Public Sans + Source Serif 4 (stat numerals), latin-ext for FR/ES.
- i18n: en/fr/es with `localePrefix: always`, UI chrome in `messages/*.json`, Next 16 `src/proxy.ts` (middleware renamed to proxy in Next 16).
- Motion/UX layer: branded session preloader, per-page loaders with localized notes, liquid-glass header with scroll progress, scroll reveals, animated counters, living aurora/grid backgrounds; `prefers-reduced-motion` respected.
- Home page: hero, stat bar, who-we-are excerpt, credential clusters, certifications strip (incl. Cyber Security License), practice areas grid, industries strip, regional teaser, Kroll-style clients stats grid, standards excerpt, CTA band.

Verified: build clean; /en /fr /es serve localized content; unknown paths return real HTTP 404 (fixed a soft-404 caused by a locale-level loading boundary; per-page loading files are used instead).

## Slice 2: Supabase schema + all public pages from DB (DONE)

- Migration `0001_init.sql`: profiles (+ auth trigger, SECURITY DEFINER `is_admin()`), content_blocks, services, industries, offices, page_seo, site_settings, contact_submissions, RLS on everything, `public-media` bucket with admin-only writes.
- `scripts/db-migrate.mjs` (plain SQL runner over the Supabase Postgres pooler, tracked in `_migrations`) and `scripts/seed.ts` (idempotent upserts from the bundled trilingual content).
- All public pages built: who-we-are (+mission/vision+FAQ), practice-areas index + 6 detail pages (SSG, `dynamicParams=false`), industries (anchored sections + cross-links), regional-coverage, our-standards, training, contact, data-protection-policy.

Verified: 22 blocks + 6 services + 6 industries + 3 offices + 9 SEO rows seeded; anon can read content but inserts are denied by RLS; all routes serve 200 in all 3 locales.

## Slice 3: SEO layer (DONE)

- Per-page `generateMetadata` from the CMS (`page_seo` / service `t`): titles, descriptions, canonical, hreflang alternates (en/fr/es + x-default), OG/Twitter cards.
- JSON-LD: Organization (site-wide), ProfessionalService x3 offices (contact), Service + BreadcrumbList (practice areas), FAQPage (who-we-are).
- Hand-built `sitemap.ts` with per-locale alternates, `robots.ts` (disallow /admin /portal /login /api), per-locale branded OG image via ImageResponse, 301 redirects from all old .html URLs.

Verified via curl: canonical/hreflang/OG tags present per locale; JSON-LD types render; sitemap + robots correct.

## Slice 4: Contact form (DONE)

- `features/contact`: zod schema, server action (honeypot + 3s time gate + anon-key insert so RLS applies), localized client form with per-field errors and success state.

Verified end-to-end: real form POST through the server action landed in `contact_submissions`; anon key cannot read submissions back.

## Slice 5: Auth + roles + admin shell (DONE)

- `lib/supabase`: public/server/admin clients. `src/proxy.ts` refreshes the Supabase session and gates /admin + /portal (redirect to /login), while next-intl handles public routes.
- `features/auth`: `requireRole()` server gate, login/logout/set-password actions, login page; `/auth/confirm` route for invite/recovery links.
- Workspace shell with desktop sidebar and a mobile/tablet bottom button navbar (glass style). Admin dashboard with live counts; `/admin/users` with role management (self-demotion blocked) and email invitations.
- `scripts/create-admin.ts` bootstraps the first admin (`asuleiman2810@gmail.com` created, initial password set, should be changed at `/portal/password`).

Verified: unauthenticated /admin and /portal redirect to /login; admin login lands on /admin; employee login lands on /portal and is bounced from /admin.

## Slice 6: Admin CMS + media + inbox (DONE)

- `features/cms`: generic recursive JSON editor (strings, arrays, nested objects, add/remove list items; shape cannot be broken), per-locale EN/FR/ES tabs, save actions with `revalidatePath` so edits go live immediately.
- Editors for page content blocks, practice areas, industries, offices (incl. phones/emails), page SEO, and site settings.
- Media library on Supabase Storage (upload with type/size validation, delete, copy public URL) and the enquiry inbox (read/archive, reply-by-email).

Verified end-to-end: edited the home hero through the real admin form action, saw it live on /en within seconds, FR content untouched, then reverted. Media bucket upload + public URL confirmed.

## Slices 7 + 8: Ops portal, approvals, PDFs (DONE)

- Migration `0002_ops.sql`: ops_documents (5 types, jsonb payload), ops_events audit trail, per-type-per-year doc numbering (`PRIMA-HC-2026-0001`) via SECURITY DEFINER function + trigger, owner/admin RLS, private `ops-pdfs` bucket.
- `features/ops`: config-driven forms (fields + dynamic line items with live totals) validated by per-type zod schemas; portal list/detail with status timeline; admin queue with status tabs and approve/reject (comment required on reject).
- Approval renders a branded PDF (@react-pdf/renderer, Node runtime): portrait templates with logo header, navy item tables, computed totals, approval box; landscape bordered certificate for honours. Stored privately, downloaded via 60-second signed URLs with owner/admin checks.

Verified end-to-end: all 5 document types submitted through the real forms as an employee; admin approved 4 and rejected 1 with a comment; statuses, doc numbers, and the full event trail correct; PDFs opened and visually checked (invoice totals correct: USD 2,300.00); direct public URL to the bucket fails (400) while signed URLs work; anon key sees zero ops rows. Test data cleaned up afterwards.

## Slice 9: Polish + release readiness (DONE)

- ESLint clean with `--max-warnings=0` (fixed unused imports, set-state-in-effect patterns, impure render call, PDF alt-text false positive).
- Em-dash release gate: zero occurrences in the repo and in all DB content.
- PDF logo sizing fixed (square logo rendered properly in header and certificate).
- README.md with architecture, setup, scripts, and the exact Vercel + Supabase auth deployment steps.
- `.gitattributes` (LF), `.env.example`, test artifacts removed from the database (only the admin profile remains).

## Phase 2 (2026-07-17): User CRUD, media enrichment, offline-first (DONE)

### Slice A: User management CRUD

- Admin can now, per user row in /admin/users: change role (existing), send a password reset email (branded recovery template via custom SMTP), and delete the user (confirm dialog warns that their documents go too; self-deletion blocked server-side, matching the existing self-demotion guard).
- Verified end-to-end through the real UI form actions: reset accepted with success message; deleted user removed from the list and from Supabase Auth.

### Slice B: Media pipeline to Supabase Storage

- Migration `0003_media.sql`: `content_blocks.image_path`.
- `scripts/upload-media.ts` (`npm run media:upload`): optimizes with sharp (resize, webp q80) and uploads 15 curated assets to `public-media/site/`:
  - 5 authentic old-site photos (office sign, reception, PRIMA training session, seminar audience, GDCA cyber policy handover); the old binoculars/magnifying-glass shots were excluded per the brand direction.
  - 10 curated Unsplash images (corporate towers, analysts, formal boardroom, Johannesburg skyline, document review, data intelligence, forensic lab, insurance claims, handshake), each candidate-chained, size-validated, and visually reviewed via contact sheets before acceptance.
- `src/lib/media.ts` (path or URL passthrough) + `MediaImage` component.

### Slices C + D: Media-rich site, loading effects, offline-first

- `getBlock` now returns `{ t, imagePath }`; every page passes images through. Seeded assignments: home hero (corporate towers, ken burns + navy gradient), home who-we-are (office sign with floating stat badge), regional teaser (African skyline), page banners for who-we-are/practice-areas/industries/regional/standards/training/contact, per-service images on cards and detail heros, standards side image (cyber policy handover), regional side image (seminar audience).
- `MediaImage`: shimmer skeleton while loading, blur + scale + fade reveal on load, optional slow ken burns for banners and hover zoom on cards; reduced motion respected. All images served from Supabase Storage through next/image optimization (verified 200 via /_next/image).
- CMS: every block editor and the service editor expose the image field (media library path or URL); save revalidates instantly. Verified end-to-end by swapping the home hero image through the real admin form and reverting.
- Offline-first: `public/sw.js` (cache-first for /_next/static, /_next/image, Supabase media, fonts; stale-while-revalidate for public pages; /admin, /portal, /login, /auth, /api never cached), registered in both layouts (production only), plus a PWA manifest (`/manifest.webmanifest`) with brand colors.

Verified: build + ESLint clean, em-dash gate 0 in repo and DB, all pages render Supabase-hosted media in all locales, optimized image endpoint 200, sw.js + manifest served, user CRUD and CMS image editing tested through real form actions.

## Phase 3 (2026-07-17): Animated confirmation dialogs (DONE)

- `src/components/ConfirmDialog.tsx`: promise-based `ConfirmProvider` + `useConfirm()` with an animated glass panel (blurred navy backdrop, spring entrance, tone-colored accent bar, pulsing icon ring, hover-lift buttons), danger and brand tones, ESC/backdrop dismissal, focus on the confirm button; exit animation on close.
- `ConfirmButton`: drop-in submit button for server-action forms; on confirm it re-submits the form with itself as submitter so name/value pairs (e.g. decision=approved) are preserved. Without JavaScript the form still submits natively.
- Wired everywhere a decision deserves a pause: delete user, send password reset, change role, delete media file, archive enquiry, and ops approve (PDF generation is final) / reject (comment surfaced to submitter). Provider mounted in the internal layout.

Verified: build + ESLint clean; user reset/delete e2e re-run green against the new markup; all admin pages 200.

## Phase 4 (2026-07-17): Auth link flow fix, profile page, TOTP MFA (DONE)

- Email links fixed end-to-end: all templates now link to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=...` so verification happens server-side and the session lands in cookies (no more tokens stranded in the URL hash). The confirm route honors a sanitized `next` path and sends invite/recovery users to `/portal/profile`. A client-side `AuthHashHandler` also adopts legacy hash-token links as a safety net, and expired/invalid links land on `/login` with a friendly message.
- `/portal/profile` (linked from both portal and admin navs): edit full name (synced to auth metadata + profiles), change email (confirmation sent to the new inbox via the email-change template), change password, and manage TOTP two-factor authentication (QR + manual key enrollment, code verification, animated-dialog-confirmed disable).
- MFA enforced, not decorative: login detours to `/login/mfa` when a verified authenticator exists, `requireRole` blocks AAL1 sessions from the entire workspace, and the challenge page verifies codes server-side.

Verified end-to-end with a scripted authenticator (RFC 6238 TOTP in the test): invite token_hash link -> session -> profile 200; password set + profile update through the real forms (DB checked); factor enrolled and verified with computed codes; login redirected to the MFA page; /portal blocked at AAL1; code verify -> AAL2 -> portal 200; bogus link -> friendly expired message. Build + ESLint clean.

## Phase 5 (2026-07-17): Approval chain, admin CRUD, staff profiles, support, notifications (DONE)

### Sequential approval workflow (HR -> Manager -> CEO)

- New roles hr, manager, and ceo (invitable and assignable). Every document now requires all three sign-offs in order; any rejection is final and carries a mandatory comment. `ops_approvals` stores the formal trail (unique per stage), `ops_events` the chronology.
- Approvers get a dedicated Approvals area in the portal (queue with "Your turn" badges + detail with a three-step animated trail); admins see the same trail, stage progress in the queue, and can cover any stage. Stage gating is enforced server-side (verified by replaying another stage's form).
- The final CEO sign-off generates the official PDF listing all three signatories with dates (visually verified).

### Admin document CRUD

- Create (via portal forms), Read (queue/detail), Update (edit page reusing the config-driven form, only while in review, logged as "edited" in history, submitter notified), Delete (confirm dialog, removes PDF from storage, submitter notified).

### Staff profiles

- Identity information (admin-only): first/last name, job title, division, start of employment, contract/temporary flag, business line, plus workspace role; edited in a full staff record editor at /admin/users/[id] (self role-change blocked).
- Contact information (self-service): professional photo (JPG/PNG/WEBP max 8 MB, normalized to 512px webp in the private avatars pipeline), direct line, WhatsApp, alternative email, and the sign-in email (verified change). Locked identity fields are shown read-only with a pointer to support.
- Avatars render in the workspace shell, users list, user editor, and ticket threads.

### Support ticketing

- Tickets (PRIMA-TK-YYYY-NNNN) with categories (profile change, IT support, access request, other), threaded replies with avatars, and admin status management (open, in progress on first admin reply, resolved, closed). RLS: owners and admins only (verified).

### Notifications (in-app + email)

- `notifications` table + animated bell with unread badge in the workspace shell (60s polling, mark-read, deep links). Branded HTML emails sent best-effort via SMTP (env-configured; a mail outage never breaks an action).
- Wired everywhere: submission (HR + admins), each stage sign-off (submitter + next stage), final approval/rejection (submitter), admin edit/delete (submitter), role and staff record changes (user), ticket lifecycle (both sides), and public contact enquiries (admins).

Verified: 24-check e2e suite passed against the production build (full chain incl. PDF signatories, gating, rejection, CRUD, staff record, photo upload served from storage, ticket lifecycle, notification delivery, RLS). Build + ESLint clean; em-dash gate 0; test data cleaned up afterwards.

## Phase 6 (2026-07-17): Dynamic roles, configurable approval chain, Supabase SMTP sender (DONE)

- Notification emails now send through the same SMTP account configured in Supabase (noreply@primaddc.com); set SMTP_PASS in the environment to the password used in the Supabase dashboard. In-app notifications are unaffected either way.
- Roles are database-driven (`roles` table, FK from profiles): admins create, rename, and delete roles at /admin/roles (built-in admin/employee/client protected; deletion blocked while members hold the role). Every role dropdown (invite, quick change, staff editor) is fed from the table, with server-side validation.
- The sequential approval chain is admin-configurable on the same page: choose which roles must sign off and in what order (add, remove with a minimum of one stage, move up/down). The whole flow (queues, trails, gating, notifications, PDF signatories, is_approver RLS) follows the configured chain; historical sign-offs remain visible even after a stage is removed.

Verified end-to-end: created a Finance role via the UI, inserted it after HR (hr, finance, manager, ceo), walked a document through all four stages through the real forms (PDF issued with four signatories), confirmed delete-guard and rename, then restored the canonical chain. Build + ESLint clean.

## Phase 6b (2026-07-17): Notification emails via Supabase Edge Function (DONE)

- New `supabase/functions/send-email` Edge Function performs the SMTP send from Supabase infrastructure (denomailer), gated by the service role key; `notify()` now delivers by HTTPS call to it, keeping all SMTP off Vercel. Direct SMTP remains only as a local-dev fallback, and a mail failure never breaks an action.
- Verified: build/lint clean; a real contact submission logged the expected function 404 (not yet deployed), still returned success, and created the in-app notification. Deploy + secrets commands documented in README (needs the account owner's Supabase access token).

## Phase 6c (2026-07-17): Notification bell UX fix (DONE)

- Desktop: the bell moved from the bottom of the sidebar (where its dropdown opened off-screen) to an always-visible floating glass pill at the top right; the panel opens downward and fully on-screen.
- Mobile/tablet: the panel is now a fixed sheet under the top bar (no more clipping on narrow viewports), with viewport-aware height, larger touch target, ESC to close, and aria-expanded state.

## Phase 7 (2026-07-17): Configurable request submission permissions (DONE)

- `roles.can_submit` controls which roles may create requests/documents: every role except admin by default, and newly created roles are allowed automatically. Admins toggle it per role on /admin/roles (Allow/Revoke submission with status badge).
- Enforced at three levels: UI (New Request nav, buttons, and /portal/new pages hide or redirect), server action (clear error), and database RLS (inserts from revoked roles are refused outright).

Verified by a 10-check e2e suite through the real UI: defaults correct (admin excluded), employee submitted, admin revoked via the dashboard toggle, UI gates engaged, direct database insert blocked by RLS, re-allow restored submission, and a newly created role defaulted to allowed. Build + ESLint clean.

## Phase 8 (2026-07-17): Per-request-type permissions (submit & approve) (DONE)

- `role_permissions(role, doc_type, can_submit, can_approve)` replaces the single global submit flag. For every role, an admin sets which of the five request types it may submit and which it may approve, independently: one, several, or all. Seeded to preserve prior behavior (all roles except admin submit all types; hr/manager/ceo approve all types). New roles/types default sensibly.
- Admin dashboard (/admin/roles) now shows a per-role permission matrix (Submit chips + Approve chips per request type). Granting an approve permission auto-adds the role to the ordered approval chain; removing the last one drops it. Chain order is still reorderable.
- The sequential chain is now per request type: for a given document, only the roles that approve that type take part, in the configured order, and the last of them issues the PDF. So an admin can, e.g., make leave forms need HR + Manager while fund requests need HR + Manager + CEO.
- Enforced at three levels: UI (new-request list, buttons, and pages hide/redirect per type; approval queues only show types you approve), server actions (submit and sign-off validate the type), and database RLS (can_submit_doc() blocks inserts of disallowed types).

Verified by a 12-check e2e suite through the real UI: defaults, restricting a role to one submit type (UI + action + RLS all blocked the rest), a per-type chain that skipped CEO for leave forms while fund requests still required CEO, approval-queue filtering by type, and re-granting. Build + ESLint clean; em-dash gate 0; roles reset to baseline and test users removed.

## Phase 9 (2026-07-17): Capability-based feature delegation (DONE)

- `role_capabilities(role, capability)` + `has_capability()` let an admin delegate management features to any role. Seven capabilities: manage_content, manage_media, manage_inbox, manage_documents, manage_support, manage_users, manage_roles. Admin implicitly holds all; default for other roles is none (unchanged behavior).
- Assigned from the admin Roles page via a per-role capability matrix (chips). Enforced at three levels: the admin layout admits any role with at least one capability and filters the nav to it; every admin page calls requireCapability(); every management server action is gated; and RLS policies were repointed from is_admin() to has_capability(...) so direct DB access honors the same rule.

Verified by a 13-check e2e suite: a custom role with no capabilities is denied the whole admin area; granting manage_content via the real UI opened Content only (Users/Media stayed denied, nav filtered); RLS let that role edit content but not read enquiries; swapping capabilities flipped access accordingly; admin still reached every section. Build + ESLint clean; em-dash gate 0; test artifacts removed.

## Phase 10 (2026-07-19): CEO feedback round (DONE)

Nine issues from the CEO's review (WhatsApp screenshots + resource templates), fixed end-to-end in vertical slices:

1. Public content: home stats corrected to 7+ Years and 3,120+ Cases (all 3 locales + clients grid); insurance practice area renamed "Insurance Sector Solutions" to "Insurance Claims Investigations" (en/fr/es titles, shortTitles, seo); seminar photo moved off Regional Coverage (now office reception) onto the Training hero. `blocks.ts`, `services.ts`, seeded live.
2. Practice area pages: `ServiceContent` extended with optional template sections (challenges, whoWeServe, methodology, deliverables, caseExperience, whyPrima); the `practice-areas/[slug]` page renders them in the master-template order with a related-practice-areas strip. All six areas filled out trilingually from the PA2/PA4 templates, the PA3 chat hero ("Forensic Intelligence & Examination Services", "Transforming evidence into intelligence"), and the master template. Standardized 7-step methodology sitewide. New `service` message namespace for section headings.
3. Honour Certificate reworked from a recognition-award form to the expenditure declaration it actually is (matching the example PDF): purpose/case, date, currency, itemized "no receipt obtainable" expenditure table + total. PDF is now the standard branded portrait page with the certifying declaration ("I, {name}, certify that the following expenditure(s) ... for which no receipt(s) was (were) obtainable") and a Prepared by / Approved by block. Landscape award certificate removed. `ops/config.ts`, `pdf/templates.tsx`.
4. Approval flows: migration `0010_approval_flows.sql` adds Finance and Operations roles; default chains are Leave -> HR, Manager, CEO and money types (honour certificate, fund request, expense, invoice) -> Finance, Manager, CEO (no longer everything via HR). Operations stays out of the chain until granted approvals. The `ceo` role gains `manage_roles` + `manage_documents` so the CEO configures flows himself.
5. Mobile admin access: the portal nav now appends an "Admin" entry for any user holding at least one capability, so administration (Roles included) is reachable from the phone bottom navbar, not only desktop. `portal/layout.tsx`.
6. Owner editing: `editOwnDocument` server action lets a submitter edit a request until final approval; any sign-offs already given are cleared (chain restarts, logged in history, approvers re-notified). New owner-only `portal/[id]/edit` page and an Edit button on the document detail. `ops/actions.ts`, `OpsForm.tsx`.
7. PDF export any time: `getPdfUrl` renders an on-demand, clearly marked "Preliminary copy" PDF (pending stages listed) when a document is not yet approved, stored as a `-preview.pdf`; approved documents still serve the official stored PDF. Download button surfaced on all document detail pages regardless of status. Deletion cleans up the preview copy too.
8. Mobile polish: the approvals, my-documents, and admin ops queues now render responsive card lists below `sm` and the table above it (no more cut-off columns on phones). ApprovalTrail wording "Pending earlier stages" replaced with "In queue: signs after the stages before it".

Verified: `npm run lint` + `npm run build` clean; em-dash release grep = 0; migration 0010 applied to live DB (chain hr/finance/manager/ceo, money-type approvers = finance/manager/ceo, leave approvers = hr/manager/ceo, ceo holds manage_roles + manage_documents); seed re-applied (all six services carry the new sections, stats 7+/3,120+, insurance renamed); TypeScript strict clean throughout.

Note: honour-certificate documents submitted before this change hold the old recognition-award payload and will render empty fields; they are test data only and can be deleted from the admin queue.

## Phase 11 (2026-07-20): Practice-area imagery + carousels (DONE)

Each practice-area page now carries a short hero message and a supporting-image carousel, using authentic PRIMA photos plus curated stock.

1. Data model: `ServiceContent` gains optional, localized `heroMessage` and `gallery` (`{path, caption}[]`), both living in the existing `t` jsonb, so no migration, query, or seed-shape change was needed. `src/features/content/types.ts`.
2. Carousel: new `src/components/ImageCarousel.tsx` (client). Native scroll-snap track (touch and trackpad drag), prev/next arrows, dot indicators synced to scroll, keyboard arrows, auto-advance that pauses on hover/focus and is disabled under `prefers-reduced-motion`. Accessible (`aria-roledescription="carousel"`, labelled controls, `aria-live` status). Reuses `MediaImage`; styled off the brand tokens.
3. Page render: `practice-areas/[slug]` shows `heroMessage` as the prominent hero line with the existing tagline beneath and the long copy still in the body; a new "Our work in focus" section renders the carousel when a gallery is present. New `service.gallery` message key (en/fr/es).
4. Images: `scripts/upload-media.ts` extended to upload the 6 real PRIMA photos from `files/Media/` (field-forensic x2, prima-boardroom x2, prima-hallway, prima-sign) and 3 curated stock gaps (vehicle-inspection, cargo-inspection, country-risk), all as `site/*.webp`. Existing local-source reads are guarded with `existsSync`. A 4th stock candidate (property-inspection) was fetched, visually rejected as a mismatch (architect drawing, not an inspection), and deleted; the commercial-property slot uses the vetted `corporate-building` instead.
5. Content: all six practice areas get a trilingual `heroMessage` (PA1 to PA4 from the brief; PA5/PA6 concise on-brand lines) and a 6-image `gallery` with localized captions drawn from the brief's categories. Insurance imagery centers on inspection, not incidents (no burning buildings, accidents, or blood); OSINT/forensic avoid the hoodie/matrix/mask cliches. PA1 hero swapped to `boardroom-meeting` to match its brief. Site-wide authentic swaps: who-we-are -> prima-boardroom-1, home who-we-are -> prima-sign, contact -> prima-hallway. `services.ts`, `blocks.ts`.

Verified: `npm run lint` + `npm run build` (73/73 pages) clean; TypeScript strict clean; em-dash grep = 0. Every referenced image (heroes + galleries + blocks) confirmed present in the `public-media` bucket (0 missing). Dev-server curl of all 6 practice pages x 3 locales showed the hero message, the carousel (role + 6 dots), all 6 gallery image URLs, and captions (in both the visible band and the img alt). The 3 new stock images were visually reviewed before use; all 6 real PRIMA photos confirmed referenced and rendering (who-we-are, home, contact, forensic, investigations, insurance).

## Phase 12 (2026-07-20): Petty Cash Request document type (DONE)

Added a sixth internal request type, "Petty Cash Request", wired end to end. The ops system is config-driven, so the change was small and surgical:

- Config (`ops/config.ts`): added `petty_cash` to `DOC_TYPES`, a `DOC_CONFIG.petty_cash` entry (itemized: purpose, currency, optional notes, items of description + amount with an auto-total, icon Coins), and extended `documentTotal` to sum its items.
- Migration `0012_petty_cash.sql`: extended the `ops_documents` and `role_permissions` doc_type CHECK constraints; added the `PC` code to `next_doc_number` (PRIMA-PC-YYYY-NNNN); seeded `role_permissions` so every internal role may submit (external client stays invoice-only) and Finance, Manager, and CEO approve. Those three already sit in `approval_stages`, so the chain resolves to Finance -> Manager -> CEO.
- Enum (`roles/actions.ts`): added `petty_cash` to `DOC_TYPE_KEYS` so the admin Roles matrix can toggle its submit/approve permissions.
- PDF (`pdf/templates.tsx`): added the "Petty Cash Request" title and an itemized body (items table + total + notes), modeled on the expense/honour bodies.
- Icon (`portal/new/page.tsx`): added `Coins` to the local icon map so the new tile shows a proper icon.
- Everything else (submission form, detail view, admin queue, approvals, doc numbering) is picked up automatically from `DOC_CONFIG`/`DOC_TYPES`/`role_permissions`.

Verified: migration applied to the live DB; `next_doc_number('petty_cash')` returns PRIMA-PC-2026-0001; permissions matrix correct (submit for all internal roles, approve for finance/manager/ceo); chain resolves finance -> manager -> ceo. TypeScript strict, ESLint, and `npm run build` (73/73) clean; em-dash grep 0. RLS write path exercised with a throwaway authenticated user: an employee submitted a real PRIMA-PC-2026-0001 document, a client was correctly denied by `can_submit_doc`, and the test data was removed. The branded PDF renders (valid 86 KB PDF). The doc-number counter was reset after tests so the first real petty cash is 0001.

## Phase 13 (2026-08-07): Resend invitation (DONE)

Admins can now resend a pending invitation from /admin/users. The users page marks anyone whose email is not yet confirmed with a "pending" badge and, for those rows, shows a "Resend invite" action in place of "Reset password". The `resendInvite` server action (gated by `manage_users`) re-calls `inviteUserByEmail`, which issues a fresh link and email for a still-pending user through the configured SMTP and branded template; an already-accepted user is reported back with a hint to use Reset password instead. Pending status comes from `auth.admin.listUsers()` (`email_confirmed_at` null). `users/actions.ts`, `users/UserRowActions.tsx`, `admin/users/page.tsx`.

Verified: tsc, ESLint, and build (73/73) clean; em-dash grep 0. Runtime-tested against the live project with throwaway users: resend to a pending user issues a fresh invite; resend to a confirmed user returns the friendly "already accepted" message with nothing sent; test users removed.

## Phase 14 (2026-08-08): Restore branded email templates + fix broken invite (DONE)

Invites were failing with `link-expired` (landing on `/login?error=link-expired#access_token=...`) and all Supabase email templates had reverted to defaults. One root cause: the default invite template uses `{{ .ConfirmationURL }}` (implicit hash flow), but `src/app/(internal)/auth/confirm/route.ts` only handles the custom `?token_hash=...&type=...` flow, so the link dead-ended.

- New `scripts/apply-email-templates.mjs` + `npm run email:templates`: uploads the six branded templates in `supabase/email-templates/` (invite, confirmation, recovery, magic-link, email-change, reauthentication) with branded subjects to the live project via the Management API `config/auth`, then re-reads and asserts the invite links to `/auth/confirm?token_hash=...`. Idempotent, so a future reset is a one-command fix; the repo templates stay the source of truth. Ran it: all six now `custom=true`.
- Resilience: mounted the existing `<AuthHashHandler />` in `src/app/(internal)/layout.tsx`. It is a no-op unless the URL hash carries `access_token`, so if a default implicit-flow link is ever used again, the tokens landing on `/login` are adopted into a session and the user is forwarded to `/portal/profile` instead of dead-ending.

Verified: `npm run email:templates` confirms all six templates custom with branded subjects and the invite pointing at `/auth/confirm?token_hash=...`; a throwaway `generateLink({type:'invite'})` + `verifyOtp({token_hash, type:'invite'})` returns a session (exactly what `/auth/confirm` does); tsc, ESLint, build (73/73) clean; em-dash grep 0. The previously-sent invite used the default template and is dead; resend it from /admin/users after this deploy.

## Phase 15 (2026-08-08): Leave/Excuse Duty overhaul + Ghana/Rwanda branches + staff data (DONE)

A large HR upgrade to the ops portal, in five slices.

1. Staff branch + entitlement: migration `0013` adds `profiles.branch` (ghana/rwanda) and `leave_entitlement` (15/18/21/30, default 15). `StaffProfile`/`SessionProfile` carry them; `AdminUserForm` + `adminUpdateUser` let admins set Branch and Annual leave days; `ProfileForm` shows both read-only. `scripts/update-staff.mjs` (`npm run staff:update`) corrected the 9 Ghana staff from the sheet (accurate names + job titles, fixing "Bejamin Adrah" and "Willibald Director"); all matched by email, roles untouched.

2. Leave Request rework: added the three leave types (Vacation, Bereavement, Study Leave) to the existing six, plus Emergency contact and Resumption date fields. A config-driven `leaveBalance` marker drives a live "Leave summary" card (Days entitled / Used this year / This request / Remaining) in `OpsForm`, computed from the date range; `submitOpsDocument`/`editOwnDocument` compute and store the authoritative `daysApplied/entitlement/daysUsed/daysLeft` via `withLeaveBalance` + a new `getLeaveUsage(userId, year)` aggregation. `DocDetails` and the PDF render the summary.

3. Excuse Duty: new `excuse_duty` doc type (date of absence, last day, resumption, reason, work coverage plan, contact during absence) in New Request and My Documents, with the shared leave balance, HR -> Manager -> CEO approval, and a branded "Excuse Duty Form" PDF that shows the submitter's Position (job_title). Both leave and excuse duty deduct from one annual balance.

4. Rwanda parallel (migration `0014`): every document carries a `branch` derived from the submitter's profile; `ops_counters` is per branch; `next_doc_number(type, branch)` gives Rwanda its own series (PRIMA-RW-...). Money forms default to RWF for Rwanda staff. Approvals are branch-scoped: `signOffDocument` requires a non-admin approver's branch to match the document (admin exempt); notifications target same-branch approvers plus administration (`userIdsByRoleAndBranch`); the approvals list filters non-admins to their branch; the admin queue shows a Branch column. One admin manages both branches.

Verified: tsc, ESLint, build (73/73) clean; em-dash grep 0; migrations applied to the live DB. Throwaway-user e2e (created then removed): Ghana leave numbers PRIMA-LV-..., Rwanda leave PRIMA-RW-LV-..., excuse duty PRIMA-ED-...; RLS submit allowed for both branches; leave balance summed 5 leave + 1 excuse = 6 days used and excluded a prior-year doc; the branch-scoped approval guard allowed same-branch and admin and blocked cross-branch; leave and excuse-duty PDFs render valid. Doc-number counters realigned to actual counts after tests.

Note: all 18 existing staff default to the Ghana branch. Set branch to Rwanda for Rwandan staff (e.g. Cynthia Teta, Jovaneh Mukunzi) in Admin > Users; the field is on the staff record.

## Phase 16 (2026-08-15): Accounting for Finance + deeper Ghana/Rwanda audit separation (DONE)

Added a Finance accounting section and reinforced the branch separation so Ghana and Rwanda never merge in reporting.

- New `manage_accounting` capability (migration `0015`, `capabilities/config.ts`, `CAPABILITY_ENUM`), granted to the Finance role by default (admin holds it implicitly). Adds an "Accounting" item to the admin nav.
- Payment tracking: `ops_documents` gains `payment_status` (unpaid/paid), `paid_at`, `payment_ref`. `recordPayment`/`reversePayment` server actions (gated by `manage_accounting`) mark approved money documents paid/collected with a reference; inline control in the register.
- `/admin/accounting`: reads every money document (the five types with a currency) and reports **per branch and per currency**, split into Disbursements (payable: fund requests, petty cash, expenses, honour certificates) and Invoices (receivable), each showing Approved / Paid or Collected / Outstanding. Currencies and branches are never combined. A filterable register (branch, status, type, currency, date range) lists all money documents; a CSV export route (`/admin/accounting/export`) honours the same filters for audit.
- Audit separation: the admin Approvals queue (`/admin/ops`) gains Ghana / Rwanda / All branch tabs (preserving the status tab), and already carried a Branch column. Approvals remain branch-scoped from Phase 15.
- Config helpers `MONEY_DOC_TYPES` and `moneyCategory` drive the accounting logic generically.

Verified: tsc, ESLint, build (75/75, incl. the two new accounting routes) clean; em-dash grep 0; migration applied to the live DB (Finance holds `manage_accounting`; payment columns + check present). Throwaway-user e2e (created then removed): a Rwanda invoice numbered PRIMA-RW-INV-...; the summary computed Ghana GHS 5,300 payable and Rwanda RWF 200,000 receivable with no cross-branch or cross-currency merging; recording a payment split paid 5,000 vs outstanding 300 correctly.

## Phase 17 (2026-09-01): Fix doc-number collision + remove the Rwanda branch system (DONE)

Two fixes.

1. Document entry failed with `duplicate key value violates unique constraint "ops_documents_doc_number_key"`. Cause: an earlier counter realignment set each `ops_counters.seq` to the COUNT of documents, which is lower than the MAX number used when there are gaps (honour certificate counter was 5 while PRIMA-HC-2026-0007 already existed, so the trigger regenerated 0006). Migration `0016` rebuilds every counter to `max(trailing number)` parsed from existing `doc_number`s, so the next number always exceeds every existing one. Verified: the next honour certificate is now PRIMA-HC-2026-0008 and a real RLS submit succeeds.

2. Removed the Ghana/Rwanda branch system so the app is Ghana-only. Migration `0016` reverts `next_doc_number` to a single series per `(doc_type, year)`, restores the non-branch `set_doc_number` trigger, drops the two-arg generator, and drops `ops_documents.branch`, `ops_counters.branch`, and `profiles.branch`. Code reverted across `profile/types.ts`, `auth/helpers.ts` (SessionProfile), `users/actions.ts` + `AdminUserForm.tsx` (branch select), `ProfileForm.tsx`, `ops/actions.ts` (branch-scoped approval + notifications), `notify.ts` (`userIdsByRoleAndBranch` removed), `portal/approvals/page.tsx`, `admin/ops/page.tsx` (branch tabs/column), and the accounting module (`queries.ts`/`page.tsx`/`export` now group by currency only). Kept: excuse duty, the leave-balance system, admin-set `leave_entitlement`, accounting + payment tracking, and the corrected staff data.

Multicurrency is retained: the currency selector still offers GHS/RWF/USD/EUR and accounting reports per currency (currencies never combine). Money forms simply default to GHS instead of a branch-derived currency.

Verified: tsc, ESLint, build (75/75) clean; em-dash grep 0; migration applied to the live DB (counters rebuilt to true max, branch columns dropped). Rolled-back number generation is collision-free for every type; a real honour-certificate submit produced PRIMA-HC-2026-0008; the accounting query and a leave submit work with no branch. Test data removed and counters realigned.

Note: the public marketing site still describes the firm's Kigali (Rwanda) office in `content/fallback/offices.ts`, `services.ts`, `blocks.ts`, `seo.ts`. That is the company's real public presence, not an internal feature, so it was left as-is. Say the word if you also want the Rwanda office removed from the public website.

## Phase 18 (2026-09-01): Rename Expense Form + search and filter on every internal list (DONE)

1. Renamed the "Expense Form" to "Field Expenses Form" across internal features: `ops/config.ts` (`expense_form.title`) and `ops/pdf/templates.tsx` (`TYPE_TITLES.expense_form`). The `expense_form` doc-type key, EX numbering, and stored data are unchanged, so existing documents keep working; only the display title moved.

2. Added a shared search-and-filter bar to every internal list page. New `src/features/internal/ListToolbar.tsx` exports a GET-form `ListToolbar` (free-text `q` input, filter selects passed as children, hidden params to preserve the active status tab, and a Reset link), a `matchesQuery` helper (case-insensitive substring across fields), and a `filterSelectClass`. Structured filters run server-side as `.eq(...)` on the query; free-text runs as a JS `matchesQuery` over the capped result set. Wired into:
   - Portal My Documents (`/portal`): search by number/type, filter by type and status.
   - Admin Approvals queue (`/admin/ops`): search by number/type/submitter, filter by type, status tab preserved.
   - Portal Approvals (`/portal/approvals`): search by number/type/submitter, filter by type (restricted to the approver's reviewable types).
   - Admin Users (`/admin/users`): search by name/email/job title, filter by role.
   - Admin Inbox (`/admin/inbox`): search by name/email/phone/service/message, filter by status.
   - Admin Support (`/admin/support`): search by ticket/subject/staff, filter by category, status tab preserved.
   - Portal Support (`/portal/support`): search by ticket/subject, filter by status and category.
   Accounting already had its own currency/type/date filters and was left as-is. Each page shows a distinct "no match" empty state separate from its "nothing yet" state.

Verified: tsc, ESLint, build clean; em-dash grep 0.

## Phase 19 (2026-09-01): Multiple workspace roles per user (DONE)

A user can now hold more than one workspace role, and their access is the union of every role they hold.

1. Schema (`0017_multi_role.sql`): new `public.profile_roles (profile_id, role)` junction table is the source of truth for role membership; `profiles.role` is kept as the "primary" (most-privileged) role for display and default routing. Backfilled from every existing profile. A `sync_primary_role` trigger mirrors `profiles.role` into `profile_roles` on insert and on any role change, so the primary is always part of the set. RLS: a user reads their own memberships, `manage_users` holders read and write all.

2. Authorization now reads the full set. The SECURITY DEFINER functions `is_admin()`, `is_approver()`, `has_capability()`, and `can_submit_doc()` were rewritten to join `profile_roles` instead of `profiles.role`, so a role held as a secondary role grants the same access as a primary one. App helpers made union-aware: `SessionProfile`/`StaffProfile` carry a `roles: string[]`, and `getRoleCapabilities`, `hasCapability`, `getSubmittableTypes`, `getApprovableTypes`, `requireRole`, `requireApprover`, and the approval sign-off/authorization checks all operate on the role set. `userIdsByRole` (notifications) now resolves recipients through `profile_roles`.

3. Admin UX: the staff record editor (`AdminUserForm`) assigns roles with a checkbox group; `adminUpdateUser` reconciles the set and recomputes the primary (most privileged) role, refusing to let an admin strip their own admin role. The Users list shows each member's roles as badges with an Edit link (the old inline single-role select and `updateUserRole` were removed). Invitations set the invited role as the new user's sole role. Role member counts (roles screen) and the "role in use" delete guard count through `profile_roles`.

Verified: tsc, ESLint, build clean; em-dash grep 0; migration applied to the live DB and backfilled 18/18 profiles with zero missing primary memberships. A throwaway end-to-end run (created and deleted a real user, signed in, and called the DB functions via RPC) confirmed all 16 checks: default-role seeding, assigning three roles at once, most-privileged primary, `is_admin()`/`has_capability()`/`is_approver()` following any assigned role, capability union surviving removal of another role, self-lockout guard math, reconcile down to one role, and full cleanup.

## Phase 20 (2026-09-02): Client content feedback pass on the public site (DONE)

Applied the client's WhatsApp feedback (see /issues screenshots). The public marketing pages render from the database (content_blocks/services/offices/page_seo), with the bundled fallback as the seed, so structural removals were code changes and copy/data changes were made in the fallback and pushed to the live DB with `npm run db:seed` (plus a one-off delete of the removed office row).

Homepage (`app/[locale]/(home)/page.tsx`): removed the stats bar (StatBar), the "7+ Years in Operation" floating badge on the who-we-are image, the "Four disciplines under one roof" section (CredentialClusters), the "Certifications & Licenses" strip (CertificationsStrip), and the "Our Clients / Trusted by organizations that cannot afford to be wrong" stats section (ClientsStats), with their now-unused imports, blocks, and variables. The who-we-are, practice areas, industries, regional teaser, standards, and CTA sections are unchanged. The components remain in the codebase (still used by the who-we-are page, which the client has not reviewed).

Navigation: removed the "Regional Coverage" tab from the header nav (`Header.tsx`, which also feeds the mobile nav) and from the footer company links (`Footer.tsx`). The page and its homepage teaser remain, just unlinked from the primary navigation.

Practice-area detail (`practice-areas/[slug]/page.tsx`): removed the "Our work in focus" gallery section (title plus `ImageCarousel`) and the unused `gallery` message key; removed the Enhanced Due Diligence (EDD) description paragraph while keeping its heading and checklist (`services.ts`, all three locales).

Offices and contact: dropped "(Head Office)" so the head office reads simply "Ghana, Accra" everywhere (all locales); removed the Tamale office entirely; kept the Kigali contact details on the contact page. The footer now shows a single point of contact (Accra only) under a "Contact" heading (new `footer.contact` message key) instead of the full "Offices" list. Removed every remaining "Tamale" reference across body copy and SEO/meta descriptions (`blocks.ts`, `seo.ts`) and from the internal notification-email and PDF footers, leaving "Accra" and "Kigali".

Verified: tsc, ESLint, and a clean `next build` all pass; em-dash grep 0. Ran the production server and asserted the rendered HTML across en/fr/es (33 checks): every removed section is gone, the site still renders, the contact page shows Accra and Kigali (no Tamale, no "Head Office"), the EDD heading and checklist remain without the paragraph, the gallery is gone, the Regional Coverage tab and link are absent, and a whole-page "Tamale" sweep across the home, who-we-are, regional-coverage, standards, and contact pages returns nothing (visible content and meta). Live DB updated and confirmed Tamale-free (offices: ghana-accra, rwanda-kigali).

## Phase 21 (2026-09-15): Field-expense dates + admin-configurable list columns (DONE)

Two staff-requested changes to the internal document system.

ISSUE-1 (Field Expenses Form needs a date, since staff spend multiple days on the field): the expense line items now carry a per-row `date`, so each expense is dated to the day it was incurred. Done by extending `LineItemsConfig` column types with `"date"`, adding a `date` column (first) to `expense_form.lineItems`, and requiring `date` (ISO `YYYY-MM-DD`) on each item in the schema. `OpsForm` renders a native date picker for date columns; `DocDetails` shows the date generically; the PDF template gains a Date column. Existing documents (no per-item date) still render, with an empty date cell.

ISSUE-2 (admins can configure which columns show in My Documents and Approvals): a new `ops_settings` key/value table (migration `0018`, RLS: any signed-in user reads, `manage_documents` writes) stores the per-view column selection under key `list_columns`. A pure catalog (`src/features/ops/columns.ts`) defines, per view (`my_documents`, `portal_approvals`, `admin_ops`), the available columns and their defaults; `columnsFor()` resolves the stored selection (catalog-ordered, defaults when unset, explicit empty respected). A new admin page `/admin/document-columns` (capability `manage_documents`, added to the admin nav) lets admins toggle columns per view via `ColumnSettingsForm` and the `saveDocumentColumns` action (`columns-store.ts` reads/writes the row). The three list pages (`/portal`, `/portal/approvals`, `/admin/ops`) now render their desktop-table headers and cells from the resolved column set; the document number stays as the fixed anchor column, and the "Your turn" badge and status tabs are unchanged. Available columns include Type, Submitted by, Status, Awaiting, Sign-offs, Submitted (time), and Total. Mobile summary cards are left as-is.

Verified: tsc, ESLint (0 warnings), and a clean `next build` all pass (the new route builds); em-dash grep 0; migration applied to the live DB. A throwaway end-to-end run (15 checks, real users/sessions, cleaned up afterwards) confirmed: the expense schema accepts per-day dated items and rejects missing/non-ISO dates, a real RLS field-expense submit persists the dates, `ops_settings` is readable by any signed-in user but only writable by a `manage_documents` holder (RLS), and the saved column config round-trips and resolves correctly (defaults when unset, explicit empty respected, catalog-ordered filtering).

Follow-up (same day): My Documents now offers and defaults to a Submitted by column, and the catalog was expanded to cover every displayable `ops_documents` field (Type, Submitted by, Status, Submitted, Last updated, Total, Reviewed by, Review comment, Payment, Paid on, Payment reference; plus computed Awaiting on the portal approvals view and Sign-offs on the admin view). A shared `doc-cell.tsx` module (`DOC_LIST_SELECT` + `renderDocCell` + `DocListRow`) now backs all three list pages with one select (joining submitter and reviewer profiles) and one renderer; each page keeps only its computed column inline. Payment columns render only for money document types. A 10-check E2E confirmed the default, full catalog coverage per view, catalog-ordered resolution, and RLS round-trip.

## Phase 22 (2026-09-26): File attachments on Fund and Field Expenses requests (DONE)

Submitters can attach supporting files (receipts, invoices, quotations) to Fund Requests and Field Expenses Forms. Every file format is accepted except cybersecurity-risk types (executables, scripts, installers, and active markup such as HTML/SVG), validated by the final file extension so a disguised `invoice.pdf.exe` is still caught.

- Storage: new private bucket `ops-attachments` (migration `0019`), reached only through server actions with the service role and served via 60-second signed URLs; no direct client access, so no storage policies are granted.
- `attachments.ts` (pure): the blocklist, size limits (10 MB per file, 10 files, 24 MB per submission), `attachmentError()` validator, the `Attachment` type, and the zod `attachmentsSchema`. `attachments-store.ts` (server-only): `uploadAttachments` (validates + stores under the owner's folder with a random key, rolling back on partial failure), `removeAttachmentObjects`, and `signAttachmentUrl` (download under the original name).
- Config: `fund_request` and `expense_form` gain `attachments: true` and an optional `attachments` field on their schemas. `OpsForm` renders an upload control (client-side blocklist + size checks) plus a removable list of existing attachments. The submit/edit actions upload new files, merge them with kept ones, delete removed objects, and the delete action purges a document's files. New `getAttachmentUrl` action authorizes (submitter, admin, or approver of the type) and returns a signed download URL. `DocDetails` shows an attachment list with downloads; the PDF lists attachment names. Server action body limit raised to 25 MB.

Verified: tsc, ESLint (0 warnings), clean build; em-dash grep 0; migration applied. A throwaway end-to-end run (31 checks, cleaned up) confirmed the security blocklist and size limits, the schema/config, the private bucket, a signed-URL download round-trip (content + forced original filename), and a real RLS fund request carrying attachment metadata.

## Phase 23 (2026-10-01): Attachments on four more document types + payload search (DONE)

Two feedback items, applied identically to the Ghana and Rwanda repositories.

1. Optional file attachments now also on Honour Certificate, Petty Cash Request, Excuse Duty, and Invoice (joining Fund Request and Field Expenses). Each gains `attachments: true` in `DOC_CONFIG` and an optional `attachments` field on its schema, so a document still submits with no files attached. The existing private `ops-attachments` bucket, security blocklist, size limits, upload/merge/delete lifecycle, signed-URL downloads, and the `DocDetails` list all apply unchanged; their PDFs now list attachment names. Leave Form is the only type without attachments (not requested).

2. Approvals search now matches the document payload, not just the number, type, and submitter. A new `docSearchValues(docType, data)` in `config.ts` returns every configured field value plus the text columns of the line items, so a search matches Purpose / case, Purpose, Expense summary, Client name, Reason, emergency contact, details, notes, and individual item descriptions. Wired into `/portal/approvals`, `/admin/ops`, and `/portal` (My Documents), with the search placeholders updated. Attachment storage paths are deliberately excluded from the search text.

Verified: tsc, ESLint (0 warnings), and a clean build in both repos; em-dash grep 0. A throwaway end-to-end run in each repo (53 checks, cleaned up afterwards) confirmed every document type validates both with and without attachments, oversize attachment metadata is rejected, each named search field matches while a non-matching term does not, document-number and submitter search still work, and a real RLS honour certificate carrying an attachment round-trips and downloads through a signed URL.

## Phase 24 (2026-10-20): Cumulative attachment picking and removal (DONE)

File uploads on the six document types that accept them now behave like a proper attachment list.

- Adding is cumulative. The hidden file input is the element the form actually submits, so its `FileList` is rebuilt from a staged `File[]` through a `DataTransfer` on every change. Picking files repeatedly now adds to the list instead of replacing the previous selection, and exact duplicates (same name, size and modified time) are skipped.
- Each staged file can be removed individually before submitting, and each already-uploaded attachment can still be removed on the edit form. Removing a staged file re-syncs the input, so it is genuinely not uploaded.
- Removal after submission goes through the existing Edit route (the submitter while the document is in review, and administration). Both edit actions diff the kept attachments against the stored ones and delete the removed objects from the private bucket, so nothing is orphaned. Fully approved documents stay locked, as before.
- The selection rules moved into a pure `mergeAttachmentSelection(staged, picked, existingCount)` in `attachments.ts`: blocklist, per-file size, duplicate skip, the 10-file cap counting files already uploaded, and the per-submission total. The component now just calls it, which removed the duplicated validation branches and the old "replace the whole selection" behaviour.

Verified: tsc, ESLint (0 warnings) and a clean build in both repos; em-dash grep 0. A throwaway end-to-end run in each repo (22 checks, cleaned up afterwards) covered cumulative adds across three separate picks, duplicate skipping, per-file and full removal, every rejection path leaving the staged list untouched, and, against the live database and storage, submitting two attachments, removing one, then confirming the removed object is deleted from storage while the kept one still downloads.

Note: the Rwanda Supabase project had been paused by the provider (free-tier idling), which also took the deployed Rwanda site offline. It was restored and verified healthy with all data intact (Kigali office, 22 content blocks, 6 services, the ops-attachments bucket).

## Phase 25 (2026-11-01): Fix password reset ending in a server error (DONE)

Setting a password from a reset link returned "This page couldn't load. A server error occurred." on the deployed site, and the password was never actually changed.

Root cause: `src/features/profile/actions.ts` imported `sharp` (a native image library) at module top level, and `serverExternalPackages` was not configured, so Next bundled it into that route's server-action chunk. In the deployed serverless function the module fails to load, and because Next groups a route's server actions together, the failure took down every action on `/portal/profile`, not just the photo upload. Reset links land on that page, so submitting the new password hit a dead action. Page loads were unaffected, which is why the form itself looked normal.

Reproduced precisely before changing anything. Against production, `GET /portal/profile` returned 200 while all three of its actions returned 500, including the password path that validates and returns before touching Supabase; meanwhile actions on `/portal/support/new` and `/portal/new/[type]` returned 200. The same build run locally worked until sharp's native packages were made unavailable, at which point it failed identically with "Failed to load external module sharp".

Fixes:

- `serverExternalPackages: ["sharp"]` in `next.config.ts`, so the native module is required from `node_modules` at runtime instead of being bundled.
- `sharp` is imported lazily inside the photo branch and wrapped, so an image-library problem can now only affect photo upload, never the password or contact-detail actions beside it.
- `/portal/password`, where reset and invitation links land, renders the password form directly instead of redirecting into the heavier profile page, which cuts the reset path's failure surface.
- `/portal/profile` no longer crashes when the staff record cannot be read. The query error was previously discarded and `toStaffProfile(null)` threw; the page now reports it and keeps the password and security controls usable.
- `setPassword` catches unexpected failures and shows them on the form instead of surfacing a blank error page.

Verified: tsc, ESLint (0 warnings) and clean builds in both repos. With sharp deliberately disabled to emulate the deployed environment, the original code reproduced the 500 on all three profile actions and the fixed code returned 200 with the password actually changing. The full reset flow passes 14 checks against a production build: link verifies, form renders, submit succeeds, the new password works, the old one no longer does, and the profile page still loads and can change the password too.

## Phase 26 (2026-11-02): Manual password reset for admins (DONE)

Admins could only send a reset email, which is no help when a user cannot reach their mailbox. The user detail page at `/admin/users/[id]` now carries a "Set password manually" card beside the existing emailed reset.

- `adminSetUserPassword` in `src/features/users/actions.ts` is gated on the `manage_users` capability, validates the entry server side (10 characters minimum, both fields matching) and sets the password through `auth.admin.updateUserById`.
- The acting admin cannot target themselves: that path returns a message pointing at their own profile, where the active session is rotated along with the password. The card is also hidden on their own page.
- The user is notified ("Your password was changed") so an unexpected change is noticed.
- `AdminPasswordForm` confirms before submitting, naming the user and their email, since the change takes effect immediately. Validation is server side only, so the dialog never appears for an entry that would be rejected.

Verified: tsc, ESLint (0 warnings) and clean builds in both repos, then 14 end-to-end checks against a production build of each, driving real admin sessions and real server actions: the form renders and names the user, mismatched and too-short entries are rejected, the change succeeds, the new password signs in, the old one no longer does, the user is notified, the card is hidden on the admin's own page, a forged self-target is refused, staff are redirected away from the page, and a staff member posting a forged payload cannot change an admin's password.

## Phase 27 (2026-11-05): Leave and excuse duty count business days only (DONE)

Saturdays and Sundays were consuming leave: the day count was a plain inclusive calendar span, so a Monday to Monday absence was charged as 8 days instead of 6.

- `daysInclusive` in `src/features/ops/config.ts` is replaced by `businessDaysInclusive`, which counts Monday to Friday only, plus `isBusinessDay` for single dates. Dates are plain ISO days, so the arithmetic runs in UTC and is unaffected by daylight saving.
- Both schemas now refuse a weekend: leave must start and end on a business day, an absence must start and end on a business day, and the resumption date must be a business day too, since nobody resumes duty on a Saturday.
- `<input type="date">` cannot rule out weekends, so the form flags a weekend date underneath the field as soon as it is picked rather than leaving it for the submit to reject, and the live balance box now reads "N business days".
- The stored `daysApplied` written at submission is the business-day figure, and it is what the detail view, the PDF and the annual balance all read.

Documents approved before this change keep the figure stored with them: `getLeaveUsage` prefers the stored `daysApplied` and only computes a count when one is missing, so historical records are not silently rewritten.

Verified: tsc, ESLint (0 warnings) and clean builds in both repos. 17 arithmetic checks on the counting itself, with the expected values derived independently, covering the week boundaries, a span across the year end, spans across both the European and US daylight saving changes, and a whole leap February. Then 16 end-to-end checks against a production build of each repo, submitting real leave and excuse-duty requests through the rendered form and the real server action: Monday to Friday stores 5 days, Monday to the following Monday stores 6 and not 8, a Saturday start, a Sunday end and a weekend resumption date are each refused for both request types, and only the valid submissions reach the database.

## Phase 28 (2026-12-03): Admins can switch off a user's two-factor authentication (DONE)

A user who lost the authenticator they enrolled was locked out with no way back: the sign-in demanded a code, and the only control for clearing the factor sat behind that sign-in on their own profile. The user detail page at `/admin/users/[id]` now carries a "Two-factor authentication" card beside the manual password reset.

- `getMfaEnabled` in `src/features/users/queries.ts` reads the user's factors through the admin API. It returns `null` when the list cannot be read, and the card then says the status is unavailable rather than claiming two-factor authentication is off.
- `adminDisableMfa` in `src/features/users/actions.ts` is gated on the `manage_users` capability and deletes every factor on the account, unverified leftovers included, so a later enrollment cannot hit the factor limit. Deleting a verified factor also ends the user's open sessions.
- The acting admin cannot target themselves: that path points at their own profile, where the existing control lives, and the card is not rendered on their own page.
- The user is notified, and the card reports when there was nothing to switch off.
- The card shows the current state, and the switch is withdrawn once the account has no factor left.

Verified: tsc, ESLint (0 warnings) and clean builds in both repos, then 17 end-to-end checks against a production build of each, driving real admin sessions and the real server action. The probe enrolls a genuine TOTP factor (computing its own codes) so there is something real to remove: the enrollment verifies, sign-in demands a second factor beforehand, the card reports it as enabled, switching it off clears every factor, the user then signs in with their password alone with no second factor demanded, the user is notified, the card falls back to "Not set up" with the switch withdrawn, a forged self-target is refused, staff are redirected away from the page, and a staff member posting a forged payload cannot clear an admin's authenticator.

## Phase 29 (2026-12-16): CEO dashboard, KPI analytics and report downloads (DONE)

The proposed CEO dashboard has six measures: cash position, receivables, investigations, human resources, revenue and management issues. Four of them could be read from records the workspace already held. Two could not, so this phase adds the records as well as the screens.

The administration landing page at `/admin` now shows the six measures to anyone holding the new `view_kpi` capability (CEO by default; an admin holds every capability implicitly), above the existing workload cards. Every other role sees exactly what it saw before. Each tile opens its own analytics page under `/admin/kpi/<measure>`.

New records behind the two measures that had no source:

- `cases` (migration 0020) is the investigations register: client, type, assigned officer, status, opened and due dates, with case numbers issued automatically in a `PRIMA-CS-YEAR-NNNN` series off the existing ops counter. It is managed at `/admin/cases` under the new `manage_cases` capability, granted to Operations, Manager and CEO. Overdue is never stored: it is read from the due date against today, so a case cannot be left sitting in a stale overdue state.
- `cash_accounts` and `cash_balances` (migration 0021) hold bank balances, which nothing in the workspace could imply. Finance records them at `/admin/accounting/cash` under the existing `manage_accounting` capability, one reading per account per day, where re-entering a day corrects it rather than duplicating it. The dashboard sums the latest reading per account, per currency, and never combines currencies.

The other four measures read existing records: approved invoices and their due dates for receivables, approved money documents by month for revenue, approved leave and excuse duty plus request throughput and support tickets for human resources, and everything open across approvals, overdue cases, support tickets and unread enquiries for management issues.

Charts are plain server-rendered SVG in `src/features/dashboard/charts.tsx`, with no charting dependency and no client JavaScript. Columns, lines, donuts and bar lists follow one set of mark specs, every chart carries a table view, and the colours were run through a colour-blindness and contrast validator rather than picked by eye. Three specific results are worth recording: axis scales always include zero so a month that spent more than it billed is plotted below the line instead of being clipped; axis ticks snap to whole numbers for counts, which otherwise rendered as 0, 1, 1, 2, 2; and axis units are chosen once per axis, which otherwise read 0, 5000, 10K, 15K. The donut rings were ordered so that the wrap-around pair separates too, which ruled out the first two colour sets tried.

Every measure downloads as PDF, Word and Excel from `/admin/kpi/export`. One report model in `src/features/dashboard/report.ts` feeds all three renderers, so the figures in a download always match the screen. Word and Excel use `docx` and `exceljs`; the PDF reuses the `@react-pdf/renderer` setup the document PDFs already use. Each workbook carries a summary sheet plus one sheet per table, with frozen headers and filters.

Honest limits, stated on the screens themselves rather than hidden: attendance means approved absence, because the workspace holds no clock-in records; invoiced less disbursed is a cash-basis margin, not audited profit, because payroll, tax and overheads are not held here; and the figures are Ghana only, since Rwanda is a separate Supabase project.

Verified: tsc, ESLint (0 warnings) and a clean production build, then 88 end-to-end checks against a production build, driving real sign-ins and the real server actions. The probe opens a real overdue case and watches it reach the Investigations and Management issues measures, records real bank balances and watches the total reach the dashboard, checks that staff without the capability are redirected away from every KPI page and cannot download a report, and downloads all eighteen files (six measures by three formats), each of which was then reopened and read back: PDFs parsed for page trees, Word documents unzipped and checked for text and tables, workbooks reopened with their sheets and cells intact. The rendered pages were also screenshotted and inspected, which is how the three scale defects above were found and fixed. Every record the probe created was removed afterwards, confirmed by a sweep.

## Phase 30 (2026-12-16): Invoices record full, part and no payment (DONE)

Payment on a money document was a switch: paid or unpaid. A client who settles half an invoice had nowhere to go, so the register overstated what was owed and understated what had come in. Payment is now three states, set from one control.

- Migration 0022 adds `amount_paid` to `ops_documents`, widens the payment status to `unpaid`, `partial` and `paid`, and constrains the pair so an unpaid document cannot carry an amount. A part payment is stored as the amount received; a settled document needs no amount because the total is the amount.
- `src/features/accounting/payments.ts` holds the two figures every screen needs, `collectedAmount` and `outstandingAmount`, so the register, the document, the measures and the reports all derive them the same way instead of each repeating the arithmetic.
- One action, `setPaymentStatus`, replaces the old pay and reverse pair, so correcting an entry is the same move as making it. It refuses a part payment that is zero or that reaches the total (that is a full payment), a document still awaiting sign-off, and a document with no monetary amount. `paid_at` now means the date of the most recent payment, which is what lets a part payment be counted in the month it arrived.
- The control sits in the accounting register and on the document itself at `/admin/ops/[id]`, where a Payment card shows total, received and outstanding. It appears for approved money documents to holders of the `manage_accounting` capability; on an unapproved one the card is replaced by a line saying payment can be recorded once it is approved.
- Receivables now count what is still owed rather than the whole invoice, and the open invoice table carries invoiced, received and outstanding. Revenue counts a part payment in the month it was received. The accounting summary, the CSV export and the Payment column in the document lists all read the same figures.

One defect worth recording: the amount and reference inputs are only rendered for the states that use them, so a full payment posted a form with those fields absent. The schema required them as strings, so every full or unpaid submission failed validation and silently changed nothing. The probe caught it; the fields now accept an absent value.

Verified: tsc, ESLint (0 warnings) and a clean production build, then 59 end-to-end checks against that build, driving real sign-ins and the real server action. The probe walks one invoice through part payment, refusal, full settlement and back to unpaid, checking the stored row and the rendered figures at each step on the document, the accounting register, the document list column, the receivables and revenue measures and the dashboard tile; it confirms a part payment at or above the total, a zero amount, an unapproved document and a document with no amount are all refused with the figures left alone; it confirms a member of staff is redirected away and cannot post the action; and it downloads the receivables report as PDF, Word and Excel. The three screens were also screenshotted and read, which is how the clipped Cash position link and the unlabelled amount and reference inputs were found and fixed. Everything the probe created was removed afterwards, confirmed by a sweep.

## Phase 31 (2026-12-17): Holiday dressing for the public site, switched from the workspace (DONE)

Rwanda was dressed for Christmas behind a server variable, which meant a redeploy to change it and nothing for any other holiday. Ghana now has the same dressing and four more, with the switch in the workspace instead of in the environment.

Each dressing is falling decorations, a garland under the header, an ornament on the logo and a matching tab icon. Five of them cover every Ghanaian public holiday plus Christmas and New Year:

- Christmas: snow, lights and a santa hat, 1 December to 6 January.
- New Year: confetti and gold stars, 31 December to 2 January.
- Easter: petals and painted eggs, Good Friday to Easter Monday, which moves, so the date is computed rather than written down.
- Eid: lanterns and stars for Eid al-Fitr and Eid al-Adha, the day either side included. The lunar dates are published estimates, which the screen says plainly; a sighting a day out is handled by keeping the dressing up by hand.
- Ghana national days: flag bunting and black stars on Independence Day, Constitution Day, Workers' Day, Founders' Day, Kwame Nkrumah Memorial Day and Farmers' Day (the first Friday of December, also computed).

`/admin/appearance`, under the existing `manage_content` capability, carries the switch: follow the calendar, keep one dressing up whatever the date, or a plain site. Each holiday also has its own switch, so one can be skipped without affecting the rest. The screen names what is showing and why, and lists the next date for every holiday, which is how the date rules are checked without reading the code.

- The themes are one table in `src/features/seasonal/themes.ts`: windows, colours, the shape of the falling pieces and the shape of the garland. Adding a holiday is an entry in that table.
- Each ornament is a single drawing in `public/seasonal/<theme>.svg`, worn by the logo in the header, the footer and the preloader, and composed onto the tab icon by `scripts/build-seasonal-icons.mjs`. One drawing per theme rather than one per surface.
- The setting lives in the `site_settings` table the CMS already uses, so there is no new table. Saving revalidates the public layout, because the public pages are cached and would otherwise keep the old dressing until their next refresh.
- `src/app/icon.png` moved to `public/icon.png` so the tab icon can be declared in metadata and follow the season. The workspace pins the plain mark and is never dressed.
- Falling pieces are positioned by a seeded formula rather than Math.random, so the server and the browser agree, and the whole layer is hidden under `prefers-reduced-motion`.

Verified: tsc, ESLint (0 warnings) and a clean production build, then 51 end-to-end checks against that build. The probe clears the setting and confirms the calendar alone puts Christmas up in December with the festive icon while the workspace keeps the plain mark; signs in as an admin and reads the screen back, including the computed dates (Good Friday to Easter Monday 2027, the next Eid window, Constitution Day and New Year); confirms a member of staff is redirected away and cannot post the action; switches the dressing off and sees the site go plain; forces each of the five in turn and checks the ornament, the shape and number of falling pieces, the garland and the tab icon each time, fetching the icon and confirming it is a real PNG; switches Christmas off and watches December go plain; and confirms the other locales are dressed while the workspace is not. Every page was also screenshotted and inspected, one per dressing. The settings row and the probe accounts were removed afterwards.

## Phase 32 (2026-12-18): One view of the work, shared with the PDDC IIMS (DONE)

This site and the PDDC investigation platform run on one Postgres but owned no data in common, so the same work was recorded twice and the two screens could disagree in a meeting. They now share four things.

**Cases.** Every investigation in the IIMS appears in the register at `/admin/cases`, marked with its PDDC reference, and is read-only here: the detail page replaces the form with a panel that explains where to edit it. A case opened here appears in the IIMS as an inbox entry that an investigator adopts under a client and an engagement, after which the two rows are one. An adopted case keeps the PRIMA-CS number people have quoted and gains the PDDC reference beside it.

**Tasks.** The work items on a mirrored investigation show on the case page and, for whoever they are assigned to, on the dashboard. Read-only, and `public.case_tasks` carries select policies and nothing else, so nothing here can write one even by mistake.

**The contact form.** A message sent through the public form is offered to the IIMS as an enquiry to take up. The inbox at `/admin/inbox` then shows the PDDC reference beside it, so nobody works it twice. The message stays this site's record and its own triage status is never touched from the other side.

**Notifications.** An alert raised in the IIMS reaches the bell here, marked PDDC IIMS, and opens in the IIMS when clicked. `public.notifications` is own-row only, so a mirrored alert is readable by exactly the person it was addressed to and by nobody else; that property is what makes this safe, and it must not be relaxed.

How it works: the IIMS pushes a projection through narrow SECURITY DEFINER functions it owns and that its application role may only execute. Nothing on this site reads the IIMS's schemas, and the IIMS holds no privilege on `public` beyond reading `profiles`. The columns and the mirror table are created here, by the owner of `public`, in migrations `0023_iims_bridge.sql` and `0024_iims_bridge_tasks_and_inbox.sql`; the IIMS migrations that write them check they exist first and fail with the instruction rather than with a missing-column error.

What crosses is the register fields only. A case classified above CONFIDENTIAL, and any task on it, crosses without its title, marked withheld, so the dashboard can count it and say it exists without putting a restricted subject where this site's keys can reach it. Evidence, intelligence, findings, sources and report text never cross in any form.

`NEXT_PUBLIC_IIMS_URL` is optional. Without it the register and the bell still work; they simply offer no link across.

Verified: tsc, ESLint (0 warnings) and a clean production build, plus a functional probe of all four spans against live data inside a rolled-back transaction (37 assertions), and 27 integration tests and a set of end-to-end checks on the IIMS side.

## Remaining manual steps (need account access)

1. Push to GitHub and import into Vercel; set env vars (see README) and deploy.
2. Supabase Dashboard > Auth > URL Configuration: set Site URL and add `https://www.primaddc.com/auth/confirm` to redirect URLs (invites/recovery emails).
3. Point primaddc.com DNS at Vercel (keep MX records on the current host).
4. Change the bootstrap admin password at /portal/password, then invite staff from /admin/users.
5. Submit the sitemap in Google Search Console / Bing Webmaster Tools.
