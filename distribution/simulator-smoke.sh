#!/bin/bash
set -euo pipefail
out="$PWD/artifacts/simulator"
mkdir -p "$out"
work=$(mktemp -d)
ditto -x -k packages/apple/Simulator.zip "$work"
bundle=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$work/App.app/Info.plist")
test "$bundle" = app.photonarium.lab
xcrun simctl list devices available -j > "$out/devices.json"

check_device() (
  family=$1
  id=$(node distribution/simulator-device.mjs "$out/devices.json" "$family")
  xcrun simctl boot "$id"
  trap 'xcrun simctl shutdown "$id" || true' EXIT
  xcrun simctl bootstatus "$id" -b
  xcrun simctl install "$id" "$work/App.app"
  launch=$(xcrun simctl launch "$id" "$bundle")
  echo "$family $id $launch" | tee "$out/$family.txt"
  pid=${launch##* }
  [[ "$pid" =~ ^[0-9]+$ ]]
  sleep 12
  xcrun simctl io "$id" screenshot "$out/$family.png"
  # A successful launch alone misses crashes during initial WebView loading.
  ps -p "$pid" -o command= | grep -F 'App.app/App' >> "$out/$family.txt"
)

status=0
for family in iPhone iPad; do
  set +e
  (set -e; check_device "$family")
  code=$?
  set -e
  if [[ $code != 0 ]]; then status=1; fi
done
exit "$status"
