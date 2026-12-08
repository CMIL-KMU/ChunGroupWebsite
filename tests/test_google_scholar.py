"""Regression checks for Scholar pagination and preservation on API failure."""
from contextlib import ExitStack
import importlib.util
import os
from pathlib import Path
import sys
import unittest
from unittest.mock import Mock, mock_open, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "_cite"))
spec = importlib.util.spec_from_file_location(
    "google_scholar", Path(__file__).resolve().parents[1] / "_cite/plugins/google-scholar.py"
)
scholar = importlib.util.module_from_spec(spec)
spec.loader.exec_module(scholar)
from util import has_scholar_metadata, is_duplicate_title


class CitationTitleTests(unittest.TestCase):
    def test_formula_markup_and_publisher_whitespace_are_duplicates(self):
        self.assertTrue(is_duplicate_title(
            "Diffusion in Li2Sc2/3Cl4 through multichannels",
            "Diffusion in Li\n<sub>2</sub>\nSc\n<sub>2/3</sub>\nCl\n<sub>4</sub>\n through multichannels",
        ))

    def test_truncated_formula_title_matches_full_title(self):
        self.assertTrue(is_duplicate_title(
            "O2-Plasma treatment for stability in …",
            "O\n<sub>2</sub>\n-Plasma treatment for stability in electrochemical reduction",
        ))

    def test_different_formula_or_suffix_is_not_merged(self):
        self.assertFalse(is_duplicate_title("Study of CO2", "Study of CO<sub>3</sub>"))
        self.assertFalse(is_duplicate_title("Study of CO2 oxidation", "Study of CO<sub>2</sub> reduction"))


class ScholarMetadataTests(unittest.TestCase):
    def setUp(self):
        self.source = {
            "id": "profile:article", "gsid": "profile", "plugin": "sources.py",
            "title": "A curated Scholar paper", "authors": ["A. Author"],
            "publisher": "Journal", "link": "https://scholar.google.com/citations",
        }

    def test_curated_scholar_record_uses_existing_metadata(self):
        self.assertTrue(has_scholar_metadata(self.source))

    def test_doi_still_goes_through_manubot(self):
        self.source["id"] = "doi:10.1002/adfm.78191"
        self.assertFalse(has_scholar_metadata(self.source))

    def test_incomplete_record_is_not_silently_accepted(self):
        self.source.pop("authors")
        self.assertFalse(has_scholar_metadata(self.source))


class ScholarTests(unittest.TestCase):
    def setUp(self):
        stack = ExitStack()
        self.addCleanup(stack.close)
        stack.enter_context(patch.dict(os.environ, {"GOOGLE_SCHOLAR_API_KEY": "test-key"}))
        stack.enter_context(patch.object(scholar, "log_cache", lambda f: f))
        stack.enter_context(patch.object(scholar.cache, "memoize", lambda **kw: lambda f: f))
        stack.enter_context(patch.object(scholar, "log"))
        self.search = stack.enter_context(patch.object(scholar, "GoogleSearch"))
        stack.enter_context(patch("builtins.open", mock_open(read_data="[]")))

    def responses(self, *pages):
        self.search.side_effect = [Mock(get_dict=Mock(return_value=page)) for page in pages]

    def test_fetches_next_page_and_deduplicates_overlap(self):
        a = {"citation_id": "profile:a", "title": "First", "year": 2026}
        b = {"citation_id": "profile:b", "title": "Second", "year": "2025"}
        self.responses(
            {"articles": [a], "serpapi_pagination": {"next": "next-page"}},
            {"articles": [a, b]},
        )
        results = scholar.main({"gsid": "profile"})
        self.assertEqual([r["id"] for r in results], ["profile:a", "profile:b"])
        self.assertEqual(results[0]["date"], "2026-01-01")
        self.assertEqual([c.args[0]["start"] for c in self.search.call_args_list], [0, 1])
        self.assertTrue(all(c.args[0]["sort"] == "pubdate" for c in self.search.call_args_list))

    def test_api_error_preserves_merged_records_for_same_profile(self):
        self.responses({"error": "quota exceeded"})
        saved = """
- id: doi:merged
  title: Merged paper
  gsid: profile
  plugin: sources.py
  file: sources.yaml
- id: unrelated
  gsid: someone-else
  plugin: google-scholar.py
"""
        with patch("builtins.open", mock_open(read_data=saved)):
            results = scholar.main({"gsid": "profile"})
        self.assertEqual([r["id"] for r in results], ["doi:merged"])
        self.assertNotIn("plugin", results[0])
        self.assertNotIn("file", results[0])

    def test_api_error_without_backup_raises_and_redacts_key(self):
        self.responses({"error": "invalid test-key"})
        with self.assertRaises(RuntimeError) as error:
            scholar.main({"gsid": "profile"})
        self.assertNotIn("test-key", str(error.exception))

    def test_empty_response_is_not_a_successful_refresh(self):
        self.responses({"articles": []})
        with self.assertRaises(RuntimeError):
            scholar.main({"gsid": "profile"})

    def test_second_page_failure_does_not_return_partial_list(self):
        self.responses(
            {"articles": [{"citation_id": "profile:a"}], "serpapi_pagination": {"next": "next"}},
            {"error": "quota exceeded"},
        )
        with self.assertRaises(RuntimeError):
            scholar.main({"gsid": "profile"})

    def test_repeated_page_stops_instead_of_looping(self):
        page = {"articles": [{"citation_id": "profile:a"}], "serpapi_pagination": {"next": "next"}}
        self.responses(page, page)
        with self.assertRaises(RuntimeError):
            scholar.main({"gsid": "profile"})
        self.assertEqual(self.search.call_count, 2)


if __name__ == "__main__":
    unittest.main()
