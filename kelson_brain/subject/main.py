"""Chat with the KELSON Subject engine in the terminal.

Commands: /debug  /subjects  /teach  /backup  /quit
Tip: start with "Subject: <topic>" for an instant, exact answer, e.g. "Subject: utang — how do I set a limit?"
"""
from engine import SubjectSmartEngine


def main() -> None:
    e = SubjectSmartEngine()
    if not e.kb["topics"]:
        print("No knowledge base yet. Run: python seed_kb.py")
        return
    print(f"KELSON chat ready: {len(e.kb['topics'])} topics, {len(e.rows)} questions. Type /quit to leave.")
    while True:
        try:
            q = input("\nYou: ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if not q:
            continue
        cmd = q.lower()
        if cmd in ("/quit", "/exit"):
            break
        if cmd == "/debug":
            print(e.debug())
            continue
        if cmd == "/subjects":
            for s, n in e.list_subjects().items():
                print(f"  Subject: {s}  ({n} topics)")
            continue
        if cmd == "/backup":
            print("Saved", e.backup())
            continue
        if cmd == "/teach":
            subj = input("  Subject: ").strip()
            ques = input("  Question: ").strip()
            core = input("  The answer (one clear sentence): ").strip()
            if subj and ques and core:
                print("  Learned as", e.teach(subj, ques, core))
            else:
                print("  Cancelled: all three are needed.")
            continue
        r = e.ask(q)
        note = f"  (Subject: {r['subject']})" if r.get("inferred_subject") and r["kind"] == "answer" else ""
        print(f"KELSON: {r['text']}{note}")
        for w in r.get("web", []):
            print(f"  [{w['n']}] {w['title']} - {w['url']}")


if __name__ == "__main__":
    main()
