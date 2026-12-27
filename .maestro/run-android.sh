#!/usr/bin/env bash
# Installs the release APK on the running emulator, drives it with Maestro and records
# screenshots, crashes and scrolling frame times in maestro-out/.
set -uo pipefail
APP=com.milesnap.app
OUT="$PWD/maestro-out"
FLOWS="$PWD/.maestro"
mkdir -p "$OUT"
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_DRIVER_STARTUP_TIMEOUT=180000

NEW="${APK:-android/app/build/outputs/apk/release/app-release.apk}"
adb install -r "${OLD_APK_FILE:-$NEW}"
# The emulator's own home screen can freeze while it boots, and its dialog then covers the
# app. Freezes of MileSnap itself are still caught from the log at the end.
adb shell settings put global hide_error_dialogs 1
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null 2>&1 || true
sleep 20
adb logcat -c

# A steady drive north at about 20 m/s, one GPS reading a second, for as long as the test runs.
(
  lat=40000000
  while true; do
    adb emu geo fix -75.0 "$(printf '%d.%06d' $((lat / 1000000)) $((lat % 1000000)))" > /dev/null 2>&1
    lat=$((lat + 180))
    sleep 1
  done
) &
drive=$!
trap 'kill $drive 2> /dev/null' EXIT

run() {
  (cd "$OUT" && maestro test --debug-output "$OUT/debug-$1" "$FLOWS/$1.yaml") && return
  status=1
  # Whether the phone started the app, stopped it, or never got as far.
  echo "What the phone did with the app before $1 failed:"
  adb logcat -d -b events,system,crash -v time | grep "$APP" | tail -40 | cut -c1-220 || true
}

status=0
# People update from the published build, so their entries have to survive that.
if [ -n "${OLD_APK_FILE:-}" ]; then
  run upgrade-before
  adb install -r "$NEW"
  run upgrade-after
fi
[ $status -eq 0 ] && run smoke

if [ $status -eq 0 ]; then
  adb shell dumpsys gfxinfo $APP reset > /dev/null
  for _ in 1 2 3 4 5 6; do
    adb shell input swipe 540 1700 540 600 250
    adb shell input swipe 540 700 540 1800 250
  done
  adb shell dumpsys gfxinfo $APP | sed -n '/Total frames/,/99th/p' | tee "$OUT/frames.txt"
  # An ad may not push itself under a finger: its space has to be there, at full size, before it is.
  adb shell am force-stop $APP
  adb shell am start -W -n $APP/.MainActivity > /dev/null
  for look in 1 2 3 4 5 6 7 8; do
    adb exec-out screencap -p > "$OUT/15-ad-space-$look.png"
    adb shell uiautomator dump /sdcard/page.xml > /dev/null 2>&1 &&
      adb shell cat /sdcard/page.xml | grep -o 'resource-id="ad-banner"[^>]*bounds="[^"]*"' | grep -o '\[.*\]'
  done | tee "$OUT/ad-space.txt"
  echo "Places the ad's space was seen in: $(sort -u "$OUT/ad-space.txt" | wc -l)"
  if [ "$(sort -u "$OUT/ad-space.txt" | wc -l)" -gt 1 ]; then echo "The page moved when the ad came."; status=1; fi
  run export-offline
  # Each part starts the app afresh, so one failure does not hide the next.
  for part in features features-trips features-clients features-reminders features-backup features-income features-loans; do run $part; done
  # Switching reminders on has to leave alarms with the phone itself.
  adb shell dumpsys alarm | grep "expo.modules.notifications" | sort | uniq -c | tee "$OUT/alarms.txt"
  [ -s "$OUT/alarms.txt" ] || { echo "No reminder was scheduled."; status=1; }
  adb push "$FLOWS/fixtures/milesnap-backup-test.zip" /sdcard/Download/
  adb shell content call --method scan_volume --uri content://media --arg external_primary > /dev/null || true
  run restore

  # A repayment that is due has to be announced on its day. Last, because it moves the clock.
  run features-due
  if adb root > /dev/null 2>&1 && sleep 5 && adb wait-for-device; then
    adb shell settings put global auto_time 0
    adb shell input keyevent KEYCODE_HOME
    adb shell svc power stayon true
    adb shell input keyevent KEYCODE_WAKEUP
    # The app offers a day 30 days after the loan. Android gives itself an hour from nine to show it,
    # so the clock goes to just after that hour. Much later would not do: with the phone on for only
    # minutes, the end of the window would lie before it started, and Android then waits for ever.
    due=$(($(adb shell date +%s | tr -d '\r') + 30 * 86400))
    day=$(date -u -d "@$due" +%m%d) year=$(date -u -d "@$due" +%Y)
    announced() { adb shell dumpsys notification --noredact | grep -m1 "Meera is due to pay you back today"; }
    adb shell date "${day}0855${year}.00"
    sleep 10
    [ -z "$(announced)" ] || { echo "The repayment was announced too early."; status=1; }
    adb shell date "${day}1001${year}.00"
    shown=""
    for _ in $(seq 1 36); do
      shown=$(announced)
      [ -n "$shown" ] && break
      sleep 5
    done
    echo "Clock: $(adb shell date). Notification: ${shown:-none}"
    if [ -n "$shown" ]; then
      adb shell cmd statusbar expand-notifications
      run due-tapped
    else
      echo "The repayment was not announced."
      adb shell dumpsys alarm | grep -A6 "expo.modules.notifications" | head -40
      status=1
    fi
  else
    echo "Not checked: this emulator does not let the clock be moved."
  fi
fi

adb logcat -d -b crash > "$OUT/crash.txt"
adb logcat -d | grep -E "ReactNativeJS|FATAL|AndroidRuntime" > "$OUT/app-log.txt" || true
adb exec-out screencap -p > "$OUT/last-screen.png"
if adb logcat -d | grep -E "ANR in $APP"; then
  echo "The app froze (see above)."
  status=1
fi
if grep -q "$APP" "$OUT/crash.txt"; then
  echo "The app crashed:"
  cat "$OUT/crash.txt"
  status=1
fi
bash "$FLOWS/contact-sheet.sh" "$OUT"
exit $status
