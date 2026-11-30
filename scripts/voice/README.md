# Mobius Voice: Tagalog and Bahasa Indonesia pronouncers

The free Kokoro voice engine has no Filipino or Indonesian voice, and reading Tagalog through an English or Spanish voice sounds foreign. These scripts give the engine the exact sounds instead of the spelling:

- `tl_g2p.py` — KELSON's own Tagalog pronouncer: ng → ŋ, tapped r, pure vowels, glottal stops, a stress dictionary (mabilis, malumi, maragsa) with the usual penultimate stress otherwise, numbers and pesos in Tagalog words, English loanwords respelled the Filipino way, and the rising question tone.
- `id_g2p.py` — Bahasa Indonesia through espeak-ng's Indonesian rules (bundled with the engine).
- `speak_native.py` — records a line with a Kokoro voice from those sounds (`is_phonemes=True`).

To improve a word, add it to `STRESS` (which syllable is stressed) or `LOAN` (how a borrowed word is said) in `tl_g2p.py` and re-record.
