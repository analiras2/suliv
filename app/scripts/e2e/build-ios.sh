#!/usr/bin/env bash
# Builds the Release simulator app that the Maestro flows drive and installs it on the booted
# simulator. Release embeds the JS bundle, so the EXPO_PUBLIC_* values below are baked in and no
# Metro server is needed. Ad-hoc signing is required: unsigned builds lose their Keychain
# entitlements and expo-secure-store (the session store) fails, leaving the app on the splash.
# ios/ is git-ignored; nothing versioned changes.
set -euo pipefail

cd "$(dirname "$0")/../../ios"
UDID="${1:-$(xcrun simctl list devices booted | grep -oE '[0-9A-F-]{36}' | head -1)}"
[[ -n "$UDID" ]] || { echo "Boot a simulator first (iOS 17.5 recommended; Maestro's driver fails on 26+)" >&2; exit 2; }

EXPO_PUBLIC_SUPABASE_URL=http://localhost:54431 \
EXPO_PUBLIC_SUPABASE_ANON_KEY=local \
EXPO_PUBLIC_API_URL=http://localhost:3000 \
EXPO_PUBLIC_CLOUDINARY_URL=http://localhost:54431 \
EXPO_PUBLIC_E2E_SKIP_IMAGE_PICKER=true \
xcodebuild -workspace suliv.xcworkspace -scheme suliv -configuration Release -sdk iphonesimulator \
  -destination "id=$UDID" -derivedDataPath build/e2e \
  CODE_SIGN_IDENTITY="-" CODE_SIGNING_REQUIRED=YES CODE_SIGNING_ALLOWED=YES build

xcrun simctl install "$UDID" build/e2e/Build/Products/Release-iphonesimulator/suliv.app
echo "installed com.anonymous.suliv on $UDID"
