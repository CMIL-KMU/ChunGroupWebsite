
  ![on-push](../../actions/workflows/on-push.yaml/badge.svg)
  ![on-pull-request](../../actions/workflows/on-pull-request.yaml/badge.svg)
  ![on-schedule](../../actions/workflows/on-schedule.yaml/badge.svg)

  # Chun research group Website

  Visit **[chunlab.kookmin.ac.kr](https://chunlab.kookmin.ac.kr)** 🚀

  _Built with [Lab Website Template](https://greene-lab.gitbook.io/lab-website-template-docs)_

Publication filters are generated from `_data/citations.yaml`. A new year button
appears automatically when a publication from that year is added; 2023 and earlier
share the `2023~` filter. The default view is All publications.

The site is English-only. Edit the English content directly; shared interface
labels live in `_data/strings.yaml`. No language toggle or saved language setting
is used.

The citation update workflow assigns untagged publications to the five topics in
`_data/publication_topics.yaml`, using title and description keywords. It selects
up to three topics per publication and never creates additional categories.
Recognized tags set in `_data/sources.yaml` take priority over automatic assignment.
Unknown subjects fall back to Structure & dynamics; source tags can correct them.

Preprints remain opt-in: add their DOI or arXiv identifier to `_data/sources.yaml`
to include them in the next citation update. Do not edit the generated citations
file directly. Run the compiler with `python3 _cite/cite.py` and its regression
checks with `python3 -m unittest discover -s tests -v`.
