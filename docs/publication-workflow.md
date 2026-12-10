# Publication update workflow

## Ownership of data

- `_data/citations.yaml`: generated bibliography. Do not hand-edit during routine updates.
- `_data/sources.yaml`: persistent corrections, full author lists, titles, images, tags and `remove: true` exclusions. Corrections survive Scholar/ORCID refreshes.
- `_data/publication_roles.yaml`: manually verified authorship, keyed by the exact citation ID. The compiler never overwrites this file. Record the original PDF or versioned arXiv URL and review date.
- `_includes/citation.html` and `_plugins/publication_reference.rb`: shared rendering for Publications and homepage Featured publications. Member highlighting and authorship symbols are presentation only; they never enter author search data.

## Routine update (local and CI use the same command)

From the repository root, with `_cite/requirements.txt` installed:

```sh
python _cite/update.py
```

This runs regression tests, collects bibliography data, applies curated source corrections, removes duplicates, assigns the bounded topic vocabulary, validates reviewed authors against the result, and saves atomically. The last valid bibliography stays intact if validation or serialization fails. CI commits only the generated citations after this command succeeds; deployment runs a shared-filter rendering check.

New publications may appear without symbols. They are listed as `unreviewed` in the update log and GitHub Actions step summary. No author role is inferred from order, CRediT statements, or initials. Per the owner’s instruction, an email specifically identifying the paper’s contact author is acceptable correspondence evidence even without the words “corresponding author”. Record that basis in the review note. A directory of every author’s email does not distinguish the corresponding author; keep those cases in the review queue unless the owner confirms them.

```sh
python _cite/review.py --check
python _cite/review.py --queue /tmp/publication-review.json
bundle exec ruby _cite/check_rendering.rb
```

## Reviewing a new paper or a revised version

1. Match DOI/arXiv ID and full title against the original. For arXiv use the current official version, then save the versioned evidence URL when available. A changed ID or published successor requires explicit reconciliation of the review record.
2. Read the author line, footnotes, Author Information, Contributions and Acknowledgments. Visually check superscripts if PDF text extraction makes the mapping ambiguous. Equal-contribution notes can be at the end of the paper.
3. Match complete names, including accents and initials expanded by the source. Never equate two people solely because both are `H.C.`. Resolve abbreviated bibliography names through `sources.yaml` before attaching roles.
4. Add a registry entry like the following. Empty lists with `not_found`/`not_explicit` mean the designation was not found in the reviewed source, not an inferred negative role.

```yaml
doi:10.example/paper:
  reviewed_on: '2026-12-10'
  source: https://publisher.example/paper
  co_first: [First Author, Second Author]
  co_first_status: confirmed
  corresponding: [Senior Author]
  corresponding_status: confirmed
  note: Author footnote and correspondence section checked against full names.
```

Use `co_first: []` with `co_first_status: not_found`, and `corresponding: []` with `corresponding_status: not_explicit` when appropriate. Explicit co-second authors go in `co_second`, never `co_first`. Symbols are consistently `†` co-first, `‡` co-second, `*` corresponding; the legend explains only symbols present in the displayed author list. The homepage retains its existing long-author-list abbreviation.

5. Run the validation commands and tests, inspect both pages at desktop and mobile widths, then review the diff. Metadata changes that no longer match a reviewed name, missing reviewed IDs, repeated YAML keys, duplicate papers, and resurrected excluded records fail validation. Correct the source evidence or canonical ID; do not bypass validation by deleting a review to make CI pass.

## Duplicates and corrections

Keep the canonical DOI record and mark the duplicate Scholar ID `remove: true` in `sources.yaml`. Preserve useful fields on the canonical record and repair corrupted chemical formula titles there. The compiler's existing removal step prevents excluded IDs from reappearing after refresh. Keep the roles registry keyed to the retained ID.

## Current boundaries

- The stable-materials LLM workshop paper remains unresolved: it lists every author’s email without distinguishing a contact author.
- AtomisticSkills: Rafael Gómez-Bombarelli is the corresponding author, confirmed by the owner on 2026-12-10 and supported by the contact email in the official arXiv version. Preserve this confirmation across metadata refreshes.
- AtomisticSkills has co-second authors, not co-first authors. In the multi-element nanoparticle paper, the equal-contribution `H.C.` is Hyesung Choi, not Hoje Chun.
- The Drive-only KRICT ChemDX Hackathon paper is not yet added to the site; add its DOI to `sources.yaml` and its verified registry entry together when publishing it.
- Drive files are evidence, not an automatic ingestion feed. New/revised PDFs and arXiv revisions require a fresh evidence check; automated metadata refresh does not establish authorship roles or detect every scientific revision.
- These checks reduce common errors, but do not replace reading the original. The existing weekly workflow schedule is unchanged.
