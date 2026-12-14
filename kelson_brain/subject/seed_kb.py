"""Generate data/smart_kb.json: 100 topics x 10 question phrasings (1,000 questions) x 10 answer phrasings.

Run:  python seed_kb.py          (writes data/smart_kb.json and data/synonyms.json atomically)
Every answer is built from the topic's single core truth and its steps, so editing topics.py and re-running
updates all 10 answers at once.
"""
from __future__ import annotations

import json
import os
from pathlib import Path

from topics import SUBJECTS, TOPICS

HERE = Path(__file__).resolve().parent
DATA = HERE / "data"

T001 = {
    "topic_id": "T001",
    "subject": "sari-sari store",
    "title": "Utang caps and nightly restock cash",
    "synonyms": ["tindahan", "utang", "store credit", "puhunan", "restock", "suki"],
    "core_truth": "Set a strict peso credit cap per trusted regular in a dedicated utang notebook with a payday due date and a strict 'pay first before new utang' rule, while pulling out your wholesale restock capital every evening into a separate fund before spending any net profit.",
    "questions_10": [
        "Subject: sari-sari store — how do I stop losing money on utang while making sure my daily sales cash never runs out before restocking?",
        "Subject: sari-sari store — how do I manage utang and restocking money so my store doesn't go bankrupt?",
        "Subject: sari-sari store — best rule for handling neighbor utang and protecting my puhunan?",
        "Subject: sari-sari store — paano maiwasan malugi sa utang at hindi kapusin sa pambili ng paninda?",
        "Subject: sari-sari store — how do I control store credit and daily cash flow at the same time?",
        "Subject: sari-sari store — what is the daily habit for utang limits and separating puhunan from tubo?",
        "Subject: sari-sari store — how do I keep cash ready for delivery day even when neighbors ask for credit?",
        "Subject: sari-sari store — strict rules for suki utang and nightly restock cash separation?",
        "Subject: sari-sari store — why does my sari-sari store always run out of restock cash when I allow utang?",
        "Subject: sari-sari store — give me the complete rule on utang caps and nightly cash drawer separation.",
    ],
    "answers_10": [
        "Honestly, the best way to protect your puhunan is to do two things without fail: put a strict peso cap on trusted suki in a dedicated utang notebook with a \"pay first before new credit\" rule, and pull out the wholesale cost of everything you sold every night into a separate restock fund before touching your profit.",
        "Start by locking in a strict credit limit per household and writing down every utang item with a payday due date so unpaid tabs never pile up; then at closing, set aside the replacement cost of today’s sales into a separate pouch or e-wallet so only actual net profit gets spent.",
        "Treat your cash drawer like two separate wallets—one belongs to your suppliers for restocking and only the net margin belongs to you—and treat utang like a strict house rule where regulars get a fixed peso ceiling, every item is logged on the spot, and nobody borrows again until their balance hits zero.",
        "Most sari-sari stores bleed cash when unpaid utang rolls over and daily sales get spent like pure profit, so cap each neighbor’s credit with a firm due date in one notebook and ring-fence your wholesale restock money every evening so household expenses never eat into your supplier fund.",
        "Keep your daily cash flow safe with three simple habits: give reliable regulars a fixed peso cap in a dedicated utang notebook, require full payment on payday before allowing new credit, and lock away the wholesale replacement cost of daily sales every night before taking home profit.",
        "You don’t have to ban utang or use complicated accounting—just limit credit to reliable neighbors with a hard peso cap and payday deadline, pause credit if a due date passes unpaid, and put today’s wholesale restock money into a separate envelope at closing so delivery day is always covered.",
        "If you want to protect your working capital, treat your utang notebook and closing count seriously: write down every item and due date in front of the customer with zero rollover on unpaid tabs, and make separating puhunan from tubo every night a non-negotiable habit.",
        "What really works in practice is setting a clear credit ceiling per household—like ₱200 or ₱300—with a \"pay first before new utang\" policy, paired with pulling out your exact restocking capital every single night before spending a single peso of your earnings.",
        "Protect your restocking money on both ends by keeping store credit strictly capped and logged per neighbor so cash doesn’t get trapped in unpaid tabs, while separating cost of goods sold from net profit at daily close so your supplier fund stays 100% untouched.",
        "Simply combine two everyday safeguards: keep utang capped for trusted suki in one notebook where old balances must be cleared before new items leave the shelf, and divide your closing cash every night so restock money is locked away first and only leftover profit is spent.",
    ],
}

