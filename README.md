# MileSnap

Offline-first mileage tracker and receipt scanner for freelancers, gig workers and
contractors. Android app built with Expo (React Native) and TypeScript.

- **Site and privacy policy:** https://milesnap-rho.vercel.app (source in [`site/`](site))
- **Publishing:** see [`PUBLISH_GUIDE.md`](PUBLISH_GUIDE.md)
- **Design system:** see [`DESIGN.md`](DESIGN.md)

## What it does

| Area | Behaviour |
|---|---|
| Setup | A six-page first-run setup: region, mileage rate, tax rate and what the app asks permission for. Shown once; replay it from Settings. |
| Log Mileage | A trip in three short pages (purpose, route and distance, review), or a GPS trip timer that measures distance while the app is open and then fills the distance in. |
| Deductions | Each business trip is priced at the official rate for its date: IRS (US), HMRC (UK), CRA (Canada), including the lower tier after 10,000 mi / 5,000 km in a tax year. Any other region uses a custom rate in USD, GBP, CAD, EUR, INR or AUD. |
| Receipts | Camera or photo picker, on-device ML Kit text recognition to prefill merchant, date and total, then three short pages (check details, category, review). Compressed image kept in app storage. |
| Dashboard | Business distance, mileage deduction, receipt expenses and estimated tax savings for the month or tax year. |
| History | Search, filter by type and period, tap to edit or delete. |
| Export | Pick a period, check the totals, choose PDF or CSV. Shared through the Android share sheet. |
| Ads | AdMob banner on Dashboard and History, rewarded ads for exports and extra scans, one capped interstitial per session, Google UMP consent before any ad loads. |

Everything is stored in SQLite on the device. There is no backend and no account.

## Test build

Every push to the default branch builds an installable APK and publishes it here:

https://github.com/git-nash-init/app/releases/download/test-build/milesnap-test.apk

It is a release build that shows Google's test ads, starts empty and is signed with a test
key, so it is for testing only. To install: open the link on an Android phone, download the
file, open it, allow installs from your browser when Android asks, then tap **Install**. If
Play Protect warns about an unknown developer, choose **Install anyway**. Uninstall it
before installing MileSnap from Google Play, because the two are signed with different keys.

## Run it

Requirements: Node 22, JDK 17 and the Android SDK. The build asks for platform 37,
build-tools 37 and NDK 27; Android Studio's SDK Manager installs them.

```bash
npm ci
```

```bash
npx expo run:android
```

`expo run:android` generates `android/` and installs a debug build on a connected device
or emulator. Debug builds start with sample data and always use Google's test ad units.
The app uses native modules (ML Kit, AdMob), so it does not run in Expo Go.

Browser preview (layout and flows only; ads, camera OCR and GPS are stubbed):

```bash
npm run web
```

## Checks

```bash
npm run typecheck
```

```bash
npm run lint
```

```bash
npm test
```

The same checks, plus a release bundle build, run in GitHub Actions
([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).

## Configuration

Copy `.env.example` to `.env`. Every value is read by [`app.config.ts`](app.config.ts)
when `expo prebuild` runs.

| Variable | Purpose |
|---|---|
| `APP_ANDROID_PACKAGE` | Android applicationId. Permanent after the first Play upload. |
| `APP_VERSION_NAME`, `APP_VERSION_CODE` | Version shown to users, and the integer Play orders uploads by. |
| `ADMOB_ANDROID_APP_ID` | AdMob App ID (`ca-app-pub-…~…`). |
| `ADMOB_BANNER_UNIT_ID`, `ADMOB_INTERSTITIAL_UNIT_ID`, `ADMOB_REWARDED_UNIT_ID` | Ad unit IDs (`ca-app-pub-…/…`). |
| `PRIVACY_POLICY_URL`, `SUPPORT_EMAIL` | Shown in Settings when set. |

No production ID is committed. With nothing set, the build uses Google's sample App ID
and test units. Production units are used only when all of these are true
([`src/ads/config.ts`](src/ads/config.ts)): it is a release build, a real App ID is
set, and all three unit IDs are well-formed.

## Ad rules

All limits are constants in [`src/ads/gating.ts`](src/ads/gating.ts) and are unit-tested.

| Rule | Value |
|---|---|
| Free receipt scans per day | 5 |
| Scans added by one rewarded ad | 10 (same day only) |
| Export | 1 rewarded ad = 1 export, or 2 ads = unlimited for 24 hours |
| Interstitial | After a completed export or every 4th saved log, at most 1 per session, never in the first 60 seconds |
| No ad available | The feature unlocks anyway, so the app never dead-ends offline |

## Layout

```
app.config.ts          build-time config from the environment
plugins/               release-signing config plugin
src/app/               screens (expo-router): onboarding/, (tabs)/, trip/new/, trip/track,
                       receipt/new/, export/, history, and trip/[id], receipt/[id] for editing
src/features/          flow logic shared between pages (trip, receipt, export, onboarding)
src/domain/            pure logic: rates, deductions, summaries, OCR parsing, reports
src/db/                SQLite schema, migrations, repositories, dev sample data
src/store/             Zustand stores mirroring the database
src/services/          images, OCR, GPS trip timer, export
src/ads/               consent, ad loading, gating rules, monetisation flows
src/ui/                theme tokens, the Glass surface and shared components (see DESIGN.md)
src/__tests__/         unit tests
site/                  landing page, privacy policy, app-ads.txt (deployed to Vercel)
docs/SUPABASE_SYNC.md  design for optional cloud sync (not implemented)
```

`android/` is generated by `expo prebuild` and is not committed.

## Mileage rates

Rates live in [`src/domain/regions.ts`](src/domain/regions.ts) as dated periods, last
checked on 24 December 2026. To add a new rate, append a period with its start date;
earlier trips keep the rate that applied on their date. Users can always override with a
custom rate in Settings.

MileSnap gives estimates only and is not tax advice.
