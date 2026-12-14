"""KELSON Brain: terminal chat. Run:  python3 main.py   (type /help for commands)."""
import json
import os
import sys

from brain_engine import TUNABLE, Brain

HELP = """Commands:
  /debug                 toggle debug lines (tier, score, intent, items, context)
  /context               show what I remember from the last few turns
  /import data <path>    import name,quantity,price,notes from a CSV file
  /import qa <path>      import question,answer,variations (variations separated by |)
  /export <data|qa|logbook> <path>   save a CSV
  /summary [yesterday|YYYY-MM-DD]    daily logbook recap
  /synonyms              list learned synonyms
  /synonyms add <alias> = <word>     teach a synonym      /synonyms remove <alias>
  /tune                  show matcher settings            /tune <setting> <0..1>
  /backup                save a snapshot now              /restore <filename>   (see /backups)
  /backups               list snapshots
  /quit                  leave
Chat examples: "How many black coffee are left?", "How much is it?", "Compare that with white coffee",
"Update the first one to 25", "Remember: Cooking Oil 1L, 10 pieces, 85 pesos", "Log: supplier came late",
"Teach synonym: kape = coffee", "Daily summary"."""


def show_report(rep):
    print("  " + ", ".join(f"{k}: {v}" for k, v in rep.items() if k != "skipped"))
    for s in rep.get("skipped", []):
        print(f"  skipped line {s['line']}: {s['reason']}")


def command(brain, line):
    parts = line.split()
    cmd = parts[0].lower()
    if cmd == "/help":
        print(HELP)
    elif cmd == "/debug":
        brain.debug = not brain.debug
        print(f"  debug is {'on' if brain.debug else 'off'}")
    elif cmd == "/context":
        c = brain.context_summary()
        print(f"  items: {', '.join(c['items']) or '(none)'} | last intent: {c['last_intent']} | last topic: {c['last_topic']}")
        for t in c["turns"]:
            print(f"   - “{t['query']}” → {t['intent']} {t['items']}")
    elif cmd == "/import" and len(parts) >= 3 and parts[1] in ("data", "qa"):
        path = line.split(None, 2)[2].strip()
        if not os.path.isfile(path):
            print(f"  no such file: {path}")
            return True
        with open(path, encoding="utf-8-sig") as f:
            text = f.read()
        show_report(brain.import_data_csv(text) if parts[1] == "data" else brain.import_qa_csv(text))
    elif cmd == "/export" and len(parts) == 3:
        with open(parts[2], "w", encoding="utf-8", newline="") as f:
            f.write(brain.export_csv(parts[1]))
        print(f"  saved {parts[2]}")
    elif cmd == "/summary":
        print("  " + brain.summarize_logbook(parts[1] if len(parts) > 1 else None))
    elif cmd == "/synonyms":
        rest = line[len("/synonyms"):].strip()
        if rest.startswith("add ") and "=" in rest:
            a, c = rest[4:].split("=", 1)
            try:
                print("  learned: %s = %s" % brain.add_synonym(a, c))
            except ValueError as e:
                print(f"  {e}")
        elif rest.startswith("remove "):
            print("  removed" if brain.remove_synonym(rest[7:]) else "  not found")
        else:
            syn = brain.data["learned_synonyms"]
            print("  " + ("\n  ".join(f"{a} = {c}" for a, c in sorted(syn.items())) if syn else "(no learned synonyms yet)"))
    elif cmd == "/tune":
        if len(parts) == 3:
            try:
                print("  " + json.dumps(brain.tune(**{parts[1]: parts[2]})))
            except ValueError as e:
                print(f"  {e}")
        else:
            print("  " + ", ".join(f"{k}={brain.setting(k)}" for k in TUNABLE))
    elif cmd == "/backup":
        print("  saved " + brain.create_snapshot("manual"))
    elif cmd == "/backups":
        print("  " + ("\n  ".join(brain.list_snapshots()) or "(none yet)"))
    elif cmd == "/restore" and len(parts) == 2:
        try:
            print("  restored " + brain.restore_snapshot(parts[1]))
        except (FileNotFoundError, ValueError) as e:
            print(f"  {e}")
    elif cmd in ("/quit", "/exit"):
        return False
    else:
        print("  unknown command, type /help")
    return True


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "brain.json")
    brain = Brain(path)
    print("KELSON Brain — type /help for commands, /quit to leave.")
    while True:
        try:
            line = input("you> ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if not line:
            continue
        if line.startswith("/"):
            if not command(brain, line):
                break
            continue
        out = brain.respond(line)
        print("bot> " + out["reply"])
        if brain.debug:
            print("  " + brain.debug_line(out))
        if out["needs_teach"]:
            try:
                ans = input("teach> (type the answer, or press Enter to skip) ").strip()
            except (EOFError, KeyboardInterrupt):
                print()
                break
            if ans:
                print("bot> " + brain.teach(ans)["reply"])


if __name__ == "__main__":
    main()
