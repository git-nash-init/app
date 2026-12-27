# MileSnap

Offline-first mileage tracker and receipt scanner for freelancers, gig workers and
contractors. Android and iOS app built with Expo (React Native) and TypeScript.

- **Site and privacy policy:** https://milesnap-rho.vercel.app (source in [`site-src/`](site-src), built into [`site/`](site))
- **Publishing:** see [`PUBLISH_GUIDE.md`](PUBLISH_GUIDE.md)
- **Design system:** see [`DESIGN.md`](DESIGN.md)

## What it does

| Area | Behaviour |
|---|---|
| Setup | Three pages on first run: welcome, region and rate, tax rate. Shown once; replay it from Settings. |
| Log Mileage | One screen with a live deduction, or a GPS trip timer that measures distance while the app is open and fills it in on the same screen. |
| Deductions | Each business trip is priced at the official rate for its date: IRS (US), HMRC (UK), CRA (Canada), including the lower tier after 10,000 mi / 5,000 km in a tax year. UK motorbikes and bicycles get their own HMRC rates. Any other region uses a custom rate in USD, GBP, CAD, EUR, INR or AUD. |
| India | Rupees with lakh grouping, tax year from 1 April. No official per-km rate exists for self-employed people, so the user picks actual vehicle costs (the work share of fuel and upkeep receipts) or an own rate. GST number and amount are read from bills and listed in the report. |
| Vehicles | Car, van, motorbike or bicycle, with odometer readings that give the share of driving that was for work. |
| Regular trips | Suggested places, and trips kept for one-tap logging with Undo. |
| Clients and jobs | Tag trips and receipts, set what a client pays per mile or km, and export a claim per client. |
| Income and year | Income, profit after deductions and a rough amount to set aside for tax; month-by-month charts against last year. |
| Money owed | What the user lent and borrowed (udhaar), per person, with part repayments and an optional day to pay it back. No interest, no contacts access, and never part of the tax figures. |
| Receipts | Camera or photo picker, on-device ML Kit text recognition to prefill merchant, date and total, then one screen to check and categorise. Compressed image kept in app storage. |
| Dashboard | Business distance, mileage deduction, receipt expenses and estimated tax savings for the month or tax year. |
| History | Search, filter by type and period, tap to edit or delete. |
| Export | One screen: period, totals, PDF or CSV. Shared through the phone's share sheet. |
| Reminders | Local notifications on chosen days to log trips, and at 9:00 on the day a repayment is due. Each is off by default, no push service. |
| Backup | One zip with all data and photos through the share sheet. Restoring adds what is missing and overwrites nothing. Never behind an ad. |
| Ads | AdMob banner on Dashboard and History, rewarded ads for exports and extra scans, one capped interstitial per session, Google UMP consent before any ad loads. |

Everything is stored in SQLite on the device. There is no backend and no account.

## Test build

Every push to the default branch that passes its checks publishes installable builds here:
https://github.com/git-nash-init/app/releases/tag/test-build

They are release builds that show Google's test ads and start empty. For testing only.

**Android:** open
https://github.com/git-nash-init/app/releases/download/test-build/milesnap-test.apk on the
phone, open the downloaded file, allow installs from your browser when Android asks, then
tap **Install**. If Play Protect warns about an unknown developer, choose **Install
anyway**. Uninstall it before installing MileSnap from Google Play, because the two are
signed with different keys.

**iPhone:** iPhones cannot open an APK, and Apple does not allow installing from a link
without an Apple Developer account. `milesnap-test.ipa` on the same page is unsigned and
needs a sideloading tool; see section 6 of [`PUBLISH_GUIDE.md`](PUBLISH_GUIDE.md).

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
On a Mac with Xcode, `npx expo run:ios` does the same for iOS.
The app uses native modules (ML Kit, AdMob), so it does not run in Expo Go.

Browser preview (layout and flows only; ads, camera OCR and GPS are stubbed):

```bash
npm run web
```

Website:

```bash
cd site-src && npm ci && npm run build
```

This writes the static files in `site/`, which are committed and deployed as they are. The
rates on the page come from `src/domain/regions.ts`, so rebuild after changing a rate.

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

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs the same
checks, builds the Android bundle and APK and the iOS app, and drives the app with the
[Maestro](https://maestro.dev) flows in [`.maestro/`](.maestro) on an Android emulator and
an iPhone simulator. Screenshots from each run are attached to it.

## Configuration

Copy `.env.example` to `.env`. Every value is read by [`app.config.ts`](app.config.ts)
when `expo prebuild` runs.

| Variable | Purpose |
|---|---|
| `APP_ANDROID_PACKAGE` | Android applicationId. Permanent after the first Play upload. |
| `APP_IOS_BUNDLE_ID` | iOS bundle identifier. Permanent after the first App Store Connect upload. |
| `APP_VERSION_NAME`, `APP_VERSION_CODE` | Version shown to users, and the integer Play orders uploads by. |
| `ADMOB_ANDROID_APP_ID` | AdMob App ID (`ca-app-pub-…~…`). |
| `ADMOB_BANNER_UNIT_ID`, `ADMOB_INTERSTITIAL_UNIT_ID`, `ADMOB_REWARDED_UNIT_ID` | Ad unit IDs (`ca-app-pub-…/…`). |
| `ADMOB_IOS_APP_ID`, `ADMOB_IOS_…_UNIT_ID` | The same four values for iOS, which is a separate app in AdMob. |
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
| Banner | Its space is reserved before the ad arrives, so nothing moves under a finger. Given back when no ad comes (no consent, offline, or 10 seconds without an answer) and tried again on a later visit, 60 seconds on at the earliest |
| No ad available | The feature unlocks anyway, so the app never dead-ends offline |

## Layout

```
app.config.ts          build-time config from the environment
plugins/               release-signing config plugin
src/app/               screens (expo-router): onboarding/, (tabs)/, trip/, receipt/, export, history
src/features/          forms and sections shared between screens
src/domain/            pure logic: rates, deductions, summaries, OCR parsing, reports
src/db/                SQLite schema, migrations, repositories, dev sample data
src/store/             Zustand stores mirroring the database
src/services/          images, OCR, GPS trip timer, export
src/ads/               consent, ad loading, gating rules, monetisation flows
src/ui/                theme tokens and shared components (see DESIGN.md)
src/art/               illustrations for the app, generated by scripts/illustrations.mjs
src/__tests__/         unit tests
site-src/              website source (three.js, GSAP, esbuild)
site/                  built website, privacy policy, app-ads.txt (deployed to Vercel)
.maestro/              automated runs of the installed app
docs/SUPABASE_SYNC.md  design for optional cloud sync (not implemented)
```

`android/` and `ios/` are generated by `expo prebuild` and are not committed.

## Mileage rates

Rates live in [`src/domain/regions.ts`](src/domain/regions.ts) as dated periods, last
checked on 26 December 2026. To add a new rate, append a period with its start date;
earlier trips keep the rate that applied on their date. Users can always override with a
custom rate in Settings.

MileSnap gives estimates only and is not tax advice.
