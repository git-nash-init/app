#!/usr/bin/env bash
# Builds for the iPhone simulator, installs and drives the app with Maestro.
set -euo pipefail
OUT="$PWD/maestro-out"
FLOWS="$PWD/.maestro"
mkdir -p "$OUT"
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=240000

(cd ios && xcodebuild -workspace MileSnap.xcworkspace -scheme MileSnap -configuration Release \
  -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath build-sim \
  ARCHS=x86_64 ONLY_ACTIVE_ARCH=NO CODE_SIGNING_ALLOWED=NO COMPILER_INDEX_STORE_ENABLE=NO \
  build > "$OUT/xcodebuild-sim.log" 2>&1) || { grep -E "error:" "$OUT/xcodebuild-sim.log" | head -20; exit 1; }

curl -fsSL "https://get.maestro.mobile.dev" | bash
export PATH="$HOME/.maestro/bin:$PATH"
xcrun simctl list devices available | tee "$OUT/devices.txt"
DEVICE=$(xcrun simctl list devices available | grep -E "iPhone" | head -1 | grep -oE "[0-9A-F-]{36}")
xcrun simctl boot "$DEVICE" || true
xcrun simctl bootstatus "$DEVICE" -b
xcrun simctl install "$DEVICE" ios/build-sim/Build/Products/Release-iphonesimulator/MileSnap.app
(cd "$OUT" && maestro --device "$DEVICE" test --debug-output "$OUT/debug" "$FLOWS/smoke.yaml") || {
  xcrun simctl io "$DEVICE" screenshot "$OUT/last-screen.png" || true
  bash "$FLOWS/contact-sheet.sh" "$OUT"
  find ~/Library/Logs/DiagnosticReports -name "MileSnap*" -newer "$OUT/devices.txt" -exec head -c 6000 {} \; || true
  exit 1
}
status=0
(cd "$OUT" && maestro --device "$DEVICE" test --debug-output "$OUT/debug-repeat" "$FLOWS/repeat-trips.yaml") || status=1
for part in features features-trips features-clients features-reminders features-backup features-income; do
  (cd "$OUT" && maestro --device "$DEVICE" test --debug-output "$OUT/debug-$part" "$FLOWS/$part.yaml") || status=1
done
bash "$FLOWS/contact-sheet.sh" "$OUT"
exit $status
