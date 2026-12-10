"""Failures here must prevent a citation refresh from publishing bad roles."""
import copy
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / '_cite'))
from review import load_data, validate
from util import save_data


class AuthorshipReviewTests(unittest.TestCase):
    def setUp(self):
        self.citations = [{'id': 'doi:example', 'title': 'Example materials paper',
                           'authors': ['Alice Smith', '<u>Hoje Chun</u>', 'Hyesung Choi']}]
        self.reviews = {'doi:example': {
            'source': 'https://example.org/paper', 'reviewed_on': '2026-12-10',
            'co_first': ['Alice Smith', 'Hyesung Choi'], 'co_first_status': 'confirmed',
            'corresponding': ['Hoje Chun'], 'corresponding_status': 'confirmed'}}

    def test_exact_names_distinguish_authors_with_same_initials(self):
        self.assertEqual(([], []), validate(self.citations, self.reviews, []))
        self.citations[0]['authors'][2] = 'H. Choi'
        errors, _ = validate(self.citations, self.reviews, [])
        self.assertTrue(any('Hyesung Choi' in error for error in errors))

    def test_new_paper_is_queued_without_inventing_roles(self):
        errors, queue = validate(self.citations, {}, [])
        self.assertFalse(errors)
        self.assertEqual('unreviewed', queue[0]['reason'])

    def test_unspecified_correspondence_cannot_have_confirmed_names(self):
        self.reviews['doi:example']['corresponding_status'] = 'not_explicit'
        errors, _ = validate(self.citations, self.reviews, [])
        self.assertTrue(errors)
        self.reviews['doi:example']['corresponding'] = []
        errors, queue = validate(self.citations, self.reviews, [])
        self.assertFalse(errors)
        self.assertEqual('corresponding_not_explicit', queue[0]['reason'])

    def test_removed_review_and_suppressed_duplicates_fail(self):
        reviews = copy.deepcopy(self.reviews)
        reviews['doi:missing'] = reviews['doi:example']
        errors, _ = validate(self.citations, reviews, [{'id': 'doi:example', 'remove': True}])
        self.assertTrue(any('disappeared' in e for e in errors))
        self.assertTrue(any('reappeared' in e for e in errors))

    def test_duplicate_yaml_keys_are_not_silently_overwritten(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'roles.yaml'
            path.write_text('doi:example: {}\ndoi:example: {}\n')
            with self.assertRaises(ValueError):
                load_data(path)

    def test_save_failure_preserves_previous_data(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'citations.yaml'
            path.write_text('original')
            with patch('util.yaml.dump', side_effect=RuntimeError('serialization failed')):
                with self.assertRaises(Exception):
                    save_data(path, self.citations)
            self.assertEqual('original', path.read_text())

    def test_title_duplicate_under_different_ids_is_rejected(self):
        duplicate = copy.deepcopy(self.citations[0])
        duplicate['id'] = 'scholar:duplicate'
        errors, _ = validate(self.citations + [duplicate], self.reviews, [])
        self.assertTrue(any('Duplicate title' in error for error in errors))


if __name__ == '__main__':
    unittest.main()
