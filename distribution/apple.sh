#!/bin/bash
set -euo pipefail
out="$PWD/packages/apple"
mkdir -p "$out"
cd mobile/ios/App
args=(-project App.xcodeproj -scheme App -configuration Release -destination generic/platform=iOS -archivePath "$RUNNER_TEMP/Lab.xcarchive" CURRENT_PROJECT_VERSION="$BUILD_NUMBER")
if [[ "$SIGN" != ios-* ]]; then
  xcodebuild "${args[@]}" CODE_SIGNING_ALLOWED=NO archive
  ditto -ck --keepParent "$RUNNER_TEMP/Lab.xcarchive" "$out/Unsigned-archive.zip"
  xcodebuild -project App.xcodeproj -scheme App -configuration Release \
    -destination 'generic/platform=iOS Simulator' -derivedDataPath "$RUNNER_TEMP/Sim" \
    CURRENT_PROJECT_VERSION="$BUILD_NUMBER" CODE_SIGNING_ALLOWED=NO build
  ditto -ck --keepParent "$RUNNER_TEMP/Sim/Build/Products/Release-iphonesimulator/App.app" "$out/Simulator.zip"
  exit
fi
: "${TEAM:?}" "${PROFILE:?}" "${P12:?}" "${PASSWORD:?}"
keychain="$RUNNER_TEMP/lab.keychain-db"
pw=$(openssl rand -hex 20)
security create-keychain -p "$pw" "$keychain"
trap 'security delete-keychain "$keychain"' EXIT
security unlock-keychain -p "$pw" "$keychain"
echo "$P12" | base64 -D > "$RUNNER_TEMP/key.p12"
security import "$RUNNER_TEMP/key.p12" -P "$PASSWORD" -A -k "$keychain"
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$pw" "$keychain"
security list-keychains -d user -s "$keychain"
echo "$PROFILE" | base64 -D > "$RUNNER_TEMP/app.mobileprovision"
security cms -D -i "$RUNNER_TEMP/app.mobileprovision" > "$RUNNER_TEMP/profile.plist"
uuid=$(plutil -extract UUID raw "$RUNNER_TEMP/profile.plist")
profiles="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
mkdir -p "$profiles"
cp "$RUNNER_TEMP/app.mobileprovision" "$profiles/$uuid.mobileprovision"
method=app-store-connect
if [[ "$SIGN" == ios-test ]]; then method=release-testing; fi
cat > "$RUNNER_TEMP/options.plist" <<EOF
<plist version="1.0"><dict>
<key>method</key><string>$method</string>
<key>destination</key><string>export</string>
<key>teamID</key><string>$TEAM</string>
<key>signingStyle</key><string>manual</string>
<key>provisioningProfiles</key><dict><key>app.photonarium.lab</key><string>$uuid</string></dict>
</dict></plist>
EOF
xcodebuild "${args[@]}" DEVELOPMENT_TEAM="$TEAM" CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY="Apple Distribution" PROVISIONING_PROFILE_SPECIFIER="$uuid" archive
xcodebuild -exportArchive -archivePath "$RUNNER_TEMP/Lab.xcarchive" -exportOptionsPlist "$RUNNER_TEMP/options.plist" -exportPath "$RUNNER_TEMP/export"
cp "$RUNNER_TEMP"/export/*.ipa "$out/"
