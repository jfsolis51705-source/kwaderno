#include "kelson_reader.h"
#include <chrono>
#include <cstdio>
#include <fstream>
#include <sstream>
int main(int argc, char ** argv) {
    if (argc < 5) { fprintf(stderr, "usage: kr_test model mmproj image promptfile\n"); return 2; }
    auto t0 = std::chrono::steady_clock::now();
    std::string e = kr_load(argv[1], argv[2], 4); if (!e.empty()) { fprintf(stderr, "%s\n", e.c_str()); return 1; }
    auto t1 = std::chrono::steady_clock::now();
    std::ifstream f(argv[4]); std::stringstream ss; ss << f.rdbuf();
    std::string r = kr_generate(argv[3], argc > 5 ? argv[5] : nullptr, ss.str().c_str(), 300, nullptr);
    auto t2 = std::chrono::steady_clock::now();
    printf("[load %.1fs, read %.1fs]\n%s\n", std::chrono::duration<double>(t1 - t0).count(), std::chrono::duration<double>(t2 - t1).count(), r.c_str());
    kr_unload(); return 0;
}
