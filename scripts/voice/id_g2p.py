"""Mobius Voice — Bahasa Indonesia pronouncer: espeak-ng's own Indonesian rules (bundled with the voice engine), numbers in Indonesian words."""
import re, espeakng_loader
from phonemizer.backend.espeak.wrapper import EspeakWrapper
EspeakWrapper.set_library(espeakng_loader.get_library_path()); EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
from phonemizer.backend import EspeakBackend
from phonemizer.separator import Separator
_B = EspeakBackend("id", preserve_punctuation=True, with_stress=True)
def to_ipa(text):
    t = re.sub(r"[☀-⟿\U0001F000-\U0001FAFF•✓✗→]", " ", text)
    t = re.sub(r"₱\s?([\d,]+)(?:\.\d{2})?", r"\1 peso", t).replace("Rp", "rupiah ").replace("\n", ". ").replace("/", " ")
    return re.sub(r"\s+", " ", _B.phonemize([t], strip=True, separator=Separator(word=" ", phone=""))[0]).strip()
if __name__ == "__main__":
    print(to_ipa("Jangan patah semangat! Hari sepi bisa berbalik besok, apalagi dengan sedikit perubahan. Lagi?"))
