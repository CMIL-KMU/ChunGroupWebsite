"""
cite process to convert sources and metasources into full citations
"""

import re
import traceback
import yaml
from importlib import import_module
from pathlib import Path
from dotenv import load_dotenv
from util import *
from topics import assign_topics, load_topics
from review import check as check_authorship


# load environment variables
load_dotenv()


# load member names and aliases for author normalization
name_mappings = {}
for member_file in Path("_members").glob("*.md"):
    try:
        content = member_file.read_text(encoding="utf-8")
        fm_match = re.match(r"^---\s*\n(.*?)\n---\s*\n", content, re.DOTALL)
        if fm_match:
            fm_data = yaml.safe_load(fm_match.group(1))
            name = fm_data.get("name")
            aliases = fm_data.get("aliases", [])
            if name:
                name_mappings[name.lower()] = name
                for alias in aliases:
                    name_mappings[alias.lower()] = name
                    # Also map stripped versions without dots or spaces
                    normalized_alias = re.sub(r"[^a-z]", "", alias.lower())
                    name_mappings[normalized_alias] = name
    except Exception as e:
        log(f"Error parsing member file {member_file.name}: {e}", level="WARNING")


# save errors/warnings for reporting at end
errors = []
warnings = []

# output citations file
output_file = "_data/citations.yaml"


PLUGIN_PRIORITY = {
    "sources.py": 4,
    "pubmed.py": 3,
    "orcid.py": 2,
    "google-scholar.py": 1
}


def merge_citations(base, secondary):
    """
    merge two citation dicts, prioritizing better sources (sources.py > pubmed.py > orcid.py > google-scholar.py)
    """
    base_plugin = base.get("plugin", "")
    sec_plugin = secondary.get("plugin", "")
    
    base_priority = PLUGIN_PRIORITY.get(base_plugin, 0)
    sec_priority = PLUGIN_PRIORITY.get(sec_plugin, 0)
    
    for key, value in secondary.items():
        if key == "id":
            # prioritize standard IDs (doi, pmcode, arxiv, etc.) over Google Scholar IDs
            base_id = str(base.get("id", ""))
            sec_id = str(value)
            
            base_is_standard = base_id.startswith("doi:") or base_id.startswith("pmid:") or base_id.startswith("arxiv:")
            sec_is_standard = sec_id.startswith("doi:") or sec_id.startswith("pmid:") or sec_id.startswith("arxiv:")
            
            if sec_is_standard and not base_is_standard:
                base["id"] = sec_id
            elif not sec_is_standard and base_is_standard:
                # keep base_id
                pass
            elif len(sec_id) > len(base_id):
                # fallback to length-based merge
                base["id"] = sec_id
            continue

        if not value:
            continue
            
        base_value = base.get(key)
        
        # Override if base has no value, or secondary has higher priority, or same priority but secondary is longer
        if (not base_value or 
            sec_priority > base_priority or 
            (sec_priority == base_priority and len(str(value)) > len(str(base_value)))):
            base[key] = value
    return base


log()

log("Compiling sources")

# compiled list of sources
sources = []

# in-order list of plugins to run
plugins = ["google-scholar", "pubmed", "orcid", "sources"]

# loop through plugins
for plugin in plugins:
    # convert into path object
    plugin = Path(f"plugins/{plugin}.py")

    log(f"Running {plugin.stem} plugin")

    # get all data files to process with current plugin
    files = Path.cwd().glob(f"_data/{plugin.stem}*.*")
    files = list(filter(lambda p: p.suffix in [".yaml", ".yml", ".json"], files))

    log(f"Found {len(files)} {plugin.stem}* data file(s)", indent=1)

    # loop through data files
    for file in files:
        log(f"Processing data file {file.name}", indent=1)

        # load data from file
        try:
            data = load_data(file)
            # check if file in correct format
            if not list_of_dicts(data):
                raise Exception(f"{file.name} data file not a list of dicts")
        except Exception as e:
            log(e, indent=2, level="ERROR")
            errors.append(e)
            continue

        # loop through data entries
        for index, entry in enumerate(data):
            log(f"Processing entry {index + 1} of {len(data)}, {label(entry)}", level=2)

            # run plugin on data entry to expand into multiple sources
            try:
                expanded = import_module(f"plugins.{plugin.stem}").main(entry)
                # check that plugin returned correct format
                if not list_of_dicts(expanded):
                    raise Exception(f"{plugin.stem} plugin didn't return list of dicts")
            # catch any plugin error
            except Exception as e:
                # log detailed pre-formatted/colored trace
                print(traceback.format_exc())
                # log high-level error
                log(e, indent=3, level="ERROR")
                errors.append(e)
                continue

            # loop through sources
            for source in expanded:
                if plugin.stem != "sources":
                    log(label(source), level=3)

                # include meta info about source
                source["plugin"] = plugin.name
                source["file"] = file.name

                # add source to compiled list
                sources.append(source)

            if plugin.stem != "sources":
                log(f"{len(expanded)} source(s)", indent=3)


