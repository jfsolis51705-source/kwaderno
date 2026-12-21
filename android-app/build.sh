#!/bin/sh
# Build KELSON.apk: the offline edition (gh-pages app/ + icons/) inside a small Android WebView shell.
# Needs: JDK, Android SDK platform 34 + build-tools 35 (Google's SDK license), a release keystore (never committed).
# DEMO=1 builds the KELSON Demo app (com.kelson.demo, android-app/demo/): the store screens, filled with the demo store; KELSON-Demo.apk.
# ADMIN=1 builds the KELSON Super Admin app instead (com.kelson.admin, android-app/admin/): the Super Admin terminal from
#   <gh-pages>/admin-app/ (made by admin-terminal/build-app.py) in the same shell; output KELSON-Admin.apk.
# Live talk's engine (LiteRT-LM) is fetched at pinned versions by talk/get.sh into TALK (default <OUT>/talk). Needs JDK 25.
# Usage: [ADMIN=1] [AILIB=libkelsonai.so] [AIMODEL=<dir with the two KELSON AI .gguf files>] SDK=... SITE=<gh-pages checkout> KS=<keystore.jks> KSPASS=<file with the password> OUT=<dir> sh android-app/build.sh
set -e
HERE=$(cd "$(dirname "$0")" && pwd); BT=$SDK/build-tools/35.0.0; JAR=$SDK/platforms/android-34/android.jar; W=$OUT/work
mkdir -p "$W/assets/www" "$W/res/mipmap-xxxhdpi" "$W/res/mipmap-xxhdpi" "$W/classes"
cp -r "$HERE/res/values" "$W/res/"
if [ -n "$ADMIN" ]; then MAN="$HERE/admin/AndroidManifest.xml"; NAME=KELSON-Admin.apk; cp "$HERE/admin/strings.xml" "$W/res/values/strings.xml"
  cp "$SITE/admin-app/icon-192.png" "$W/res/mipmap-xxxhdpi/ic_launcher.png"; cp "$SITE/admin-app/icon-192.png" "$W/res/mipmap-xxhdpi/ic_launcher.png"
  cp -r "$SITE/admin-app" "$W/assets/www/app"
elif [ -n "$DEMO" ]; then MAN="$HERE/demo/AndroidManifest.xml"; NAME=KELSON-Demo.apk; cp "$HERE/demo/strings.xml" "$W/res/values/strings.xml"
  cp "$SITE/icons/icon-192.png" "$W/res/mipmap-xxxhdpi/ic_launcher.png"; cp "$SITE/icons/icon-192.png" "$W/res/mipmap-xxhdpi/ic_launcher.png"
  cp -r "$SITE/app" "$W/assets/www/"; cp -r "$SITE/icons" "$W/assets/www/"
else MAN="$HERE/AndroidManifest.xml"; NAME=KELSON.apk
  cp "$SITE/icons/icon-192.png" "$W/res/mipmap-xxxhdpi/ic_launcher.png"; cp "$SITE/icons/icon-192.png" "$W/res/mipmap-xxhdpi/ic_launcher.png"
  cp -r "$SITE/app" "$W/assets/www/"; cp -r "$SITE/icons" "$W/assets/www/"; fi
# optional on-phone reader (built by android-app/ai/build.sh); an asset, not lib/, so the APK still installs on 32-bit phones
if [ -n "$AILIB" ]; then mkdir -p "$W/assets/ai"; cp "$AILIB" "$W/assets/ai/libkelsonai.so"; fi
# Live talk's engine: also assets (loaded only on 64-bit phones); the Super Admin app doesn't carry it
TALK=${TALK:-$OUT/talk}; OUT="$TALK" sh "$HERE/talk/get.sh"
if [ -z "$ADMIN" ]; then mkdir -p "$W/assets/talk"; cp "$TALK/lib/"*.so "$W/assets/talk/"; cp "$TALK/lib/LICENSE" "$W/assets/talk/LICENSE.txt"; fi
"$BT/aapt2" compile --dir "$W/res" -o "$W/res.zip"
"$BT/aapt2" link -o "$W/base.apk" -I "$JAR" --manifest "$MAN" --custom-package com.kelson.store -A "$W/assets" "$W/res.zip" --min-sdk-version 24 --target-sdk-version 34 \
  --version-code "${VCODE:-1}" --version-name "${VNAME:-1.0}" --java "$W/gen"
CP=$(ls "$TALK/jars/"*.jar | tr '\n' ':')
javac -nowarn --release 8 -cp "$JAR:$CP" -d "$W/classes" $(find "$HERE/src" "$W/gen" -name '*.java')
(cd "$W/classes" && jar cf ../classes.jar .)
java -cp "$TALK/get/r8-9.6.3.jar" com.android.tools.r8.D8 --release --lib "$JAR" --min-api 24 --output "$W" "$W/classes.jar" "$TALK/jars/"*.jar
mv "$W/base.apk" "$W/unsigned.apk"; (cd "$W" && zip -q -j unsigned.apk classes*.dex)
# "with KELSON AI" edition: the model files go in as 256 MB stored (uncompressed) pieces; the app copies them out once, checked by SHA-256
if [ -n "$AIMODEL" ]; then mkdir -p "$W/m/assets/ai-model"
  for f in gemma-4-E2B-it-Q4_0.gguf mmproj-gemma-4-E2B-it-Q8_0.gguf; do split -b 256M -d -a 3 "$AIMODEL/$f" "$W/m/assets/ai-model/$f-"; done
  for x in "$W/m/assets/ai-model/"*; do mv "$x" "$x.kai"; done
  cp "$HERE/ai/MODEL-LICENSE.txt" "$W/m/assets/ai-model/LICENSE.txt"
  (cd "$W/m" && zip -q -0 -r ../unsigned.apk assets/ai-model); rm -rf "$W/m"; fi
"$BT/zipalign" -p -f 4 "$W/unsigned.apk" "$W/aligned.apk"; rm -f "$W/unsigned.apk"
"$BT/apksigner" sign --ks "$KS" --ks-pass "file:$KSPASS" --out "$OUT/$NAME" "$W/aligned.apk"; rm -f "$W/aligned.apk"
echo "built $OUT/$NAME"
