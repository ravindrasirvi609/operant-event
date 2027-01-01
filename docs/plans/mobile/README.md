# Mobile app

One React Native app (`apps/mobile`, Expo SDK 58, Expo Router, TypeScript) for everyone on the platform: attendees, authors, reviewers and organizers, in every organization they belong to.

## How it works

- **One account, many organizations.** Attendee, author and reviewer screens need no organization, as in the API. The Organize tab appears for members of an organization and works in one organization at a time; its id goes out as `x-organization-id` on organizer calls only.
- **Roles come from the API.** Each organizer screen asks `conferences/:id/my-permissions` and shows only what the member may do. The API still checks every call.
- **Each event wears its organizer's brand.** The event page and the ticket use the organization's colour and logo; the rest of the app stays neutral.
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

Home (what needs you next), Events (find and register), My work (abstracts and reviews), Organize (members only), Account.

## Left out on purpose

- **Push notifications.** They need a table for device tokens, an Expo project and store credentials. Notifications show inside the app.
- **Desk work.** Form builder, email templates, roles, imports, exports, audit log and platform administration stay on the web.
- **Store release.** Needs Apple and Google accounts.