log("Merging sources by id")

# merge sources with matching (non-blank) ids (case-insensitive)
for a in range(0, len(sources)):
    a_id = str(get_safe(sources, f"{a}.id", "")).strip()
    if not a_id:
        continue
    for b in range(a + 1, len(sources)):
        b_id = str(get_safe(sources, f"{b}.id", "")).strip()
        if b_id.lower() == a_id.lower():
            log(f"Found duplicate {b_id} (matches {a_id})", indent=2)
            sources[a].update(sources[b])
            sources[b] = {}
sources = [entry for entry in sources if entry]


# filter out preprints not explicitly included in sources.yaml
log("Filtering preprints (opt-in only)")
filtered_sources = []
for source in sources:
    citation_id = str(get_safe(source, "id", "")).lower()
    publisher_lower = str(get_safe(source, "publisher", "")).lower()
    # detect various preprint identifiers
    is_preprint = (
        any(p in citation_id for p in ["arxiv", "chemrxiv", "rs.3.rs"]) or
        any(p in publisher_lower for p in ["arxiv", "chemrxiv", "biorxiv", "medrxiv", "research square"])
    )
    is_from_sources = get_safe(source, "plugin", "") == "sources.py"

    if is_preprint and not is_from_sources:
        log(f"Removing preprint {citation_id} (not in sources.yaml)", indent=2)
        continue

    filtered_sources.append(source)
sources = filtered_sources


log(f"{len(sources)} total source(s) to cite")


log()

log("Generating citations")

# list of new citations
citations = []


# loop through compiled sources
for index, source in enumerate(sources):
    log(f"Processing source {index + 1} of {len(sources)}, {label(source)}")

    # if explicitly flagged, remove/ignore entry
    if get_safe(source, "remove", False) == True:
        continue

    # new citation data for source
    citation = {}

    # source id
    _id = get_safe(source, "id", "").strip()

    # Scholar's local IDs are not supported by Manubot. This also applies
    # after sources.yaml has attached tags and changed the plugin attribution.
    if has_scholar_metadata(source):
        log("Using citation metadata from Google Scholar", indent=1)
    elif _id:
        log("Using Manubot to generate citation", indent=1)

        try:
            # run manubot and set citation
            citation = cite_with_manubot(_id)

        # if manubot cannot cite source
        except Exception as e:
            plugin = get_safe(source, "plugin", "")
            file = get_safe(source, "file", "")
            
            # Try to recover from currently compiled _data/citations.yaml
            fallback_citation = None
            try:
                import yaml
                with open("_data/citations.yaml", "r", encoding="utf-8") as f:
                    existing_data = yaml.safe_load(f)
                    if isinstance(existing_data, list):
                        for cit in existing_data:
                            if str(cit.get("id", "")).lower() == _id.lower():
                                fallback_citation = cit.copy()
                                # Clean up plugin/file properties that cite.py will re-append
                                fallback_citation.pop("plugin", None)
                                fallback_citation.pop("file", None)
                                break
            except Exception:
                pass
                
            if fallback_citation:
                log(f"Manubot failed for {_id}. Recovered citation from existing _data/citations.yaml.", level="SUCCESS")
                citation = fallback_citation
            else:
                # if regular source (id entered by user), throw error
                if plugin == "sources.py":
                    log(e, indent=3, level="ERROR")
                    errors.append(f"Manubot could not generate citation for source {_id}")
                # otherwise, if from metasource (id retrieved from some third-party api), just warn
                else:
                    log(e, indent=3, level="WARNING")
                    warnings.append(
                        f"Manubot could not generate citation for source {_id} (from {file} with {plugin})"
                    )
                    # fall back to metadata retrieved by the plugin instead of discarding it
                    citation = {}

    # preserve fields from input source, overriding existing fields
    citation.update(source)

    # ensure date in proper format for correct date sorting
    if get_safe(citation, "date", ""):
        citation["date"] = format_date(get_safe(citation, "date", ""))

    # normalize author names based on member files
    normalized_authors = []
    for author in get_safe(citation, "authors", []):
        author_cleaned = author.strip()
        author_lower = author_cleaned.lower()
        author_no_dots = author_lower.replace(".", "")
        author_no_spaces = re.sub(r"[^a-z]", "", author_lower)
        
        if author_lower in name_mappings:
            normalized_authors.append(f"<u>{name_mappings[author_lower]}</u>")
        elif author_no_dots in name_mappings:
            normalized_authors.append(f"<u>{name_mappings[author_no_dots]}</u>")
        elif author_no_spaces in name_mappings:
            normalized_authors.append(f"<u>{name_mappings[author_no_spaces]}</u>")
        else:
            normalized_authors.append(author_cleaned)
    if normalized_authors:
        citation["authors"] = normalized_authors

    # determine type of citation
    citation_id = str(get_safe(citation, "id", "")).lower()
    publisher = str(get_safe(citation, "publisher", "")).lower()
    
    is_preprint = (
        any(p in citation_id for p in ["arxiv", "chemrxiv", "rs.3.rs"]) or
        any(p in publisher for p in ["arxiv", "chemrxiv", "biorxiv", "medrxiv", "research square"])
    )
    
    if "patent" in publisher or "patent" in citation_id:
        citation["type"] = "patent"
    elif is_preprint:
        citation["type"] = "preprint"
    else:
        citation["type"] = "paper"

    # add new citation to list
    citations.append(citation)