STYLES = ["direct", "step-by-step", "practical reason", "problem-solution", "checklist",
          "casual taglish", "habit", "action-oriented", "summary", "rule-of-thumb"]


def cap(s: str) -> str:
    return s[:1].upper() + s[1:] if s else s


def questions(subject: str, ask: str, short: str, tl: str) -> list[str]:
    return [
        f"How do I {ask}?",
        f"How can I {ask} in KELSON?",
        f"What's the best way to {ask}?",
        f"Can you show me how to {ask}?",
        f"{short}?",
        f"Paano {tl}?",
        f"Pano ba {tl} sa KELSON?",
        f"Subject: {subject} — how do I {ask}?",
        f"I need help, I want to {ask}.",
        f"Is there a quick way to {ask} on my phone?",
    ]


def answers(ask: str, core: str, steps: tuple[str, str, str], why: str, tip: str) -> list[str]:
    s1, s2, s3 = steps
    return [
        core,
        f"Here's how: first, {s1}; next, {s2}; then {s3}.",
        f"Think of it this way: {why}. So {s1}, {s2}, and {s3}.",
        f"Good question. To {ask}, {s1}, {s2}, and finally {s3}.",
        f"Quick checklist:\n1. {cap(s1)}.\n2. {cap(s2)}.\n3. {cap(s3)}.",
        f"Easy lang 'yan: {s1}, then {s2}. Tip: {tip}.",
        f"Make it a habit to {s1} and {s3}, because {why}.",
        f"Do this now: {s1}. After that, {s2}, and you're set. {cap(tip)}.",
        f"Bottom line: {core}",
        f"Rule of thumb: {tip}. Para sigurado, {s1} at {s3}.",
    ]


def build() -> dict:
    topics = [dict(T001, node=SUBJECTS["sari-sari store"][0], answer_styles=STYLES)]
    for i, (subject, ask, short, tl, core, steps, why, tip) in enumerate(TOPICS, start=2):
        topics.append({
            "topic_id": f"T{i:03d}",
            "subject": subject,
            "node": SUBJECTS[subject][0],
            "title": cap(short),
            "synonyms": [],
            "core_truth": core,
            "questions_10": questions(subject, ask, short, tl),
            "answers_10": answers(ask, core, steps, why, tip),
            "answer_styles": STYLES,
        })
    return {"version": 1, "source": "KELSON / KWADERNO app features + sari-sari store practice", "topics": topics}


def atomic_write(path: Path, obj) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


def main() -> None:
    kb = build()
    assert len(kb["topics"]) == 100
    for t in kb["topics"]:
        assert len(t["questions_10"]) == 10 and len(t["answers_10"]) == 10 and len(set(t["answers_10"])) == 10, t["topic_id"]
    atomic_write(DATA / "smart_kb.json", kb)
    syn = {alias: subject for subject, (_, aliases) in SUBJECTS.items() for alias in aliases}
    atomic_write(DATA / "synonyms.json", {"subjects": syn, "words": {}})
    print(f"Seeded {len(kb['topics'])} topics, {sum(len(t['questions_10']) for t in kb['topics'])} questions, "
          f"{sum(len(t['answers_10']) for t in kb['topics'])} answers -> {DATA / 'smart_kb.json'}")


if __name__ == "__main__":
    main()
