"""Keep topic automation bounded and useful for new publication metadata."""
import sys
from pathlib import Path
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "_cite"))
from topics import assign_topics, load_topics


class PublicationTopicTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.topics = load_topics(Path(__file__).resolve().parents[1] / "_data/publication_topics.yaml")
        cls.allowed = {topic["tag"] for topic in cls.topics}

    def test_catalog_is_bounded_and_has_stable_ids(self):
        self.assertGreaterEqual(len(self.topics), 5)
        self.assertLessEqual(len(self.topics), 7)
        self.assertEqual(len(self.allowed), len(self.topics))

    def test_source_tags_are_preserved_and_normalized(self):
        paper = {"title": "A catalyst", "tags": ["Machine-Learning", "methods", "methods"]}
        self.assertEqual(assign_topics(paper, self.topics), ["machine learning"])

    def test_new_electrocatalysis_paper_gets_existing_topics(self):
        paper = {"title": "Machine-learning design of electrocatalysts for water splitting"}
        self.assertEqual(assign_topics(paper, self.topics), ["machine learning", "energy materials"])

    def test_vacancy_paper_is_classified_without_manual_tags(self):
        paper = {"title": "Thermal Equilibrium Vacancy Concentration in an Alloy with Chemical Short-Range Order"}
        self.assertIn("phenomena", assign_topics(paper, self.topics))

    def test_unknown_tags_do_not_expand_vocabulary(self):
        paper = {"title": "A novel approach", "tags": ["brand-new-topic"]}
        self.assertEqual(assign_topics(paper, self.topics), ["phenomena"])

    def test_removed_topics_are_reclassified(self):
        paper = {"title": "Electrocatalysts for water splitting", "tags": ["catalysis", "methods"]}
        self.assertEqual(assign_topics(paper, self.topics), ["energy materials"])
        self.assertTrue({"catalysis", "methods"}.isdisjoint(self.allowed))

    def test_description_is_used_when_title_is_generic(self):
        paper = {"title": "A new material", "description": "Adsorption of toxic chemicals for environmental remediation."}
        self.assertIn("environmental materials", assign_topics(paper, self.topics))

    def test_many_matches_produce_at_most_three_stable_topics(self):
        paper = {"title": "Machine learning electrocatalysis simulation of batteries, alloys, quantum dots and toxic chemicals"}
        result = assign_topics(paper, self.topics)
        self.assertLessEqual(len(result), 3)
        self.assertTrue(set(result).issubset(self.allowed))
        self.assertEqual(result, assign_topics(paper, self.topics))
        self.assertEqual(result, assign_topics({**paper, "tags": result}, self.topics))


if __name__ == "__main__":
    unittest.main()
