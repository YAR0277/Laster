#!/usr/bin/env bash
# Builds a test APK of the Customer or Driver app on this computer (EAS local
# build), after raising the app's version by one (1.0.7 -> 1.0.8). If the build
# fails, the version goes back to what it was.
#
#   npm run apk:customer          npm run apk:driver
#   PROFILE=production npm run apk:customer   (once Production is in use)
#   NO_BUMP=1 npm run apk:driver              (build again without a new version)
#
# The APK lands in ~/eas-builds/Laster-Customer.apk or Laster-Driver.apk, the
# names the website's Download page links to on GitHub Releases.
set -euo pipefail

case "${1:-}" in
  customer) dir=Customer; name=Laster-Customer ;;
  driver) dir=Driver; name=Laster-Driver ;;
  *) echo "Usage: $0 customer|driver" >&2; exit 1 ;;
esac
profile="${PROFILE:-preview}"
root="$(cd "$(dirname "$0")/.." && pwd)"
out="$HOME/eas-builds"
mkdir -p "$out"
cd "$root/$dir"

old=$(node -p 'require("./app.json").expo.version')
new="$old"
if [ -z "${NO_BUMP:-}" ]; then
  new=$(node -p '(v=>{const p=v.split(".").map(Number); p[2]+=1; return p.join(".")})(require("./app.json").expo.version)')
  # Change only the version line, so the rest of app.json keeps its layout.
  sed -i "0,/\"version\": \"$old\"/s//\"version\": \"$new\"/" app.json
  trap 'if [ $? -ne 0 ]; then sed -i "0,/\"version\": \"$new\"/s//\"version\": \"$old\"/" app.json; echo "Build failed: version put back to $old." >&2; fi' EXIT
fi

echo "Building $name $new ($profile)..."
EAS_LOCAL_BUILD_WORKINGDIR="$out/${1}" npx eas-cli@latest build \
  --platform android --profile "$profile" --local --non-interactive \
  --output "$out/$name.apk"

echo
echo "Done: $out/$name.apk (version $new)"
