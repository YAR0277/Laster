#!/usr/bin/env bash
# Builds a test APK of the Customer or Driver app on this computer (EAS local
# build), after raising the app's version. Versions are year.release: 26.1,
# 26.2, ... in 2026, then 27.1 for the first build of 2027. If the build fails,
# the version goes back to what it was.
#
#   npm run apk:customer          npm run apk:driver
#   PROFILE=production npm run apk:customer   (once Production is in use)
#   NO_BUMP=1 npm run apk:driver              (build again without a new version)
#
# The APK lands in ~/eas-builds/Laster-Customer.apk or Laster-Driver.apk, the
# names the website's Download page links to on GitHub Releases. The build
# works in ~/eas-builds/customer or driver, with temporary files in
# ~/eas-builds/tmp rather than /tmp.
#
# Gradle leaves background processes holding several GB of memory after a
# build; a second build straight after then failed while packaging the APK.
# So Gradle runs without its daemon, and any Gradle or Kotlin process this
# build started is stopped when it ends.
set -euo pipefail

case "${1:-}" in
  customer) dir=Customer; name=Laster-Customer ;;
  driver) dir=Driver; name=Laster-Driver ;;
  *) echo "Usage: $0 customer|driver" >&2; exit 1 ;;
esac
profile="${PROFILE:-preview}"
root="$(cd "$(dirname "$0")/.." && pwd)"
out="$HOME/eas-builds"
mkdir -p "$out/tmp"
cd "$root/$dir"

export TMPDIR="$out/tmp"
export JAVA_TOOL_OPTIONS="-Djava.io.tmpdir=$out/tmp"
export GRADLE_OPTS="-Dorg.gradle.daemon=false"
gradle_before=$(pgrep -f 'java.*(gradle|kotlin)' || true)

old=$(node -p 'require("./app.json").expo.version')
new="$old"

finish() {
  status=$?
  # Stop Gradle and Kotlin processes started during this build (not older ones).
  for pid in $(pgrep -f 'java.*(gradle|kotlin)' || true); do
    grep -qx "$pid" <<<"$gradle_before" || kill "$pid" 2>/dev/null || true
  done
  if [ $status -ne 0 ] && [ "$new" != "$old" ]; then
    sed -i "0,/\"version\": \"$new\"/s//\"version\": \"$old\"/" app.json
    echo "Build failed: version put back to $old." >&2
  fi
}
trap finish EXIT

if [ -z "${NO_BUMP:-}" ]; then
  # Same year: next release (26.1 -> 26.2). New year, or an older 1.0.x
  # version: release 1 of this year (-> 27.1).
  new=$(YEAR=$(date +%y) node -p '(v=>{const y=Number(process.env.YEAR); const m=/^(\d+)\.(\d+)$/.exec(v); return m && Number(m[1])===y ? `${y}.${Number(m[2])+1}` : `${y}.1`})(require("./app.json").expo.version)')
  # Change only the version line, so the rest of app.json keeps its layout.
  sed -i "0,/\"version\": \"$old\"/s//\"version\": \"$new\"/" app.json
fi

echo "Building $name $new ($profile)..."
EAS_LOCAL_BUILD_WORKINGDIR="$out/${1}" npx eas-cli@latest build \
  --platform android --profile "$profile" --local --non-interactive \
  --output "$out/$name.apk"

echo
echo "Done: $out/$name.apk (version $new)"
