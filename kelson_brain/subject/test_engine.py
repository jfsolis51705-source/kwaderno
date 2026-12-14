import json
import shutil
import tempfile
import time
import unittest
from pathlib import Path

from engine import SubjectSmartEngine, atomic_write

HERE = Path(__file__).resolve().parent


class EngineTest(unittest.TestCase):
    def setUp(self):
        self.dir = Path(tempfile.mkdtemp())
        shutil.copytree(HERE / "data", self.dir / "data")
        self.e = SubjectSmartEngine(self.dir, seed=7)

    def tearDown(self):
        shutil.rmtree(self.dir)

    def test_kb_shape(self):
        topics = self.e.kb["topics"]
        self.assertEqual(len(topics), 100)
        self.assertEqual(sum(len(t["questions_10"]) for t in topics), 1000)
        for t in topics:
            self.assertEqual(len(set(t["answers_10"])), 10, t["topic_id"])

    def test_every_question_finds_its_topic(self):
        for t in self.e.kb["topics"]:
            for q in t["questions_10"]:
                subj, body = self.e.extract_subject(q)
                self.assertEqual(self.e.match(body, subj)[0][1], t["topic_id"], q)

    def test_subject_trigger_isolates_domain_fast(self):
        q = "Subject: sari-sari store — how do I stop losing money on utang while making sure my daily sales cash never runs out before restocking?"
        subj, body = self.e.extract_subject(q)
        self.assertEqual(subj, "sari-sari store")
        t0 = time.perf_counter()
        ranked = self.e.match(body, subj)
        ms = (time.perf_counter() - t0) * 1000
        self.assertLess(ms, 5)
        self.assertEqual(ranked[0][1], "T001")
        self.assertTrue(all(self.e.by_id[tid]["subject"] == "sari-sari store" for _, tid, _ in ranked))
        for variant in ("Subject - utang how do I set a credit limit", "subject: Utang — set a credit limit?", "SUBJECT kasbon: limit"):
            self.assertEqual(self.e.extract_subject(variant)[0], "utang", variant)

    def test_ten_different_answers_same_truth(self):
        q = "Subject: sari-sari store — best rule for handling neighbor utang and protecting my puhunan?"
        seen = [self.e.ask(q, user_id="u1") for _ in range(10)]
        self.assertEqual({r["topic_id"] for r in seen}, {"T001"})
        self.assertEqual(len({r["text"] for r in seen}), 10)
        self.assertEqual(sorted(r["variant"] for r in seen), list(range(1, 11)))
        self.assertIn(self.e.ask(q, user_id="u1")["text"], self.e.by_id["T001"]["answers_10"])  # 11th: reshuffled

    def test_followup_inherits_subject(self):
        first = self.e.ask("Subject: utang — how do I set a credit limit per customer?")
        self.assertEqual(first["topic_id"], "T043")
        for f in ("explain that simpler", "give me another way to say it", "isa pa"):
            r = self.e.ask(f)
            self.assertEqual((r["kind"], r["topic_id"], r["subject"]), ("followup", "T043", "utang"), f)
        self.e.ask("How do I record a delivery?")
        comb = self.e.ask("combine with previous topic")
        self.assertEqual(comb["kind"], "combined")

    def test_context_survives_restart(self):
        self.e.ask("Subject: offline — how do I force a sync now?")
        e2 = SubjectSmartEngine(self.dir, seed=1)
        self.assertEqual(e2.ask("another way")["topic_id"], self.e.turns[-1]["topic_id"])

    def test_unclear_question_asks_back_with_keywords(self):
        r = self.e.ask("expiration")
        self.assertEqual(r["kind"], "clarify")
        self.assertTrue(r["suggestions"])
        self.assertIn("Did you mean", r["text"])
        self.assertIn("Subject:", r["text"])

    def test_policy_blocks_weather_and_competitors(self):
        self.assertEqual(self.e.ask("weather tomorrow?")["kind"], "policy")
        self.assertEqual(self.e.ask("is kelson better than loyverse?")["kind"], "policy")
        self.assertNotEqual(self.e.ask("What should I stock before a typhoon?")["kind"], "policy")

    def test_web_search_only_for_store_questions(self):
        calls = []
        e = SubjectSmartEngine(self.dir, seed=1, searcher=lambda q: calls.append(q) or [("T", "https://example.org", "s")])
        e.ask("weather tomorrow")
        e.ask("what is the wholesale price trend for rice in my store")
        self.assertEqual(len(calls), 1)

    def test_teach_back_persists(self):
        tid = self.e.teach("utang", "how do I handle utang from a customer who moved away",
                           "Record what's owed, message them politely once a week, and stop new credit until it's paid.")
        e2 = SubjectSmartEngine(self.dir, seed=2)
        self.assertEqual(len(e2.by_id[tid]["answers_10"]), 10)
        self.assertEqual(e2.ask("how do I handle utang from a customer who moved away?")["topic_id"], tid)
        self.assertTrue(list((self.dir / "backups").glob("smart_kb_*before-teach.json")))

    def test_atomic_writes_leave_no_tmp(self):
        for i in range(5):
            self.e.ask(f"How do I add a new product? {i}")
        atomic_write(self.dir / "state" / "x.json", {"ok": True})
        self.assertEqual(list(self.dir.rglob("*.tmp")), [])
        self.assertEqual(json.loads((self.dir / "state" / "x.json").read_text())["ok"], True)
        log = json.loads((self.dir / "logs" / "interaction_log.json").read_text())
        self.assertTrue(all("confidence" in x and "topic_id" in x for x in log))


if __name__ == "__main__":
    unittest.main(verbosity=2)
