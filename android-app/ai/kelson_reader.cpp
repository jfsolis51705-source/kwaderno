#include "kelson_reader.h"
#include "llama.h"
#include "mtmd.h"
#include "mtmd-helper.h"
#include <mutex>
#include <vector>

static llama_model * g_model = nullptr;
static llama_context * g_ctx = nullptr;
static mtmd_context * g_mtmd = nullptr;
static std::mutex g_mu;

static void quiet(ggml_log_level, const char *, void *) {}

bool kr_loaded() { return g_model && g_ctx && g_mtmd; }

void kr_unload() {
    std::lock_guard<std::mutex> lk(g_mu);
    if (g_mtmd) mtmd_free(g_mtmd);
    if (g_ctx) llama_free(g_ctx);
    if (g_model) llama_model_free(g_model);
    g_mtmd = nullptr; g_ctx = nullptr; g_model = nullptr;
}

std::string kr_load(const char * model_path, const char * mmproj_path, int threads) {
    std::lock_guard<std::mutex> lk(g_mu);
    if (g_model) return "";
    llama_log_set(quiet, nullptr);
    mtmd_helper_log_set(quiet, nullptr);
    llama_backend_init();
    auto mp = llama_model_default_params();
    mp.n_gpu_layers = 0;              // CPU: works on every phone
    g_model = llama_model_load_from_file(model_path, mp);
    if (!g_model) return "the reader model could not be loaded";
    auto cp = llama_context_default_params();
    cp.n_ctx = 4096; cp.n_batch = 1024; cp.n_threads = threads; cp.n_threads_batch = threads;
    g_ctx = llama_init_from_model(g_model, cp);
    if (!g_ctx) { llama_model_free(g_model); g_model = nullptr; return "not enough memory for the reader"; }
    auto mpar = mtmd_context_params_default();
    mpar.use_gpu = false; mpar.n_threads = threads; mpar.print_timings = false;
    g_mtmd = mtmd_init_from_file(mmproj_path, g_model, mpar);
    if (!g_mtmd) { llama_free(g_ctx); llama_model_free(g_model); g_ctx = nullptr; g_model = nullptr; return "the image part of the reader could not be loaded"; }
    return "";
}

std::string kr_generate(const char * image_path, const char * system, const char * user, int max_tokens, const std::function<bool(const std::string &)> & on_text) {
    std::lock_guard<std::mutex> lk(g_mu);
    if (!kr_loaded()) return "ERROR: reader not loaded";
    llama_memory_clear(llama_get_memory(g_ctx), true);
    const bool has_img = image_path && *image_path;
    mtmd_bitmap * bmp = nullptr;
    if (has_img) {
        auto bw = mtmd_helper_bitmap_init_from_file(g_mtmd, image_path, false, mtmd_helper_init_opt_default());
        if (!bw.bitmap) return "ERROR: the photo could not be opened";
        bmp = bw.bitmap;
    }
    // Gemma 4 turn format, thinking off (the model answers directly)
    std::string full;
    if (system && *system) full += std::string("<|turn>system\n") + system + "<turn|>\n";
    full += std::string("<|turn>user\n") + (has_img ? mtmd_default_marker() : "") + user + "<turn|>\n<|turn>model\n";
    mtmd_input_text txt{ full.c_str(), full.size(), true, true };
    mtmd_input_chunks * chunks = mtmd_input_chunks_init();
    const mtmd_bitmap * bms[1] = { bmp };
    int32_t rc = mtmd_tokenize(g_mtmd, chunks, &txt, bms, has_img ? 1 : 0);
    if (bmp) mtmd_bitmap_free(bmp);
    if (rc != 0) { mtmd_input_chunks_free(chunks); return "ERROR: the input could not be prepared"; }
    llama_pos n_past = 0;
    rc = mtmd_helper_eval_chunks(g_mtmd, g_ctx, chunks, 0, 0, 1024, true, &n_past);
    mtmd_input_chunks_free(chunks);
    if (rc != 0) return "ERROR: the photo could not be read";
    const llama_vocab * vocab = llama_model_get_vocab(g_model);
    llama_sampler * smp = llama_sampler_chain_init(llama_sampler_chain_default_params());
    llama_sampler_chain_add(smp, llama_sampler_init_greedy());   // same answer every time
    llama_batch b = llama_batch_init(1, 0, 1);
    std::string out; char piece[256];
    for (int i = 0; i < max_tokens; i++) {
        llama_token t = llama_sampler_sample(smp, g_ctx, -1);
        if (llama_vocab_is_eog(vocab, t)) break;
        int n = llama_token_to_piece(vocab, t, piece, sizeof(piece), 0, false);
        if (n > 0) out.append(piece, n);
        if (out.find("<turn|>") != std::string::npos) { out.erase(out.find("<turn|>")); break; }
        if (on_text && !on_text(out)) break;
        b.n_tokens = 1; b.token[0] = t; b.pos[0] = n_past++; b.n_seq_id[0] = 1; b.seq_id[0][0] = 0; b.logits[0] = 1;
        if (llama_decode(g_ctx, b) != 0) break;
    }
    llama_batch_free(b);
    llama_sampler_free(smp);
    // a "thought" block, if the model writes one, is not part of the answer
    auto th = out.find("<channel|>");
    if (out.rfind("<|channel>", 0) == 0 && th != std::string::npos) out = out.substr(th + 10);
    while (!out.empty() && (out[0] == '\n' || out[0] == ' ')) out.erase(0, 1);
    return out;
}
