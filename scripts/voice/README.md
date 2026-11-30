# Mobius Voice: Tagalog and Bahasa Indonesia pronouncers

The free Kokoro voice engine has no Filipino or Indonesian voice, and reading Tagalog through an English or Spanish voice sounds foreign. These scripts give the engine the exact sounds instead of the spelling:

- `tl_g2p.py` — KELSON's own Tagalog pronouncer: ng → ŋ, tapped r, pure vowels, glottal stops, a stress dictionary (mabilis, malumi, maragsa) with the usual penultimate stress otherwise, numbers and pesos in Tagalog words, English loanwords respelled the Filipino way, and the rising question tone.
- `id_g2p.py` — Bahasa Indonesia through espeak-ng's Indonesian rules (bundled with the engine).
- `speak_native.py` — records a line with a Kokoro voice from those sounds (`is_phonemes=True`).

To improve a word, add it to `STRESS` (which syllable is stressed) or `LOAN` (how a borrowed word is said) in `tl_g2p.py` and re-record.

## Speaking coach drills (`drills.py` → `data/talk/drills.json`)
14 Tagalog and 12 Indonesian drills: minimal pairs (báta/batà, búkas/bukás), glottal stops, the focus system
(-um-, -in-, -in, i-, -an, mag-), enclitics, bridge words, baku → gaul, Indonesian affixes (me-, di-, ber-, -kan, -i),
pure vowels and the tapped r. Each word carries its syllables and the stressed one (Tagalog from `tl_g2p`).

**Why the app shows no stress score.** We tested a model-free stress detector (loudness × length × pitch per syllable)
on recorded minimal pairs: 8 words, stress on the first vs the last syllable, two voices. It picked the right syllable
3 times out of 32. Phrase-final lengthening and consonant bursts swamp the signal. A score that wrong would teach the
wrong thing, so the coach draws the speaker's loudness and pitch next to their earlier try and lets them judge by ear;
the word check uses the phone's own speech-to-text. A real stress score needs forced alignment (Next).
