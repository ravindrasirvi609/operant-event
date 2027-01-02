# Mobile app progress

Branch `feat/mobile-app`. Commit locally after each step; do not push. Design: [README.md](README.md).

- [x] 1. API: signed-in event directory (`GET events`), conference details on my registrations, abstracts and reviews, and invoice download for registrants (`test/mobile-app.e2e-spec.ts`)
- [x] 2. App base: packages, config, theme, UI components, tests running
- [x] 3. HTTP client, session, secure tokens, offline cache
- [x] 4. Sign in, register, reset password, tabs, organization switcher
- [x] 5. Attendee: home, events, register, pay, ticket, programme, certificates, feedback, notifications
- [x] 6. Author: abstracts list, form, authors, submit, withdraw
- [x] 7. Reviewer: assignments, read, review, decline, conflict
- [x] 8. Organizer: events, overview, registrants, payments, abstracts, decisions, assign reviewers, programme
- [x] 9. Check-in scanner with offline queue
- [x] 10. Checks: types, lint, unit tests, bundle, screens looked at, app run on Android against a test API
- [x] 11. README for the app, final report in Hinglish, delete the scheduled job
- [x] 12. Events without signing in, and the light, colourful look
- [x] 13. Every role of a person per event, talks and speaker profile

## Tried on Android (emulator, Android 10, Expo Go, test API)

Sign-up, sign-in, staying signed in after a restart, ticket opened with no connection from a cold start, registration, receipt photo upload, scanning a ticket with the camera, and check-ins made offline that were sent after the app had been closed.

Not tried: iOS, a real phone, a store build, an online payment gateway, and opening a finished certificate or invoice file.
