"""Validate curated authorship without inferring roles from author order/email."""
import argparse
from datetime import date
import html
import json
from pathlib import Path
import re
import unicodedata

import yaml
from util import is_duplicate_title


class UniqueKeyLoader(yaml.SafeLoader):
    pass


def unique_mapping(loader, node, deep=False):
    result = {}
    for key_node, value_node in node.value:
        key = loader.construct_object(key_node, deep=deep)
        if key in result:
            raise ValueError(f"Duplicate YAML key: {key}")
        result[key] = loader.construct_object(value_node, deep=deep)
    return result


UniqueKeyLoader.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, unique_mapping)


def load_data(path):
    return yaml.load(Path(path).read_text(encoding="utf-8"), Loader=UniqueKeyLoader)


def normalize_name(name):
    plain = html.unescape(re.sub(r"<[^>]*>", "", name))
    return "".join(c for c in unicodedata.normalize("NFKD", plain).lower()
                   if c.isalnum() and not unicodedata.combining(c))


def validate(citations, reviews, sources):
    errors, queue = [], []
    if not isinstance(citations, list) or not citations:
        return ["Citations must be a non-empty list"], queue
    if not isinstance(reviews, dict):
        return ["Authorship reviews must be a mapping"], queue
    ids = [c.get("id") for c in citations]
    if any(not key for key in ids) or len(set(ids)) != len(ids):
        errors.append("Missing or duplicate citation IDs")
    removed = {s['id'] for s in sources if s.get('remove') is True}
    for key in removed.intersection(ids):
        errors.append(f"Suppressed duplicate reappeared: {key}")
    for i, citation in enumerate(citations):
        key = citation.get('id')
        authors = citation.get('authors')
        if not citation.get('title') or not isinstance(authors, list) or not authors:
            errors.append(f"Missing title/authors: {key}")
            continue
        for other in citations[i + 1:]:
            if is_duplicate_title(citation['title'], other.get('title', '')):
                errors.append(f"Duplicate title: {key} / {other.get('id')}")
        if citation.get('type') == 'patent':
            continue
        review = reviews.get(key)
        if not review:
            queue.append({'id': key, 'title': citation['title'], 'reason': 'unreviewed'})
            continue
        if review.get('corresponding_status') == 'not_explicit':
            queue.append({'id': key, 'title': citation['title'], 'reason': 'corresponding_not_explicit'})
        if not isinstance(review.get('source'), str) or not review['source'].startswith('https://'):
            errors.append(f"Missing HTTPS evidence source: {key}")
        try:
            date.fromisoformat(str(review.get('reviewed_on', '')))
        except ValueError:
            errors.append(f"Invalid review date: {key}")
        normalized_authors = [normalize_name(a) for a in authors]
        for role in ('co_first', 'co_second', 'corresponding'):
            people = review.get(role, [])
            if not isinstance(people, list) or any(not isinstance(p, str) or not p.strip() for p in people):
                errors.append(f"Invalid {role} list: {key}")
                continue
            names = [normalize_name(p) for p in people]
            if len(set(names)) != len(names):
                errors.append(f"Duplicate {role} names: {key}")
            for person, name in zip(people, names):
                if normalized_authors.count(name) != 1:
                    errors.append(f"{key}: {role} author must match exactly once: {person}")
            if role in ('co_first', 'co_second') and len(people) == 1:
                errors.append(f"{key}: {role} requires at least two authors")
        for role, absent in [('co_first', 'not_found'), ('corresponding', 'not_explicit')]:
            status = review.get(role + '_status')
            if status not in ('confirmed', absent) or (status == 'confirmed') != bool(review.get(role)):
                errors.append(f"Conflicting {role} status and names: {key}")
        if set(review.get('co_first', [])).intersection(review.get('co_second', [])):
            errors.append(f"Co-first/co-second overlap: {key}")
    for key in reviews.keys() - set(ids):
        errors.append(f"Reviewed citation disappeared or ID changed; reconcile explicitly: {key}")
    return errors, queue


def check(citations):
    return validate(citations, load_data('_data/publication_roles.yaml'), load_data('_data/sources.yaml'))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Validate without modifying citation data')
    parser.add_argument('--queue', type=Path, help='Write unreviewed/partial citations as JSON')
    args = parser.parse_args()
    errors, queue = check(load_data('_data/citations.yaml'))
    if args.queue:
        args.queue.parent.mkdir(parents=True, exist_ok=True)
        args.queue.write_text(json.dumps(queue, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    for error in errors:
        print('ERROR:', error)
    for item in queue:
        print('REVIEW:', item['id'], item['reason'])
    print(f'{len(errors)} errors; {len(queue)} citations require review')
    return bool(errors)


if __name__ == '__main__':
    raise SystemExit(main())
