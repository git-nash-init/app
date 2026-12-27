# MileSnap: publishing and Tier-1 growth guide

How to take this repository to a live Google Play listing with real ads, released in
every country and tuned for the United States, United Kingdom, Canada and India. Section 6
covers iPhone and the App Store.

Console menus are named as they were in December 2026. Google renames them from time to
time; the page titles in bold are the stable part.

## 0. Before you start

Four things are decided by you, not by the code. Do them first.

| # | Decision | Where it goes | Why it cannot wait |
|---|---|---|---|
| 1 | **Android package name** (for example `com.yourcompany.milesnap`) | `APP_ANDROID_PACKAGE` in `.env` | Permanent after the first upload to Play. The repository default `com.milesnap.app` is only a placeholder. |
| 2 | **Contact email** | The highlighted placeholder in `site-src/src/privacy.html` (then rebuild the site, see `README.md`), `SUPPORT_EMAIL` in `.env`, and the Play listing | Play rejects a privacy policy with no contact, and shows the listing email publicly. |
| 3 | **Upload keystore** (section 4.1) | A file outside the repository, plus four Gradle properties | Losing it means asking Google for an upload-key reset. |
| 4 | **One pass on a real Android phone** (section 4.4) | — | CI drives the app on an emulator, but real ads, the consent form, the camera, receipt reading and real GPS need a phone. |

Accounts you need: a Google Play Developer account (one-time US$25, identity verification
required) and an AdMob account using the same Google identity.

The public site is already live at **https://milesnap-rho.vercel.app**:

| Page | URL | Used for |
|---|---|---|
| Landing page | `https://milesnap-rho.vercel.app/` | Play listing "Website", AdMob developer website |
| Privacy policy | `https://milesnap-rho.vercel.app/privacy` | Play Console privacy policy URL, `PRIVACY_POLICY_URL` |
| app-ads.txt | `https://milesnap-rho.vercel.app/app-ads.txt` | AdMob seller verification |

It redeploys from the `site/` folder whenever the repository's production branch is
pushed. If you later attach your own domain in Vercel, use that domain everywhere above
instead: `app-ads.txt` must sit at the root of the exact website shown on the Play listing.

---

## 1. Google Play Console setup

### 1.1 Create the app

**Play Console › All apps › Create app**

| Field | Value |
|---|---|
| App name | `MileSnap: Mileage & Receipts` (30 characters max) |
| Default language | English (United States) – en-US |
| App or game | App |
| Free or paid | Free (cannot be changed to paid later) |

Accept the declarations and create the app.

### 1.2 App content declarations

**Play Console › Policy and programs › App content** (also linked from the dashboard's
"Set up your app" list). Complete every item:

| Item | Answer for MileSnap |
|---|---|
| **Privacy policy** | `https://milesnap-rho.vercel.app/privacy` (after you have added your contact email to it) |
| **App access** | All functionality is available without special access. There is no login. |
| **Ads** | **Yes, my app contains ads.** |
| **Content rating** | Category: Utility, Productivity, Communication or Other. Answer "No" to every content question. Result is normally Everyone / PEGI 3. |
| **Target audience and content** | Age groups: **18 and over** only. Not designed to appeal to children. This keeps the app out of the Families policy, which restricts ad formats. |
| **Data safety** | See 1.3. |
| **Advertising ID** | **Yes**, the app uses an advertising ID. Purpose: **Advertising or marketing** (add **Analytics** and **Fraud prevention** if offered). The AdMob SDK adds the `AD_ID` permission automatically. |
| **Government apps** | No. |
| **Financial features** | "My app doesn't provide any financial features." MileSnap records expenses and income and shows estimates; it does not lend, bank, trade or give regulated advice. "Money owed" is a private note of what the user and people they know owe each other: it offers and arranges no loans and moves no money. Do not call MileSnap a loan app anywhere in the listing, or Play may apply its rules for lenders. |
| **Health** | No health features. |

Permissions: the build requests only Camera, foreground Location (precise and
approximate) and Notifications (asked for when the user switches reminders on, and used only
for reminders the phone makes itself). It blocks background location, storage, microphone and overlay
permissions, so the **Location permissions** and **Photo and video permissions**
declaration forms do not appear. If Play does ask, the answers are: location is used only
while the trip timer is on screen; photos come from the Android photo picker.

