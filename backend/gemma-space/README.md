---
title: KELSON reader
emoji: 📄
colorFrom: green
colorTo: blue
sdk: docker
app_port: 7860
pinned: false
license: apache-2.0
---

# KELSON reader (private)

Gemma 4 E2B (Apache-2.0, `ggml-org/gemma-4-E2B-it-GGUF`, pinned and SHA-256 checked) on llama.cpp (MIT, pinned commit),
reading store photos (receipts, bills, handwritten notes) for KELSON. Kept **private**: only KELSON's reading server
calls it, with the owner's Hugging Face token. Photos are not stored; only text is returned.

Source: `backend/gemma-space/Dockerfile` in the KELSON repo (the only file the Space needs; it downloads the rest, pinned and checked). Free CPU hardware (2 CPUs): about 20 s a photo (18 s in KELSON's 2-CPU test); the Space sleeps after
48 h without use and wakes on the next read (1–2 min).
