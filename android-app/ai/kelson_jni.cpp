// JNI glue: com.kelson.store.KelsonAI native methods → kelson_reader.
#include <jni.h>
#include <string>
#include "kelson_reader.h"

static std::string str(JNIEnv * env, jstring s) {
    if (!s) return "";
    const char * c = env->GetStringUTFChars(s, nullptr); std::string r(c ? c : ""); env->ReleaseStringUTFChars(s, c); return r;
}
static jstring jstr(JNIEnv * env, const std::string & s) {
    // NewStringUTF needs modified UTF-8; build from UTF-16 instead so any text (ñ, emoji) is safe
    std::u16string u; u.reserve(s.size());
    for (size_t i = 0; i < s.size();) {
        unsigned char c = s[i]; uint32_t cp; int n;
        if (c < 0x80) { cp = c; n = 1; } else if ((c >> 5) == 6) { cp = c & 0x1f; n = 2; } else if ((c >> 4) == 14) { cp = c & 0x0f; n = 3; } else if ((c >> 3) == 30) { cp = c & 0x07; n = 4; } else { i++; continue; }
        if (i + n > s.size()) break;
        bool bad = false; for (int k = 1; k < n; k++) { unsigned char d = s[i + k]; if ((d >> 6) != 2) { bad = true; break; } cp = (cp << 6) | (d & 0x3f); }
        i += bad ? 1 : n; if (bad) continue;
        if (cp >= 0x10000) { cp -= 0x10000; u.push_back((char16_t)(0xD800 + (cp >> 10))); u.push_back((char16_t)(0xDC00 + (cp & 0x3ff))); } else u.push_back((char16_t)cp);
    }
    return env->NewString((const jchar *)u.data(), (jsize)u.size());
}

extern "C" JNIEXPORT jstring JNICALL Java_com_kelson_store_KelsonAI_nLoad(JNIEnv * env, jclass, jstring model, jstring mmproj, jint threads) {
    return jstr(env, kr_load(str(env, model).c_str(), str(env, mmproj).c_str(), threads));
}
extern "C" JNIEXPORT void JNICALL Java_com_kelson_store_KelsonAI_nUnload(JNIEnv *, jclass) { kr_unload(); }

// partial text goes back through KelsonAI.onPartial(id, text) (returns false to stop)
extern "C" JNIEXPORT jstring JNICALL Java_com_kelson_store_KelsonAI_nGenerate(JNIEnv * env, jobject self, jstring id, jstring image, jstring system, jstring user, jint max_tokens) {
    jclass cls = env->GetObjectClass(self);
    jmethodID mid = env->GetMethodID(cls, "onPartial", "(Ljava/lang/String;Ljava/lang/String;)Z");
    size_t last = 0;
    auto cb = [&](const std::string & t) -> bool {
        if (t.size() - last < 24) return true; // not every token: a few times a second is enough
        last = t.size();
        jstring js = jstr(env, t);
        jboolean go = env->CallBooleanMethod(self, mid, id, js);
        env->DeleteLocalRef(js);
        return go;
    };
    std::string img = str(env, image);
    return jstr(env, kr_generate(img.c_str(), str(env, system).c_str(), str(env, user).c_str(), max_tokens, cb));
}
