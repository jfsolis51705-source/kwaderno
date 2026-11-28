"""Tests for KELSON Brain, Phases 1–3. Run:  python3 -m unittest -v test_brain.py   (standard library only)."""
import json
import os
import shutil
import tempfile
import unittest

import brain_engine
from brain_engine import LOCKED_KEYS, Brain

HERE = os.path.dirname(os.path.abspath(__file__))


def rd(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def rj(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


class Base(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.mkdtemp()
        self.path = os.path.join(self.dir, "brain.json")
        self.b = Brain(self.path)

    def tearDown(self):
        shutil.rmtree(self.dir)

    def ask(self, m):
        return self.b.respond(m)


class Phase1(Base):
    def test_seed_and_locked_schema(self):
        d = rj(self.path)
        for k in LOCKED_KEYS:
            self.assertIn(k, d)
        self.assertEqual(len(d["data_records"]), 5)
        self.assertEqual(len(d["qa_memory"]), 5)
        self.assertTrue(all(len(q["variations"]) >= 3 for q in d["qa_memory"]))
        self.assertEqual(d["logbook"][0]["kind"], "system")

    def test_item_questions_and_remember_update(self):
        self.assertIn("48 left", self.ask("How many black coffee are left?")["reply"])
        o = self.ask("Remember: Cooking Oil 1L, 10 pieces, 85 pesos")
        self.assertEqual(o["tier"], 1)
        self.assertIn("Cooking Oil 1L", o["reply"])
        self.assertIn("₱85.00", self.ask("how much is cooking oil")["reply"])
        self.assertIn("now ₱90.00", self.ask("Update cooking oil price to 90")["reply"])

    def test_tier2_typos_and_variation_learning(self):
        o = self.ask("wat tim do u opn")
        self.assertEqual(o["tier"], 2)
        o = self.ask("can i pay with my phone wallet")
        self.assertEqual(o["tier"], 2)
        q = next(q for q in self.b.data["qa_memory"] if q["question"] == "How can I pay?")
        self.assertIn("can i pay with my phone wallet", q["variations"])  # 0.50–0.85 match → learned variation

    def test_no_false_match_and_teach_back(self):
        o = self.ask("what is the wifi password")
        self.assertEqual(o["tier"], 3)
        self.assertTrue(o["needs_teach"])
        self.b.teach("No wifi for customers, sorry!")
        o = self.ask("is there a wifi password")
        self.assertEqual(o["tier"], 2)
        self.assertIn("wifi", o["reply"].lower())

    def test_log_and_backup_file(self):
        self.ask("Log: supplier came late")
        self.assertTrue(os.path.exists(self.path + ".bak"))
        self.assertTrue(any(e["kind"] == "note" for e in rj(self.path)["logbook"]))

    def test_neural_fallback_disabled(self):
        self.assertFalse(brain_engine.ENABLE_NEURAL_FALLBACK)
        self.assertIsNone(brain_engine.neural_fallback("anything", {}))


class Phase2(Base):
    def test_multi_turn_context(self):
        self.assertIn("Black Coffee Sachet", self.ask("How many black coffee are left?")["reply"])
        self.assertIn("₱8.00", self.ask("How much is it?")["reply"])
        o = self.ask("Compare that with white coffee")
        self.assertEqual(o["items"], ["Black Coffee Sachet", "White Coffee Sachet"])
        o = self.ask("Update the first one to 25")
        self.assertIn("Black Coffee Sachet quantity is now 25", o["reply"])
        self.assertIn("Instant Noodles", self.ask("and instant noodles?")["reply"])
        self.assertLessEqual(len(self.b.history), 5)

    def test_csv_import_data(self):
        rep = self.b.import_data_csv(rd(os.path.join(HERE, "sample_data.csv")))
        self.assertEqual((rep["inserted"], rep["updated"], len(rep["skipped"])), (2, 1, 2))
        self.assertEqual(self.b.find_record("instant noodles")["quantity"], 40)
        self.assertTrue(os.path.exists(self.path + ".bak"))
        self.assertTrue(any(e["kind"] == "import" for e in self.b.data["logbook"]))

    def test_csv_import_qa_merge_and_insert(self):
        rep = self.b.import_qa_csv(rd(os.path.join(HERE, "sample_qa.csv")))
        self.assertEqual(rep["merged"], 1)    # "When do you open?" joins "What time do you open?"
        self.assertEqual(rep["inserted"], 2)
        self.assertEqual(self.ask("may wifi ba")["tier"], 2)

    def test_daily_summary(self):
        self.ask("How many black coffee are left?"); self.ask("Log: closed early for rain")
        s = self.ask("Daily summary")["reply"]
        self.assertIn("today", s)
        self.assertIn("closed early for rain", s)
        self.assertIn("Nothing was logged", self.b.summarize_logbook("2001-01-01"))


class Phase3(Base):
    def test_synonym_command_and_normalisation(self):
        self.ask("Teach synonym: kape = coffee")
        self.assertIn("kape", self.b.data["learned_synonyms"])
        self.assertIn("Black Coffee Sachet", self.ask("ilan pa ang black kape")["reply"])
        self.ask("Alias: noods = instant noodles")
        self.assertIn("Instant Noodles", self.ask("how many noods left")["reply"])
        self.assertTrue(self.b.remove_synonym("noods"))

    def test_synonym_learned_from_teach_back(self):
        self.b.teach("We're open from 6am to 10pm every day.", query="what time do you start")
        self.assertEqual(self.b.data["learned_synonyms"].get("start"), "open")

    def test_tuning_validated_and_logged(self):
        self.b.tune(similarity_threshold=0.9)
        self.assertEqual(self.ask("can i pay with my phone wallet")["tier"], 3)  # stricter → teach-back
        with self.assertRaises(ValueError):
            self.b.tune(variation_learn_min=0.9, variation_learn_max=0.5)
        with self.assertRaises(ValueError):
            self.b.tune(similarity_threshold=2)
        self.assertTrue(any(e["kind"] == "tune" for e in self.b.data["logbook"]))

    def test_snapshot_restore_and_rotation(self):
        name = self.b.create_snapshot("manual")
        self.ask("Remember: Test Item, 3 pieces, 5 pesos")
        self.assertIsNotNone(self.b.find_record("test item"))
        self.b.restore_snapshot(name)
        self.assertIsNone(self.b.find_record("test item"))
        self.assertTrue(any(e["kind"] == "restore" for e in self.b.data["logbook"]))
        for i in range(12):
            self.b.create_snapshot(f"r{i}")
        self.assertLessEqual(len(self.b.list_snapshots()), 10)
        with self.assertRaises(FileNotFoundError):
            self.b.restore_snapshot("../brain.json")

    def test_old_file_upgrades_without_losing_data(self):
        old = {"data_records": [{"name": "Rice 1kg", "quantity": 7, "price": 55, "notes": "", "updated_at": "2026-01-01T00:00:00"}],
               "qa_memory": [{"question": "Hi?", "variations": [], "answers": ["Hello!"], "times_asked": 0}],
               "logbook": [], "synonyms": {}, "settings": {}}
        p = os.path.join(self.dir, "old.json")
        with open(p, "w", encoding="utf-8") as f:
            json.dump(old, f)
        b = Brain(p)
        self.assertEqual(b.data["data_records"][0]["name"], "Rice 1kg")
        self.assertIn("learned_synonyms", b.data)
        self.assertEqual(b.setting("similarity_threshold"), 0.55)


if __name__ == "__main__":
    unittest.main()