### 1.3 Data safety form

Play's definitions matter here: data is **collected** only if it leaves the device.
Trips, receipts, receipt photos, income, clients, money owed and the GPS readings stay on the phone, so
they are **not** declared. Reports and backup files leave it only when the user shares them,
which Play does not count as collection by the app. What is declared is what Google's SDKs inside the app transmit.

Top-level questions:

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** |
| Do you provide a way for users to request that their data is deleted? | **No** (the app holds no account or server-side data; users delete on-device data in Settings) |

Data types to declare. For each one: **Collected = Yes**, **Shared = Yes**, processed
ephemerally = No, **collection is required** (users cannot turn it off).

| Data type (Play's category) | Source | Purposes to tick |
|---|---|---|
| Location › **Approximate location** | AdMob (derived from IP address) | Advertising or marketing, Analytics, Fraud prevention |
| App activity › **App interactions** | AdMob (ad views and taps) | Advertising or marketing, Analytics, Fraud prevention |
| App info and performance › **Crash logs** | AdMob | Analytics |
| App info and performance › **Diagnostics** | AdMob, ML Kit (performance metrics) | Analytics |
| Device or other IDs › **Device or other IDs** | AdMob (advertising ID, app set ID), ML Kit (per-installation ID) | Advertising or marketing, Analytics, Fraud prevention |

Do **not** tick: Precise location, Photos, Financial info, Files and docs, Personal info.
They never leave the device.

Google publishes the authoritative lists and updates them when SDKs change. Compare your
answers with both pages on the day you submit:

- AdMob: https://developers.google.com/admob/android/privacy/play-data-disclosure
- ML Kit: https://developers.google.com/ml-kit/android-data-disclosure

If you ever ship the optional cloud sync in `docs/SUPABASE_SYNC.md`, this form and the
privacy policy must both change first.

### 1.4 Store settings and main listing

**Grow users › Store presence › Store settings**: category **Finance** (alternative:
Business), tags such as *Mileage tracker*, *Expense tracker*, contact email, website
`https://milesnap-rho.vercel.app`.

**Grow users › Store presence › Main store listing** (en-US). Limits: title 30
characters, short description 80, full description 4,000.

| Field | Text |
|---|---|
| App name | `MileSnap: Mileage & Receipts` |
| Short description | `Free mileage tracker & receipt scanner. IRS rate built in. Export tax reports.` |

Full description (edit freely; keep the first two lines, they carry the keywords):

```text
MileSnap is the free mileage tracker and receipt scanner for freelancers, gig workers, delivery drivers and independent contractors.

Log business miles in seconds, scan receipts with your camera, and see your mileage deduction add up at the current IRS standard mileage rate.

MILEAGE LOG
• Add a trip in a few taps: from, to, distance, business or personal
• Optional GPS trip timer measures the distance while the app is open
• Deduction calculated automatically for every business trip
• IRS (US), HMRC (UK) and CRA (Canada) rates built in, or set your own
• Keep a regular trip and log it again with one tap
• Cars, vans, motorbikes and bicycles, with odometer readings

RECEIPT SCANNER
• Snap a receipt and the merchant, date and total are filled in for you
• Text is read on your phone. Your receipts are not uploaded
• Sort into Fuel, Vehicle upkeep, Tolls and parking, Meals, Tools, Supplies, Software and Other

TAX-TIME REPORTS
• Monthly and tax-year summaries with estimated tax savings
• Export a clean PDF or CSV for your accountant or your own records
• Make a separate claim for each client
• Log income and see roughly what to set aside for tax
• Note money you lent or borrowed, and take off each repayment
• Compare this year with last year, month by month
• Search and edit your full history

PRIVATE BY DESIGN
• Works offline. No account, no sign-up
• Your log stays on your device
• Save a backup file, photos included, and restore it on a new phone, free

MileSnap is free and supported by ads. Exporting a report or scanning more than five receipts a day asks you to watch one short ad.

MileSnap provides estimates only and is not tax advice. Confirm rates and eligibility with a qualified tax professional.
```

Graphics:

| Asset | Requirement | Source |
|---|---|---|
| App icon | 512 × 512 PNG | Export from `assets/brand/icon.svg` (a placeholder mark; replace it if you have a real logo) |
| Feature graphic | 1024 × 500 PNG or JPG | Make one from `assets/illustrations/road.svg` on `#FFED00`, with the icon and the line "Every mile is money." in Overpass Black. Colours and type are in `DESIGN.md`. |
| Phone screenshots | 2 to 8, 9:16, at least 1080 px wide for promotion eligibility | Take on a phone running a debug build, which starts with sample data (invented merchant names) |

Recommended screenshot order: Dashboard, Log a trip with the deduction sign, Receipts, Tax
report, History. The app follows the phone's light or dark theme; capture one theme for the
whole set.
Switch region in Settings before capturing each market's set (section 3.3).

---

## 2. AdMob production setup

### 2.1 Add the app and create ad units

**AdMob › Apps › Add app**: platform Android. "Is the app listed on a supported app
store?" **No** for now. Name it MileSnap. Copy the **App ID** (`ca-app-pub-…~…`).

**Apps › MileSnap › Ad units › Add ad unit**, three times:

| Format | Suggested name | Settings | Goes in `.env` as |
|---|---|---|---|
| Banner | `milesnap_banner_home` | defaults | `ADMOB_BANNER_UNIT_ID` |
| Interstitial | `milesnap_interstitial` | defaults | `ADMOB_INTERSTITIAL_UNIT_ID` |
| Rewarded | `milesnap_rewarded_unlock` | Reward amount `1`, reward item `unlock` | `ADMOB_REWARDED_UNIT_ID` |

The app decides what a reward unlocks (one export, or ten scans), so the reward amount in
AdMob is only a label.

### 2.2 Consent messages (required for the consent flow to appear)

The app calls Google's User Messaging Platform before loading any ad, but the form itself
is configured in AdMob. Without a published message, EEA and UK users are shown no form
and only limited ads.

**AdMob › Privacy & messaging**:

1. **European regulations** › Create message. Select the MileSnap app, add your privacy
   policy URL, keep the "Consent / Do not consent / Manage options" choices, publish.
   This covers the EEA, the UK and Switzerland.
2. **US state regulations** › Create message, select the app, publish. This adds the
   "Do Not Sell or Share" opt-out where state law requires it.

The app shows **Settings › Ad privacy choices** whenever Google reports that the user can
change a choice.

### 2.3 app-ads.txt

1. In **AdMob › Apps › View all apps › app-ads.txt**, open "How to set up app-ads.txt"
   and copy your line. It looks like `google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0`.
2. Replace the comment block in `site/app-ads.txt` with that line, commit and push. Vercel
   redeploys the site.
3. Check `https://milesnap-rho.vercel.app/app-ads.txt` in a browser.
4. The Play listing's **Website** field must be exactly the site that serves the file
   (set in 1.4). AdMob reads the website from the Play listing, then crawls
   `/app-ads.txt` on it. Verification can take a day or more after the listing is live.

### 2.4 Switch from test IDs to production IDs

```bash
cp .env.example .env
```

Fill in `.env`:

```dotenv
APP_ANDROID_PACKAGE=com.yourcompany.milesnap
APP_VERSION_NAME=1.0.0
APP_VERSION_CODE=1
ADMOB_ANDROID_APP_ID=ca-app-pub-XXXXXXXXXXXXXXXX~XXXXXXXXXX
ADMOB_BANNER_UNIT_ID=ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX
ADMOB_INTERSTITIAL_UNIT_ID=ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX
ADMOB_REWARDED_UNIT_ID=ca-app-pub-XXXXXXXXXXXXXXXX/XXXXXXXXXX
PRIVACY_POLICY_URL=https://milesnap-rho.vercel.app/privacy
SUPPORT_EMAIL=you@example.com
```

`.env` is git-ignored. Never commit it and never paste these IDs into source files.

How the safety net works (`src/ads/config.ts`): production units are used only in a
**release** build that has a real App ID **and** all three unit IDs in the right format.
A debug build, a missing ID or a malformed ID silently falls back to Google's test units.

Protect the account from invalid traffic:

- Before installing a production build on your own phone, add the phone under
  **AdMob › Settings › Test devices**. It then receives test ads from the real units.
- Never tap live ads in your own app, and do not ask friends or testers to.
- New ad units can show no ads for the first hours. That is normal.

### 2.5 Link the Play listing once the app is live

After the Production release is published: **AdMob › Apps › View all apps › MileSnap ›
App settings › App store details › Add**, search for the package name and confirm. AdMob
then reviews the app; ad serving is limited until that review and the app-ads.txt check
pass. Also set up **Payments** (address verification PIN and tax info) so earnings can be
paid out.

---

## 3. Global rollout and Tier-1 targeting

### 3.1 Release to every country

Each track has its own country list. For Production: **Test and release › Production ›
Countries / regions › Add countries / regions › select all › Save**. Do the same on the
closed-testing track so testers anywhere can install.

The app handles any region without extra work: the US, UK and Canada get official rates;
India gets rupees, a tax year from 1 April, GST on receipts and a choice between actual
vehicle costs and an own rate per km; every other country starts in "Somewhere else" with a
custom rate, the local distance unit, and EUR or AUD picked from the device where they apply.

### 3.2 Two tools, two purposes

| Tool | Chosen by | Use it for |
|---|---|---|
| **Translations** of the main listing (en-GB, en-CA) | The user's device language | Spelling. A British phone anywhere in the world sees "kilometres" and "personalised". |
| **Custom store listings** | The user's country | Market-specific message and screenshots: the tax authority, currency and season. |

Add both. A user in the UK with an en-GB phone sees the UK custom listing; the en-GB
translation catches British-English users elsewhere (Ireland, Australia).

**Translations:** Main store listing › Manage translations › add **English (United
Kingdom) – en-GB** and **English (Canada) – en-CA**, then paste the adapted text below.

**Custom store listings:** Grow users › Store presence › Store listings › **Create custom
store listing**. Create four, each targeted by **Country / region**:

| Listing name | Target country | Base language |
|---|---|---|
| `us-irs` | United States | en-US |
| `uk-hmrc` | United Kingdom | en-GB |
| `ca-cra` | Canada | en-CA (add fr-CA later if you translate the app) |
| `in-gst` | India | en-IN |

### 3.3 Copy and screenshots per market

| | United States | United Kingdom | Canada |
|---|---|---|---|
| App name (≤30) | `MileSnap: Mileage & Receipts` | `MileSnap: Mileage & Receipts` | `MileSnap: Mileage & Receipts` |
| Short description (≤80) | `Free mileage tracker & receipt scanner. IRS rate built in. Export tax reports.` | `Free mileage log & receipt scanner. HMRC 55p rate built in. Tax-return ready.` | `Free mileage log & receipt scanner. CRA per-km rate built in. Tax reports.` |
| First line of description | `…see your mileage deduction add up at the current IRS standard mileage rate.` | `…see your mileage allowance add up at HMRC's approved rate: 55p a mile for the first 10,000 miles.` | `…see your vehicle expenses add up at the CRA's per-kilometre rate.` |
| Words to use | miles, deduction, 1099, Schedule C, self-employed, gig, rideshare, delivery driver, write-off | miles, mileage allowance, self-employed, sole trader, Self Assessment, HMRC, expenses, pence per mile | kilometres, km, self-employed, T2125, CRA, logbook, business expenses |
| Spelling | personalized, organize, check | personalised, organise, cheque | kilometres, cheque, colour |
| Screenshots | Region United States: `$`, miles, "IRS standard mileage rate" | Region United Kingdom: `£`, miles, "HMRC mileage allowance" | Region Canada: `CA$`, km, "CRA automobile allowance rate" |

To capture each set: in a debug build open **Settings › Region**, pick the country, then
screenshot Dashboard, the trip page, Receipts and the export summary. Dates switch format with the
region as well (month-first for the US and Canada, day-first for the UK).

**India (`in-gst`)**, in the same rows:

| Field | Text |
|---|---|
| App name (≤30) | `MileSnap: Km Log & Bills` |
| Short description (≤80) | `Free km log & bill scanner. Actual costs or your own ₹/km. GST noted. PDF, CSV` |
| First lines of description | `…log business kilometres by car, bike or scooter, scan bills with the GST number and amount, and see the work share of your fuel and upkeep. India has no official per-kilometre rate for self-employed people, so MileSnap never shows one: use your actual costs, or your own rate.` |
| Words to use | kilometres, km, petrol, bike, scooter, bills, GST, freelancer, gig worker, delivery partner, ITR, chartered accountant, financial year |
| Spelling | personalised, organise, kilometres |
| Screenshots | Region India: `₹1,25,000.00`, km, "Tax year 2026-27", a bill with its GST number, the odometer page |

Have a chartered accountant read the India wording in the app and this listing before you
publish. Two things matter most: people on the presumptive scheme cannot claim vehicle costs
as well, and the app lists GST without saying whether it can be claimed.

Only name a tax authority to describe the rate the app applies. Do not imply that the
IRS, HMRC or the CRA endorse the app, and do not use their logos; Play removes listings
that suggest government affiliation.

### 3.4 Tax-season timing

Search demand for these keywords is seasonal. Refresh the short description and first
screenshot shortly before each peak.

| Market | Peak | Hook |
|---|---|---|
| US | January to 15 April; smaller peaks before quarterly estimated-tax dates (15 Apr, 15 Jun, 15 Sep, 15 Jan) | "Tax season ready", "Export your mileage log for Schedule C" |
| UK | December to 31 January (Self Assessment deadline); again around 5 April (tax-year end) | "Self Assessment ready", "New tax year, new log" |
| Canada | February to 30 April (payment deadline); self-employed filing by 15 June | "CRA-ready mileage log", "Tax-time report in one tap" |
| India | June to 31 August ([business returns without an audit](https://www.dailypioneer.com/news/non-audit-taxpayers-asked-to-file-itr-by-august-31)); again around 1 April (new tax year) | "ITR season ready", "New tax year, new km log" |

A new mileage rate is itself a reason to update: add the period in
`src/domain/regions.ts`, release, and mention the new rate in "What's new".

### 3.5 After launch

- **Statistics › Store listing conversion** by country shows whether each custom listing
  out-performs the main one. Use **Store listing experiments** to A/B test the icon and
  first screenshot.
- In AdMob, read eCPM by country and by format. Rewarded ads should lead; if the banner
  earns little in a market, that is expected.
- Reply to reviews. Play factors reply rate and rating into ranking.

---

## 4. Release build and submission

### 4.1 Create the upload keystore (once)

```bash
mkdir -p ~/keys
```

```bash
keytool -genkeypair -v -storetype PKCS12 -keystore ~/keys/milesnap-upload.jks -alias milesnap-upload -keyalg RSA -keysize 2048 -validity 10000
```

Choose a strong password and answer the identity questions. Back up the `.jks` file and
its password somewhere safe (a password manager). Keep it out of the repository; `*.jks`
is git-ignored as a second guard.

Add the signing details to your **user-level** Gradle file, `~/.gradle/gradle.properties`
(not the project's):

```properties
MILESNAP_UPLOAD_STORE_FILE=/home/you/keys/milesnap-upload.jks
MILESNAP_UPLOAD_STORE_PASSWORD=your-keystore-password
MILESNAP_UPLOAD_KEY_ALIAS=milesnap-upload
MILESNAP_UPLOAD_KEY_PASSWORD=your-keystore-password
```

Use the full absolute path. With a PKCS12 keystore the key password is the same as the
store password. `plugins/withReleaseSigning.js` wires these into the release build; if
they are missing, the bundle is signed with the debug key and Play will reject it.

### 4.2 Build the App Bundle

Requirements: Node 22, JDK 17, Android SDK with `ANDROID_HOME` set.

```bash
npm ci
```

```bash
npm run typecheck && npm run lint && npm test
```

```bash
npx expo prebuild --platform android --clean
```

```bash
cd android && ./gradlew bundleRelease
```

Output: `android/app/build/outputs/bundle/release/app-release.aab`. It contains native
code for four CPU types and is about 90 MB; Play delivers each phone only its own slice,
so the download is far smaller.

Confirm it is signed with your upload key, not the debug key:

```bash
keytool -printcert -jarfile android/app/build/outputs/bundle/release/app-release.aab
```

The owner line should show the name you entered in 4.1, not `CN=Android Debug`.

`npm run build:aab` runs the prebuild and bundle steps together. Re-run prebuild whenever
`.env` or `app.config.ts` changes: the package name, version and AdMob App ID are written
into `android/` at that point.

For every later upload, raise `APP_VERSION_CODE` by one in `.env` (and
`APP_VERSION_NAME` when users should see a new version), then prebuild and build again.

### 4.3 Upload to Internal testing first

**Test and release › Testing › Internal testing › Create new release.**

1. First release only: accept **Play App Signing** (Google holds the app signing key;
   your keystore is the upload key).
2. Upload `app-release.aab`, add release notes, **Next › Save and publish**.
3. On the **Testers** tab create an email list with your own address, save, and open the
   "Join on the web" link on your phone to install from Play.

Internal testing is available within minutes and needs no review.

### 4.4 Device checklist

Run this on the internal-testing build, with your phone registered as an AdMob test
device (2.4). These are the parts that could not be verified without a physical device.

You can make a first pass before you have a Play Console account, on the test build that CI
publishes (link in `README.md`, "Test build"). It only ever shows Google's test ads, so the
ad items are safe to tap there. Uninstall it before installing the internal-testing build:
the two are signed with different keys and Android will not install one over the other.

- [ ] First launch opens setup. The region preselected on the second page matches the phone's settings. Finish setup, close and reopen the app: it opens on the Dashboard.
- [ ] Fresh install again, tap **Skip**: the Dashboard uses the phone's region, currency and units.
- [ ] No consent form or ad appears during setup.
- [ ] Scroll Dashboard, Receipts and History with a few dozen entries: it stays smooth.
- [ ] Switch the phone between light and dark theme: every page follows and stays readable.
- [ ] Set the phone region to a EU country or the UK: the consent form appears before any ad.
- [ ] Banner shows at the bottom of Dashboard and History, and nowhere else.
- [ ] Open the Dashboard and watch the bottom row while the banner loads: the ad fills empty space and no row moves.
- [ ] In airplane mode, close and reopen the app: the empty space at the bottom of the Dashboard closes within ten seconds, and History opens without it.
- [ ] Log Mileage › GPS trip timer: allow location, drive or walk; distance increases; stopping opens the trip screen with the distance filled in.
- [ ] Log Mileage › Enter a trip: type a distance, the deduction sign updates, **Save trip** stays reachable above the keyboard.
- [ ] Receipts: scan a real receipt; merchant, date and total are filled in on the receipt screen; the photo is attached after saving.
- [ ] Import several photos at once; they arrive flagged "Review".
- [ ] After five scans, the sixth offers a rewarded ad; watching it adds ten scans.
- [ ] Export: choose a period; PDF and CSV both open the share sheet after a rewarded ad; the PDF reads correctly.
- [ ] Saving four entries in one session shows at most one interstitial, never on launch.
- [ ] Turn on airplane mode: logging, scanning and export all still work.
- [ ] Settings › Region › India: scan a real petrol bill and a restaurant bill. The rupee total, GST number and GST amount are filled in.
- [ ] Settings › Vehicles: add two odometer readings; the work share on the Dashboard follows them.
- [ ] Keep a trip, then log it again with one tap on Log Mileage. **Undo** removes it.
- [ ] Settings › Reminders: allow notifications, set a time two minutes ahead, lock the phone; the reminder arrives. Restart the phone; the next one still arrives.
- [ ] Money owed: add an entry with a day to pay it back tomorrow and tap Notify me on repayment days; at 9:00 the notification arrives, and a tap opens Money owed.
- [ ] Settings › Backup: save the file to Google Drive, delete everything, restore it: entries and photos are back.
- [ ] Settings › Delete everything I logged empties the app.

### 4.5 Closed testing (required for new personal accounts)

Personal developer accounts created after 13 November 2023 must run a **closed test with
at least 12 testers opted in for 14 consecutive days** before Play grants production
access. Organisation accounts are exempt. The Play Console dashboard shows which applies
to you.

1. **Testing › Closed testing › Create track** (or use the default "Alpha" track).
2. Add countries, add a tester list of at least 12 Google accounts, and share the opt-in link.
3. **Promote release** from Internal testing to Closed testing and send it for review.
4. Keep 12 or more testers opted in for 14 days in a row. Ship at least one update during
   the test; Play asks what you changed.
5. **Dashboard › Apply for production access** and answer the questions about your test.

### 4.6 Promote to Production

1. **Test and release › Production › Create new release › Add from library** (reuse the
   tested bundle) or **Promote release** from the closed track.
2. Confirm **Countries / regions** lists every country (3.1).
3. Choose a staged rollout, for example 20%, so a problem reaches few users. Raise it to
   100% after a day or two with no crash reports in **Monitor and improve › Android vitals**.
4. **Send for review.** First reviews commonly take a few days.

After the listing is live: link it in AdMob (2.5), confirm `app-ads.txt` shows as
authorised, and remove your phone from AdMob test devices only if you want to see live
ads (and then do not tap them).

---

## 5. Keeping it current

| When | Do |
|---|---|
| A tax authority publishes a new rate | Append a dated period in `src/domain/regions.ts`, update `RATES_REVIEWED_ON`, rebuild the website (it reads the same table), release. |
| Each Play target-API deadline (yearly, usually 31 August) | Upgrade the Expo SDK (`npx expo install expo@latest --fix`), rebuild, test, release. |
| You add any feature that sends user data off the device | Update the privacy policy and the Data safety form **before** releasing it. |

India needs no yearly rate, but recheck once a year that no official per-kilometre rate for
self-employed people has appeared, and that the presumptive-scheme note still holds.

Rates in this version were checked on 26 December 2026. At that date the IRS had not
published a 2027 standard mileage rate, so US trips dated in 2027 use $0.76 per mile until a
new period is added. Canada's 2027 rates (77¢, then 71¢ after 5,000 km) were
[announced on 22 December 2026](https://www.canada.ca/en/department-finance/news/2026/12/government-announces-the-2027-automobile-deduction-limits-and-expense-benefit-rates-for-businesses.html)
and are included. The UK table already includes the announced change to 35p after 10,000
miles from 6 April 2027; confirm it took effect before relying on it.

---

## 6. iPhone and the App Store

The same code builds for iOS. Apple controls how it reaches a phone, so there are two routes.

### 6.1 Try it on your own iPhone, free

Works from a Windows or Mac computer with a normal Apple ID. The app stops opening after 7
days and has to be installed again.

1. Download `milesnap-test.ipa` from https://github.com/git-nash-init/app/releases/tag/test-build
2. Install [Sideloadly](https://sideloadly.io) on the computer and connect the iPhone by cable.
3. Drag the `.ipa` into Sideloadly, enter an Apple ID and press **Start**. It signs the app
   with that Apple ID. This is a third-party tool; consider a separate Apple ID for it.
4. On the iPhone: **Settings › General › VPN & Device Management**, trust the Apple ID, then
   turn on **Settings › Privacy & Security › Developer Mode** and restart.

### 6.2 TestFlight and the App Store

Needs an [Apple Developer Program](https://developer.apple.com/programs/) membership (99 USD
a year) and either a Mac with Xcode or Expo's cloud build service.

1. Set `APP_IOS_BUNDLE_ID` in `.env`. Permanent after the first upload.
2. In AdMob, add a **separate iOS app** with its own three ad units and set the
   `ADMOB_IOS_…` values.
3. In App Store Connect: **Apps › + › New App**, choose the bundle ID.
4. Build, sign and upload from Windows, Linux or Mac:

```bash
npx eas-cli@latest build --platform ios --profile production
```

```bash
npx eas-cli@latest submit --platform ios
```

   The first run asks you to sign in to Expo and Apple and offers to create the
   certificates and an `eas.json`. It also prints a project ID to paste into
   `app.config.ts` under `extra.eas.projectId`. Values from `.env` are not uploaded: add them to the
   build with `npx eas-cli@latest env:create`.
5. Test with **TestFlight**, then fill in the App Store listing. For **App Privacy**, declare
   what AdMob collects, using
   [Google's list for iOS](https://developers.google.com/admob/ios/privacy/data-disclosure);
   trips, receipts and photos stay on the phone and are not declared.
6. Submit for review.

The app does not ask for Apple's tracking permission, so ads on iPhone run without the
advertising identifier. That keeps the App Privacy answers simpler and usually earns less per
ad than asking would.
