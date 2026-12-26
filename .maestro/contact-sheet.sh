#!/usr/bin/env bash
# Prints one small contact sheet of maestro-out/*.png to the log as base64, so a run can be
# reviewed from the log alone. Full-size screenshots are in the run's artifact.
cd "${1:-maestro-out}" || exit 0
ls ./*.png > /dev/null 2>&1 || exit 0
if ! command -v montage > /dev/null; then
  if command -v brew > /dev/null; then brew install -q imagemagick; else sudo apt-get install -qq -y imagemagick; fi > /dev/null 2>&1
fi
montage ./*.png -resize 230x -tile 9x -geometry +4+4 -background '#888888' -quality 62 contact-sheet.jpg || exit 0
echo "CONTACT-SHEET-BEGIN"
base64 < contact-sheet.jpg | tr -d '\n' | fold -w 4000
echo
echo "CONTACT-SHEET-END"