log()

log("Merging duplicate citations by title (removing preprint versions)")

# merge citations with matching titles, keeping published version over preprint
# group citations by title similarity
groups = []
for citation in citations:
    title = get_safe(citation, "title", "").strip()
    norm_title = normalize_title(title)
    if not norm_title:
        continue
    matched_group = None
    for group in groups:
        if any(is_duplicate_title(title, get_safe(item, "title", "")) for item in group):
            matched_group = group
            break
    if matched_group is not None:
        matched_group.append(citation)
    else:
        groups.append([citation])

# process each group
merged_citations = []
removed_ids = set()

for group in groups:
    if len(group) == 1:
        # no duplicates, keep as is
        merged_citations.append(group[0])
        continue

    # find published and preprint versions
    published = []
    preprints = []

    for citation in group:
        citation_id = get_safe(citation, "id", "")
        if not citation_id:
            continue
        publisher_lower = str(get_safe(citation, "publisher", "")).lower()
        is_preprint = (
            "chemrxiv" in citation_id.lower() or
            "arxiv" in citation_id.lower() or
            "chemrxiv" in publisher_lower or
            "arxiv" in publisher_lower or
            "biorxiv" in publisher_lower or
            "medrxiv" in publisher_lower or
            "research square" in publisher_lower
        )

        if is_preprint:
            preprints.append(citation)
        else:
            published.append(citation)

    # if there are published versions, merge them and discard preprints
    if published:
        # start with the first published version
        merged = published[0]
        for other in published[1:]:
            merged = merge_citations(merged, other)

        merged_citations.append(merged)

        # log removals
        for prep in preprints:
            prep_id = get_safe(prep, "id", "")
            log(f"Removing preprint {prep_id}, keeping published version(s)", indent=1)
            removed_ids.add(prep_id)
        for pub in published[1:]:
            pub_id = get_safe(pub, "id", "")
            log(f"Merged duplicate published version {pub_id}", indent=1)
            removed_ids.add(pub_id)

    # if only preprints, merge them
    elif preprints:
        log(
            f"Only preprint versions found for title, merging {len(preprints)} versions",
            indent=1,
        )
        merged = preprints[0]
        for other in preprints[1:]:
            merged = merge_citations(merged, other)
            removed_ids.add(get_safe(other, "id", ""))
        merged_citations.append(merged)

# also add citations without titles (shouldn't happen, but just in case)
for citation in citations:
    title = get_safe(citation, "title", "").strip()
    norm_title = normalize_title(title)
    citation_id = get_safe(citation, "id", "")
    if not norm_title and citation_id and citation_id not in removed_ids:
        merged_citations.append(citation)

citations = merged_citations

# Apply the same bounded vocabulary that the publication page uses for filters.
# Curated source tags are preserved; new untagged papers are classified here.
log("Assigning publication topics")
topic_catalog = load_topics()
for citation in citations:
    citation["tags"] = assign_topics(citation, topic_catalog)


log("Validating citations and verified authorship before saving")
try:
    review_errors, review_queue = check_authorship(citations)
    errors.extend(review_errors)
    for item in review_queue:
        log(f"Authorship review needed: {item['id']} ({item['reason']})", level="WARNING")
except Exception as e:
    errors.append(f"Authorship validation failed: {e}")

log()

if len(errors) > 0:
    log("Errors occurred during compilation. Aborting save to prevent overwriting with incomplete data.", level="ERROR")
else:
    log("Saving updated citations")
    # save new citations
    try:
        save_data(output_file, citations)
    except Exception as e:
        log(e, level="ERROR")
        errors.append(e)


log()


# exit at end, so user can see all errors/warnings in one run
if len(warnings):
    log(f"{len(warnings)} warning(s) occurred above", level="WARNING")
    for warning in warnings:
        log(warning, indent=1, level="WARNING")

if len(errors):
    log(f"{len(errors)} error(s) occurred above", level="ERROR")
    for error in errors:
        log(error, indent=1, level="ERROR")
    log()
    # A compilation that aborted its save must not report a successful refresh.
    exit(1)

else:
    log("All done!", level="SUCCESS")

log()
