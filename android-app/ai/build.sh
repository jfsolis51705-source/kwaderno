#!/bin/sh
# Build KELSON AI's on-phone reader: libkelsonai.so (arm64 Android) and kr_test (this computer, for tests).
# It runs Gemma 4 E2B (Apache-2.0) with llama.cpp (MIT, pinned below), CPU only. The model itself is not built in:
# the app downloads it once, on the owner's request (android-app/src/com/kelson/store/KelsonAI.java pins the files).
# Usage: NDK=<android-ndk-r27c> OUT=<dir> sh android-app/ai/build.sh
# Then: AILIB=$OUT/libkelsonai.so sh android-app/build.sh (puts it in the APK as an asset).
set -e
HERE=$(cd "$(dirname "$0")" && pwd); OUT=${OUT:-$PWD/kelsonai-out}; mkdir -p "$OUT"
LLAMA_REV=aace1f59402c58ada651eb08b736b2edaac597d0
L=$OUT/llama.cpp
if [ ! -d "$L/.git" ]; then git clone --filter=blob:none https://github.com/ggml-org/llama.cpp "$L"; fi
(cd "$L" && git fetch -q origin "$LLAMA_REV" 2>/dev/null || true; git -c advice.detachedHead=false checkout -q "$LLAMA_REV")
# phones: ARMv8.2 with dot-product (KelsonAI.java checks /proc/cpuinfo for asimddp before loading it)
cmake -S "$HERE" -B "$OUT/android" -DCMAKE_TOOLCHAIN_FILE="$NDK/build/cmake/android.toolchain.cmake" -DANDROID_ABI=arm64-v8a -DANDROID_PLATFORM=android-24 \
  -DCMAKE_BUILD_TYPE=Release -DLLAMA_DIR="$L" -DGGML_CPU_ARM_ARCH=armv8.2-a+dotprod+fp16 >/dev/null
cmake --build "$OUT/android" -j4 --target kelsonai
"$NDK/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-strip" "$OUT/android/libkelsonai.so" -o "$OUT/libkelsonai.so"
cmake -S "$HERE" -B "$OUT/host" -DCMAKE_BUILD_TYPE=Release -DLLAMA_DIR="$L" >/dev/null
cmake --build "$OUT/host" -j4 --target kr_test && cp "$OUT/host/kr_test" "$OUT/"
cp "$L/LICENSE" "$OUT/llama.cpp-LICENSE"
echo "built $OUT/libkelsonai.so and $OUT/kr_test"
