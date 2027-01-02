# Mobile app

One React Native app (`apps/mobile`, Expo SDK 58, Expo Router, TypeScript) for everyone on the platform: attendees, authors, reviewers and organizers, in every organization they belong to.

## How it works

- **One account, many organizations.** Attendee, author and reviewer screens need no organization, as in the API. The Organize tab appears for members of an organization and works in one organization at a time; its id goes out as `x-organization-id` on organizer calls only.
- **A different role at each event.** `GET my-events` says what somebody does at every event. Home lists those events with the roles, and one screen per event leads to the ticket, reviews, abstracts, talks, check-in or workspace. Team pages first switch to the organization of that event.
- **Roles come from the API.** Each organizer screen asks `conferences/:id/my-permissions` and shows only what the member may do. The API still checks every call.
- **No account needed to look around.** Events of every organization, event pages and programmes are open to everyone. Registering or submitting an abstract asks to sign in and leads back to the event.
- **Light and colourful.** The app is light even on a phone in dark mode. Six colours (`src/theme/index.ts`) each stand for a subject, so payments are always green and certificates always yellow. A test checks that text can be read on all of them.
- **Each event has its own artwork.** The card, the page and the ticket of an event carry the same shapes, drawn from its name (`src/lib/pattern.ts`), on the organization's colour. An organization without a colour gets one that stays the same.
- **Times are the event's.** The API sends the event's time zone with each session, and every screen about a programme uses it.
- **Direct to the API.** The app sends a bearer token. Tokens live in the device keychain (`expo-secure-store`). A 401 refreshes once, and calls made at the same time share that one refresh, because a refresh token works only once.
- **Works with a bad connection.** Tickets, programmes and registrations are kept on the device. Check-in scans made offline are queued and sent later; the API answers a repeated scan with the first check-in, so sending one twice is safe. Signing out wipes all of it.

## Layout

| Folder | Holds |
|---|---|
| `src/app` | Routes only |
| `src/screens` | Screen bodies, by area |
| `src/components` | Shared UI built on `src/theme` |
| `src/api` | HTTP client, session, types, and queries by subject |
| `src/lib` | Plain functions with tests beside them |

## Tabs

Without an account: Events and Account. Signed in:

Home (what needs you next), Events (find and register), My work (abstracts and reviews), Organize (members only), Account.

## Left out on purpose

- **Push notifications.** They need a table for device tokens, an Expo project and store credentials. Notifications show inside the app.
- **Desk work.** Form builder, email templates, roles, imports, exports, audit log and platform administration stay on the web.
- **Store release.** Needs Apple and Google accounts.
