"""Assign publications to a small, fixed topic vocabulary without an external API."""
import html
import re
from pathlib import Path

import yaml


def load_topics(path=Path("_data/publication_topics.yaml")):
    topics = yaml.safe_load(Path(path).read_text(encoding="utf-8"))
    if not isinstance(topics, list) or not 5 <= len(topics) <= 7:
        raise ValueError("Publication topics must contain 5 to 7 categories")
    ids = [topic["id"] for topic in topics]
    tags = [topic["tag"] for topic in topics]
    if len(set(ids)) != len(ids) or len(set(tags)) != len(tags):
        raise ValueError("Publication topic IDs and tags must be unique")
    if sum(bool(topic.get("fallback")) for topic in topics) != 1:
        raise ValueError("Exactly one topic must be the classification fallback")
    for topic in topics:
        if topic["id"] != topic["tag"].replace(" ", "-"):
            raise ValueError("Topic IDs must match their hyphenated tags")
        for pattern in topic["keywords"]:
            re.compile(pattern)
    return topics


def assign_topics(citation, topics):
    # Keep deliberate source tags, normalizing their spelling into the catalog.
    aliases = {}
    for topic in topics:
        for alias in [topic["tag"], topic["id"], topic["en"], *topic.get("aliases", [])]:
            aliases[alias.casefold()] = topic["tag"]
    curated = set()
    for tag in citation.get("tags", []) or []:
        canonical = aliases.get(str(tag).strip().casefold())
        if canonical:
            curated.add(canonical)
    if curated:
        return [topic["tag"] for topic in topics if topic["tag"] in curated]

    text = " ".join(str(citation.get(field, "") or "") for field in ("title", "description", "abstract"))
    text = re.sub(r"<[^>]*>", "", html.unescape(text)).casefold()
    text = re.sub(r"[\W_]+", " ", text)
    ranked = []
    for index, topic in enumerate(topics):
        score = sum(bool(re.search(pattern, text)) for pattern in topic["keywords"])
        if score:
            ranked.append((score, index, topic["tag"]))
    # At most three relevant topics per automatically classified publication.
    ranked.sort(key=lambda item: (-item[0], item[1]))
    selected = {tag for _, _, tag in ranked[:3]}
    return [topic["tag"] for topic in topics if topic["tag"] in selected] or [
        next(topic["tag"] for topic in topics if topic.get("fallback"))
    ]
