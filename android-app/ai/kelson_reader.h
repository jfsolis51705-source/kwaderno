// KELSON on-device AI: Gemma 4 (text + vision) via llama.cpp + mtmd. Photo and/or question in, text out. No network.
#pragma once
#include <string>
#include <functional>
// Loads the model once (kept in memory until kr_unload). Returns "" on success, else an error message.
std::string kr_load(const char * model_path, const char * mmproj_path, int threads);
// One answer from Gemma. image_path may be null or "" (chat only). system may be null or "".
// on_text gets the text so far (live preview); return false from it to stop. Returns the text, or "ERROR: …".
std::string kr_generate(const char * image_path, const char * system, const char * user, int max_tokens, const std::function<bool(const std::string &)> & on_text);
void kr_unload();
bool kr_loaded();
