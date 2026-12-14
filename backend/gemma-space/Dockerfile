# KELSON photo reader: Gemma 4 E2B on llama.cpp, in a PRIVATE Hugging Face Space (free CPU).
# Only KELSON's reading server (Supabase function kw-read) calls it, with the owner's Hugging Face token.
# One file: paste it as "Dockerfile" into a new private Docker Space; it fetches everything else, pinned and checked.
# Nothing is stored: each request carries a photo, the answer is text only, no logs of photos or text are written.
FROM ubuntu:24.04 AS build
RUN apt-get update && apt-get install -y --no-install-recommends git cmake build-essential ca-certificates && rm -rf /var/lib/apt/lists/*
# llama.cpp (MIT), pinned to the commit KELSON tested Gemma 4 reading with
ARG LLAMA_COMMIT=aace1f59402c58ada651eb08b736b2edaac597d0
RUN git init /src && cd /src && git remote add origin https://github.com/ggml-org/llama.cpp \
 && git fetch --depth 1 origin "$LLAMA_COMMIT" && git checkout FETCH_HEAD \
 && cmake -B build -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=ON -DGGML_NATIVE=OFF -DGGML_BACKEND_DL=ON -DGGML_CPU_ALL_VARIANTS=ON \
      -DLLAMA_CURL=OFF -DLLAMA_OPENSSL=OFF -DLLAMA_BUILD_TESTS=OFF -DLLAMA_BUILD_EXAMPLES=OFF \
 && cmake --build build -j"$(nproc)" --target llama-server \
 && mkdir -p /out && cp build/bin/llama-server build/bin/*.so* /out/ 2>/dev/null; cp LICENSE /out/LLAMA-CPP-LICENSE

FROM ubuntu:24.04
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl libgomp1 && rm -rf /var/lib/apt/lists/*
# Gemma 4 E2B (Apache-2.0): the same pinned files as the KELSON phone app, checked by SHA-256
ARG REV=2a8538c2e2d4687953a86c422c7c623cfd022880
RUN mkdir -p /models && cd /models \
 && curl -fL --retry 5 -o gemma-4-E2B-it-Q4_0.gguf "https://huggingface.co/ggml-org/gemma-4-E2B-it-GGUF/resolve/$REV/gemma-4-E2B-it-Q4_0.gguf" \
 && curl -fL --retry 5 -o mmproj-gemma-4-E2B-it-Q8_0.gguf "https://huggingface.co/ggml-org/gemma-4-E2B-it-GGUF/resolve/$REV/mmproj-gemma-4-E2B-it-Q8_0.gguf" \
 && echo "8e30dff3ac4c8434c49a7036fa15564bdbb6044e42bf04550bf1a096ad7e6a52  gemma-4-E2B-it-Q4_0.gguf" | sha256sum -c - \
 && echo "042cc2561806cd3b5cb5efb25cab76911e3100c43cc09d854904f921924b1429  mmproj-gemma-4-E2B-it-Q8_0.gguf" | sha256sum -c - \
 && curl -fL --retry 5 -o LICENSE.txt "https://raw.githubusercontent.com/jfsolis51705-source/kwaderno/83f89a22b208b9d464cc5be854e4246fc1394315/android-app/ai/MODEL-LICENSE.txt" \
 && echo "4f76e5deae2f5a20205099b7dd8b54adc47befbd987712492d8e63e4de1aa8fb  LICENSE.txt" | sha256sum -c -
COPY --from=build /out /opt/llama
RUN useradd -m -u 1000 user 2>/dev/null || true
USER 1000
ENV LD_LIBRARY_PATH=/opt/llama
EXPOSE 7860
# one photo at a time; no web page; no request logging
CMD ["/opt/llama/llama-server", "-m", "/models/gemma-4-E2B-it-Q4_0.gguf", "--mmproj", "/models/mmproj-gemma-4-E2B-it-Q8_0.gguf", \
     "--host", "0.0.0.0", "--port", "7860", "-c", "4096", "--parallel", "1", "--jinja", "--no-webui", "-n", "1500"]
