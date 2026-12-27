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
# The simulator is slow to accept the test tool now and then; that says nothing about the app.
flow() {
  local log="$OUT/$1.log" try result
  for try in 1 2; do
    result=0
    (cd "$OUT" && maestro --device "$DEVICE" test --debug-output "$OUT/debug-$1" "$FLOWS/$1.yaml") 2>&1 | tee "$log" || result=1
    if [ "$result" = 0 ] || ! grep -q "iOS driver not ready" "$log"; then return "$result"; fi
    echo "The test tool did not start; trying once more."
  done
  return 1
}
flow smoke || {
  xcrun simctl io "$DEVICE" screenshot "$OUT/last-screen.png" || true
  bash "$FLOWS/contact-sheet.sh" "$OUT"
  find ~/Library/Logs/DiagnosticReports -name "MileSnap*" -newer "$OUT/devices.txt" -exec head -c 6000 {} \; || true
  exit 1
}
status=0
flow repeat-trips || status=1
for part in features features-trips features-clients features-reminders features-backup features-income features-loans features-due; do
  flow "$part" || status=1
done
# What the phone itself did with each tap, to tell a tap that never came from one the app ignored.
xcrun simctl spawn "$DEVICE" log stream --level debug --style compact --predicate \
  'process == "MileSnap" AND subsystem == "com.apple.UIKit" AND category IN {"EventDispatch", "Gesture", "GestureEnvironment", "Gestures"}' \
  > "$OUT/touches.log" 2>&1 &
TOUCHES=$!
flow tap-check || status=1
kill "$TOUCHES" || true
echo "Touch log: $(wc -l < "$OUT/touches.log") lines. Its start, for comparison:"
head -25 "$OUT/touches.log" | cut -c1-260
find "$OUT" -maxdepth 1 -name "tap-lost-*.png" | sort | head -4 | while read -r shot; do
  taken=$(stat -f %m "$shot")
  from=$(date -r $((taken - 16)) "+%Y-%m-%d %H:%M:%S") to=$(date -r $((taken - 1)) "+%Y-%m-%d %H:%M:%S")
  echo "== $(basename "$shot"), $from to $to"
  awk -v from="$from" -v to="$to" '($1 " " $2) >= from && ($1 " " $2) <= to' "$OUT/touches.log" | head -40 | cut -c1-260
done
bash "$FLOWS/contact-sheet.sh" "$OUT"
exit $status
