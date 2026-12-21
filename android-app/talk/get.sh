#!/bin/sh
# Live talk's engine, LiteRT-LM (Google, Apache-2.0), at pinned versions, each file checked by SHA-256. Nothing here is committed.
# Usage: OUT=<dir> sh android-app/talk/get.sh   → <dir>/jars/*.jar (to compile with) and <dir>/lib/*.so (64-bit phones, go in the APK)
# With JVM=1 it also gets the computer build of the engine, for android-app/talk/TalkTest.java.
# The engine's classes are Java 25: use JDK 25 to compile and R8/D8 9.6+ (both used by android-app/build.sh).
set -e
OUT=${OUT:-$PWD/kelson-talk}; mkdir -p "$OUT/jars" "$OUT/lib" "$OUT/get"
G=https://dl.google.com/dl/android/maven2 C=https://repo1.maven.org/maven2
get() { # url sha256 → file
  f="$OUT/get/$(basename "$1")"; [ -f "$f" ] || curl -fsSL --retry 4 -o "$f" "$1"
  echo "$2  $f" | sha256sum -c - >/dev/null || { rm -f "$f"; echo "bad file: $1" >&2; exit 1; }; }
get "$G/com/google/ai/edge/litertlm/litertlm-android/0.21.0/litertlm-android-0.21.0.aar" d1a875b6087d9eacbc9bc08a8e516f3a4165184ab65b0a31cb4dfc22f086650b
get "$G/com/google/ai/edge/litert/litert-ynnpack/2.5.0/litert-ynnpack-2.5.0.aar" 65caeba494f78e7e7181a708eb670a4cd8ac7366b4e136e5f0ffbe1f0ce9aff4
get "$G/com/google/ai/edge/litert/litert-gpu/2.5.0/litert-gpu-2.5.0.aar" 9556fb717c5b250be58ec49ddfc7f8e50b987ebc085ccaa11ee0a05b57a77cd6
get "$C/com/google/code/gson/gson/2.14.0/gson-2.14.0.jar" 2cbd119bf1961c28788310963dc80ba65f58cdeec1dd139c8bdb1240faa2c36f
get "$C/org/jetbrains/kotlin/kotlin-stdlib/2.4.0/kotlin-stdlib-2.4.0.jar" ccb14ff83fabcb11458b798dbc9824748ccdffeec79c9aba789e6ed1cda86b1c
get "$C/org/jetbrains/kotlin/kotlin-reflect/2.4.0/kotlin-reflect-2.4.0.jar" f0d8e8908624eb4478bb131e9f887366680d2e239741195e548fa5c906963b90
get "$C/org/jetbrains/kotlinx/kotlinx-coroutines-core-jvm/1.11.0/kotlinx-coroutines-core-jvm-1.11.0.jar" d1d75aa01dffbb4d1c520e67e4c4e7f5f6174718e7cb4632412503f2f0e604fa
get "$C/org/jetbrains/kotlinx/kotlinx-coroutines-android/1.11.0/kotlinx-coroutines-android-1.11.0.jar" c2cb206d27017c7d1bf5ff179787397543d13748dbabb0d7237e1585e0b29044
get "$G/com/android/tools/r8/9.6.3/r8-9.6.3.jar" 1b6a1ae2e088c7821256c71e1e5df7b0d0b1e4ed397bede779bfe116754895ac
[ -z "$JVM" ] || get "$G/com/google/ai/edge/litertlm/litertlm-jvm/0.21.0/litertlm-jvm-0.21.0.jar" 0d7812e864b849f6b6a00aa5832ddca68711cdaecd30f15b25d7f1524ea7de91
cp "$OUT/get/"gson-*.jar "$OUT/get/"kotlin*.jar "$OUT/jars/"
unzip -o -q -p "$OUT/get/litertlm-android-0.21.0.aar" classes.jar > "$OUT/jars/litertlm.jar"
unzip -o -q -j "$OUT/get/litertlm-android-0.21.0.aar" 'jni/arm64-v8a/*.so' LICENSE -d "$OUT/lib"
unzip -o -q -j "$OUT/get/litert-ynnpack-2.5.0.aar" 'jni/arm64-v8a/*.so' -d "$OUT/lib"
unzip -o -q -j "$OUT/get/litert-gpu-2.5.0.aar" 'jni/arm64-v8a/*.so' -d "$OUT/lib"
echo "Live talk engine in $OUT"
