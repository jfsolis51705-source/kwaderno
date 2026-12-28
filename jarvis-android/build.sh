#!/bin/sh
# Build JARVIS.apk with the plain Android SDK tools (no Gradle, no extra libraries), like android-app/build.sh.
# Needs: JDK 17+, Android SDK platform 34 + build-tools 35.0.0, and a keystore (never committed).
# Usage: SDK=<android sdk> KS=<keystore.jks> KSPASS=<file holding the password> OUT=<dir> sh jarvis-android/build.sh
set -e
HERE=$(cd "$(dirname "$0")" && pwd); BT=$SDK/build-tools/35.0.0; JAR=$SDK/platforms/android-34/android.jar; W=$OUT/jarvis-work
rm -rf "$W"; mkdir -p "$W/classes" "$W/gen"
"$BT/aapt2" compile --dir "$HERE/res" -o "$W/res.zip"
"$BT/aapt2" link -o "$W/base.apk" -I "$JAR" --manifest "$HERE/AndroidManifest.xml" "$W/res.zip" \
  --min-sdk-version 28 --target-sdk-version 34 --version-code "${VCODE:-1}" --version-name "${VNAME:-1.0}" --java "$W/gen"
javac -nowarn -Xlint:-options --release 11 -cp "$JAR" -d "$W/classes" $(find "$HERE/src" "$W/gen" -name '*.java')
(cd "$W/classes" && jar cf ../classes.jar .)
"$BT/d8" --lib "$JAR" --min-api 28 --output "$W" "$W/classes.jar"
cp "$W/base.apk" "$W/unsigned.apk"; (cd "$W" && zip -q -j unsigned.apk classes.dex)
"$BT/zipalign" -p -f 4 "$W/unsigned.apk" "$W/aligned.apk"
"$BT/apksigner" sign --ks "$KS" --ks-pass "file:$KSPASS" --out "$OUT/JARVIS.apk" "$W/aligned.apk"
echo "built $OUT/JARVIS.apk"
