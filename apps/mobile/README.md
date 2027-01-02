# Operant Event mobile app

One app for everyone on the platform. Attendees register, pay and show their ticket. Authors submit abstracts, reviewers review them. Organizers check people in, confirm payments and decide on abstracts, in each organization they belong to.

It is an Expo app (SDK 58, React Native, TypeScript) that talks to `apps/api`. The design and what was left out are in [docs/plans/mobile](../../docs/plans/mobile/README.md).

## Run it

1. From the repo root: `pnpm install`, then start the API on port 3001 (`pnpm --filter api dev`).
2. In `apps/mobile`: `npx expo start`.
3. Scan the code with Expo Go on a phone in the same Wi-Fi network, or press `a` for an Android emulator, `i` for an iOS simulator.

The app finds the API on the computer that runs `expo start`. To use another API, copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL`. A release build needs it and will not start without it. It ends up inside the app, so never put a secret in an `EXPO_PUBLIC_` variable.

`w` opens the app in a browser. That is only a quick preview. A reload signs you out, because tokens are not written to browser storage.

## Check it

```bash
pnpm --filter mobile typecheck
pnpm --filter mobile lint
pnpm --filter mobile test
npx expo-doctor          # in apps/mobile, after changing packages
```

Add packages with `npx expo install <name>`, which picks the version that fits the SDK. `pnpm install` can move the generated Prisma client; if the API then cannot find it, run `pnpm --filter @operant-event/database run generate`.

## Where things are

| Folder | Holds |
|---|---|
| `src/app` | Routes only. Each file renders a screen |
| `src/screens` | The screens, by area |
| `src/components` | Shared UI. Colours, fonts and spacing come from `src/theme` |
| `src/api` | HTTP client, types, and the queries for each subject |
| `src/session` | Sign-in, the active organization, and sending saved check-ins |
| `src/lib` | Plain functions, with tests beside them |

## Worth knowing

- **Sign-in.** Tokens are in the device keychain. A refresh token works once, so calls that fail together share one refresh (`src/api/client.ts`). Signing out wipes saved data.
- **Organizations.** Only organizer calls send `x-organization-id`. Screens hide what a member may not do, and the API checks every call again.
- **Offline.** Queries marked `OFFLINE` stay on the device for 30 days, so a ticket opens without a connection. Check-ins made offline wait in `src/lib/scan-queue.ts` and are sent later. The API answers a repeated check-in with the first one, so sending twice is safe.
- **Camera permission.** In `app.json`, never set `cameraPermission: false` on any plugin. It removes the permission from the whole Android app and the ticket scanner stops working. `src/app-config.test.ts` guards this.

## Release it

The build profiles are in `eas.json`; nothing has been built yet. It needs an Expo account, an Apple developer account and a Google Play account. The owner then has to:

1. Link the Expo project: `npx eas-cli@latest init`.
2. Set `EXPO_PUBLIC_API_URL` to the public address of the API, with `/api/v1`, in the project's `preview` and `production` environments on expo.dev. Without it those builds stop with a message saying so (`app.config.ts`).
3. Only for the `development` profile: `npx expo install expo-dev-client`. Expo Go needs no build.

Check the app name and the id `com.operantevent.mobile` in `app.json` first: the id cannot change after the first release.
