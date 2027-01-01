# Organizer workspace redesign

**Status:** approved 2027-01-01. Organizer workspace first; public, author, reviewer and check-in screens follow.

## Why
Organizers should trust the product to run real, paid conferences. Today the navigation has no phone version,
a conference shows up to 19 ungrouped links, pages are mounted twice, and feedback and error states are ad hoc.

## Goals
- One calm, consistent shadcn (base-nova) interface in light and dark.
- Every organizer page reachable in two steps on a phone or a desktop.
- A conference opens on what needs attention, not on an edit form.

## Non-goals
- No API, permission, route or feature changes.
- No redesign of public, author, reviewer, participant or check-in screens in this round.

## Anti-goals
- Showing a link, number or action the member is not permitted to use.
- Losing a control while moving it. Showing a number the API cannot back.

## Design
- **Look:** neutral surfaces; `--primary` becomes the existing brand blue; status colours are tokens
  (`success`, `warning`, `info`, `destructive`). Organization colours stay on public pages only.
- **Shell:** collapsible shadcn sidebar, a sheet on phones. Organization switcher on top, account menu at the bottom
  (my registrations, sessions, theme, log out). Top bar: sidebar toggle, breadcrumb, quick search (Cmd/Ctrl+K),
  invitations, notifications.
- **Conference navigation groups:** Overview; Submissions; Attendees; Programme; Event day; Partners; Data; Setup.
- **Overview:** status, dates, place, publish, public page link; figures; "Needs attention".
  Attention items: payments to verify, abstracts awaiting a decision, overdue reviews, draft not published.
  "Abstracts without reviewers" is not available from the API, so it is not shown.
- **Settings:** gains the conference details form and the direct status control, moved from the overview.
- **Registrants:** search, status filter, table on wide screens, cards on phones, paging.
- **Feedback:** skeletons, empty states, toasts, error and not-found pages, page titles.

## Approaches considered
1. **Foundation, then screens in groups (chosen).** Shared pieces first, three finished screens to judge, then the rest.
2. Page by page. Quicker first result, but each page would drift and be redone.
3. Rewrite in one pass. Too large to review, and risky for a working product.

## Order
1. Foundation, navigation, overview, registrants (plan: `../plans/2027-01-01-organizer-workspace-ui.md`).
2. Remaining organizer screens, after feedback on 1.
