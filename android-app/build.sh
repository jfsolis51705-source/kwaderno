#!/bin/sh
# Build KELSON.apk: the offline edition (gh-pages app/ + icons/) inside a small Android WebView shell.
# Needs: JDK, Android SDK platform 34 + build-tools 35 (Google's SDK license), a release keystore (never committed).
# Usage: [AILIB=libkelsonai.so] SDK=... SITE=<gh-pages checkout> KS=<keystore.jks> KSPASS=<file with the password> OUT=<dir> sh android-app/build.sh
set -e
HERE=$(cd "$(dirname "$0")" && pwd); BT=$SDK/build-tools/35.0.0; JAR=$SDK/platforms/android-34/android.jar; W=$OUT/work
mkdir -p "$W/assets/www" "$W/res/mipmap-xxxhdpi" "$W/res/mipmap-xxhdpi" "$W/classes"
cp -r "$HERE/res/values" "$W/res/"; cp "$SITE/icons/icon-192.png" "$W/res/mipmap-xxxhdpi/ic_launcher.png"; cp "$SITE/icons/icon-192.png" "$W/res/mipmap-xxhdpi/ic_launcher.png"
cp -r "$SITE/app" "$W/assets/www/"; cp -r "$SITE/icons" "$W/assets/www/"
# optional on-phone reader (built by android-app/ai/build.sh); an asset, not lib/, so the APK still installs on 32-bit phones
if [ -n "$AILIB" ]; then mkdir -p "$W/assets/ai"; cp "$AILIB" "$W/assets/ai/libkelsonai.so"; fi
"$BT/aapt2" compile --dir "$W/res" -o "$W/res.zip"
"$BT/aapt2" link -o "$W/base.apk" -I "$JAR" --manifest "$HERE/AndroidManifest.xml" -A "$W/assets" "$W/res.zip" --min-sdk-version 24 --target-sdk-version 34 \
  --version-code "${VCODE:-1}" --version-name "${VNAME:-1.0}" --java "$W/gen"
javac -nowarn --release 8 -cp "$JAR" -d "$W/classes" $(find "$HERE/src" "$W/gen" -name '*.java')
(cd "$W/classes" && jar cf ../classes.jar .)
"$BT/d8" --lib "$JAR" --min-api 24 --output "$W" "$W/classes.jar"
cp "$W/base.apk" "$W/unsigned.apk"; (cd "$W" && zip -q -j unsigned.apk classes.dex)
"$BT/zipalign" -p -f 4 "$W/unsigned.apk" "$W/aligned.apk"
"$BT/apksigner" sign --ks "$KS" --ks-pass "file:$KSPASS" --out "$OUT/KELSON.apk" "$W/aligned.apk"
echo "built $OUT/KELSON.apk"
