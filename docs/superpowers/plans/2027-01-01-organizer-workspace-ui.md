# Organizer Workspace UI (round 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Ship the new foundation, navigation, conference overview and registrants list.

**Architecture:** Navigation is data (`lib/navigation`) rendered by one sidebar in `AppShell`, which reads the current
conference from the route. Conference pages are mounted once. Screens compose shared shadcn components and tokens.

**Tech Stack:** Next.js 16.5, React 19, Tailwind 4, shadcn base-nova on Base UI, TanStack Query, next-themes, sonner, cmdk.

**Spec:** `docs/superpowers/specs/2027-01-01-organizer-workspace-ui-design.md`

## Global Constraints
- No API, route or permission changes.
- Use `cn` from `@/lib/utils`; do not add the `cn` package. Keep existing `button`, `input`, `dialog`.
- No raw palette colours (`green-500`) in new or rewritten files; use tokens.
- All commands run in `apps/web`.

## Review Focus
- A member without report permission opens the overview: no error boxes, no figures they may not see.
- Permissions request fails: navigation stays usable (existing behaviour: show all links).
- A person with no organization: shell works and offers no organization links.
- `/conferences/new` is not mistaken for a conference id.
- A filter that matches nobody: the message says so and offers to clear it.

### Task 1: Foundation
**Files:** create `components/ui/{sidebar,sheet,command,sonner,avatar,breadcrumb,card,skeleton,separator,checkbox,textarea,label,empty,tooltip,input-group}.tsx`, `components/ui/status-badge.tsx`, `components/ui/page-header.tsx`, `components/theme-provider.tsx`; modify `app/globals.css`, `app/layout.tsx`, `vitest.setup.ts`.
**Produces:** `StatusBadge({ tone: 'neutral'|'info'|'success'|'warning'|'danger', children })`, `PageHeader({ title, description?, badge?, actions? })`.
- [x] Install components; point `cn` imports at `@/lib/utils`.
- [x] Add tokens, theme provider and toaster.
- [x] Map conference and registration statuses to tones.
- [x] Existing tests and type check pass.

### Task 2: Navigation
**Files:** create `lib/navigation/organizer-nav.ts` and test, `components/shell/{app-sidebar,account-menu,quick-search,page-breadcrumb}.tsx`, `components/shell/app-sidebar.test.tsx`; modify `app-shell.tsx`, `org-switcher.tsx`, `notification-bell.tsx`, conference `layout.tsx` and its test; delete `nav.tsx`.
**Produces:** `conferenceNav(conferenceId, can)`, `organizationNav(organizationId)`, `isActiveItem(pathname, item)`, `conferenceIdFromPath(pathname)`.
- [x] Tests: only permitted links; `/conferences/new` gives no id; nested paths mark their parent; children mounted once.
- [x] Implement; remove the nested `<main>` elements.

### Task 3: Overview and settings
**Files:** create `lib/conferences/attention.ts` and test, `components/conferences/conference-overview.tsx` and test, `components/conferences/conference-details-form.tsx`, `components/conferences/conference-status-control.tsx`; modify conference `page.tsx` and `settings/page.tsx`.
**Produces:** `attentionItems({ conferenceId, status, can, abstractsByStatus?, overdueReviews?, paymentsToVerify? })`.
- [x] Tests: zero counts omitted; no request or figure without permission; draft is listed only for members who can publish.
- [x] Implement; details and status control move to Settings.

### Task 4: Registrants
**Files:** modify `hooks/use-registrations.ts`, `components/registrations/registrant-table.tsx` and test, `components/ui/pager.tsx`.
- [x] Tests: status filter sends `status=CONFIRMED` and returns to page 1; no match offers "Clear filters".
- [x] Implement table, phone cards, skeleton and empty states.

### Task 5: Feedback pages and verification
**Files:** create `app/not-found.tsx`, `app/(dashboard)/error.tsx`; page titles through metadata.
- [x] Tests, lint, type check and build pass.
- [x] Look at each screen at phone and desktop width, light and dark, with sample data.
