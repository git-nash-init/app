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
    [ "$result" = 0 ] && return 0
    if ! grep -q "iOS driver not ready" "$log"; then last_taps "$1"; return 1; fi
    echo "The test tool did not start; trying once more."
  done
  return 1
}
# What the phone itself did with each tap, to tell a tap that never came from one the app ignored.
xcrun simctl spawn "$DEVICE" log stream --level debug --style compact --predicate \
  'process == "MileSnap" AND subsystem == "com.apple.UIKit" AND category IN {"EventDispatch", "Gesture", "GestureEnvironment", "Gestures"}' \
  > "$OUT/touches.log" 2>&1 &
TOUCHES=$!
trap 'kill "$TOUCHES" 2> /dev/null || true' EXIT
# touches <screenshot> <seconds before> <seconds after>
touches() {
  local taken from to
  taken=$(stat -f %m "$1")
  from=$(date -r $((taken - $2)) "+%Y-%m-%d %H:%M:%S") to=$(date -r $((taken + $3)) "+%Y-%m-%d %H:%M:%S")
  echo "== $(basename "$1"), $from to $to"
  awk -v from="$from" -v to="$to" '($1 " " $2) >= from && ($1 " " $2) <= to && /to window:/' "$OUT/touches.log" | head -30 | cut -c1-23
}
# last_taps <flow>: the last steps of a failed flow beside the last touches that reached the app, two per tap.
last_taps() {
  local steps
  steps=$(find "$OUT/debug-$1" -name maestro.log | sort | tail -1)
  echo "Last steps of $1:"
  [ -z "$steps" ] || grep -E "(RUNNING|COMPLETED|FAILED)$" "$steps" | tail -12 | cut -c1-170 || true
  echo "Last touches that reached the app:"
  grep "to window:" "$OUT/touches.log" | tail -12 | cut -c1-23 || true
}
tap_report() {
  local shot
  echo "Touch log: $(wc -l < "$OUT/touches.log") lines. 02-region is a tap that worked, for comparison."
  for shot in $(find "$OUT" -name "02-region.png" -o -name "05-saved.png"); do touches "$shot" 8 3; done
  for shot in $(find "$OUT" -name "tap-lost-*.png" | head -4); do touches "$shot" 16 -1; done
}
status=0
# A failure here no longer hides the other parts: each starts the app afresh.
flow smoke || {
  status=1
  xcrun simctl io "$DEVICE" screenshot "$OUT/last-screen.png" || true
  find ~/Library/Logs/DiagnosticReports -name "MileSnap*" -newer "$OUT/devices.txt" -exec head -c 6000 {} \; || true
  # The other parts need the setup pages done; without this they would all fail for one reason.
  flow setup || true
}
flow repeat-trips || status=1
for part in features features-trips features-clients features-reminders features-backup features-income features-loans features-due; do
  flow "$part" || status=1
done
flow tap-check || status=1
tap_report || true
bash "$FLOWS/contact-sheet.sh" "$OUT"
exit $status
