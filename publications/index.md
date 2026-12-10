---
title: Publications
nav:
  order: 3
  tooltip: Published works
search: false
selected_publications:
  - doi:10.48550/arXiv.2605.24002
  - doi:10.48550/arXiv.2411.17839
  - doi:10.1021/acs.jctc.5c00090
  - doi:10.1038/s41524-024-01432-1
  - doi:10.1016/j.checat.2021.06.001
---

# {% include icon.html icon="fa-solid fa-book-open" %} {% include t.html key="publications.heading" %}

{% assign publications = site.data.citations | sort: "date" | reverse %}
{% assign patents = publications | where: "type", "patent" %}
{% assign publication_years = publications | group_by_exp: "publication", "publication.date | date: '%Y'" | sort: "name" | reverse %}

<div class="publications-browser" data-view="all">
  <div class="publications-toolbar">
    <div class="publication-tabs" role="group" aria-label="Publication category">
      <button type="button" class="publication-filter" data-publication-view="selected" aria-pressed="false" aria-controls="publication-results">{% include t.html key="publications.selected" %}</button>
      <button type="button" class="publication-filter active" data-publication-view="all" aria-pressed="true" aria-controls="publication-results">{% include t.html key="publications.all" %}</button>
      <button type="button" class="publication-filter" data-publication-view="patents" aria-pressed="false" aria-controls="publication-results">{% include t.html key="publications.tab_patents" %}</button>
    </div>
    <a href="https://scholar.google.com/citations?hl=en&user=ZrnibVwAAAAJ&sortby=pubdate" class="publication-scholar-link" target="_blank" rel="noopener">
      {% include icon.html icon="fa-brands fa-google" %} Google Scholar {% include icon.html icon="fa-solid fa-arrow-up-right-from-square" %}
    </a>
  </div>

  <div class="publication-author-index" hidden>
    {% for member in site.members %}
      <span data-member-name="{{ member.name | xml_escape }}" data-author-aliases="{{ member.aliases | jsonify | xml_escape }}"></span>
    {% endfor %}
  </div>
  <div class="publication-scroll" data-filter-scroll>
    <button type="button" class="filter-scroll-prev" aria-label="Scroll years left" aria-controls="publication-years-row" hidden>‹</button>
    <button type="button" class="filter-scroll-next" aria-label="Scroll years right" aria-controls="publication-years-row" hidden>›</button>
  <div id="publication-years-row" class="publication-years" role="group" aria-label="Publication year">
    <span class="publication-years-label">{% include t.html key="publications.year" %}</span>
    <button type="button" class="publication-year publication-option active" data-publication-year="all" aria-pressed="true" aria-controls="publication-results">{% include t.html key="publications.all_years" %}</button>
    {% assign has_older_publications = false %}
    {% for year in publication_years %}
      {% assign year_number = year.name | plus: 0 %}
      {% if year_number > 2023 %}
        <button type="button" class="publication-year publication-option" data-publication-year="{{ year.name }}" aria-pressed="false" aria-controls="publication-results">{{ year.name }}</button>
      {% else %}
        {% assign has_older_publications = true %}
      {% endif %}
    {% endfor %}
    {% if has_older_publications %}
      <button type="button" class="publication-year publication-option" data-publication-year="2023-and-earlier" aria-pressed="false" aria-controls="publication-results" aria-label="2023 and earlier">2023~</button>
    {% endif %}
  </div>

  </div>
  <div class="publication-scroll" data-filter-scroll>
    <button type="button" class="filter-scroll-prev" aria-label="Scroll topics left" aria-controls="publication-topics-row" hidden>‹</button>
    <button type="button" class="filter-scroll-next" aria-label="Scroll topics right" aria-controls="publication-topics-row" hidden>›</button>
  <div id="publication-topics-row" class="publication-topics" role="group" aria-label="Publication topics">
    <span class="publication-topics-label">{% include t.html key="publications.topics" %}</span>
    <button type="button" class="publication-topic publication-option active" data-publication-topic="all" aria-pressed="true" aria-controls="publication-results">{% include t.html key="publications.all_topics" %}</button>
    {% for topic in site.data.publication_topics %}
      <button type="button" class="publication-topic publication-option" data-publication-topic="{{ topic.id }}" aria-pressed="false" aria-controls="publication-results" style="--topic-color: {{ topic.color }};"><span class="publication-topic-dot" aria-hidden="true"></span>{{ topic.en | xml_escape }}</button>
    {% endfor %}
  </div>

  </div>
  <div class="publication-results-summary">
    <p class="publication-result-count" role="status" aria-live="polite" aria-atomic="true"></p>
    <button type="button" class="publication-reset" disabled>Reset filters</button>
  </div>
  <button type="button" class="publication-author-filter" hidden></button>
  <div id="publication-results">
    {% assign publication_number = publications.size | minus: patents.size %}
    {% assign patent_number = patents.size %}
    {% for year in publication_years %}
      <div class="publication-year-group" data-year="{{ year.name }}">
        <h2 class="publication-year-heading">{{ year.name }}</h2>
        {% for publication in year.items %}
          {% assign is_selected = false %}
          {% if page.selected_publications contains publication.id %}
            {% assign is_selected = true %}
          {% endif %}
          {% assign entry_number = publication_number %}
          {% if publication.type == 'patent' %}
            {% assign entry_number = patent_number %}
          {% endif %}
          <div class="publication-entry" data-authors="{{ publication.authors | jsonify | xml_escape }}" data-publication-id="{{ publication.id | xml_escape }}" data-year="{{ year.name }}" data-type="{{ publication.type | default: 'paper' }}" data-selected="{{ is_selected }}" data-topics="{{ publication.tags | join: '|' | replace: ' ', '-' | xml_escape }}">
            {% if is_selected %}
              {% include citation.html lookup=publication.id number=entry_number style="rich" all_authors=true reference_style=true highlight_authors=true %}
            {% else %}
              {% include citation.html lookup=publication.id number=entry_number all_authors=true reference_style=true highlight_authors=true %}
            {% endif %}
          </div>
          {% if publication.type == 'patent' %}
            {% assign patent_number = patent_number | minus: 1 %}
          {% else %}
            {% assign publication_number = publication_number | minus: 1 %}
          {% endif %}
        {% endfor %}
      </div>
    {% endfor %}
  </div>
  <p class="publication-empty" hidden>{% include t.html key="publications.empty" %}</p>
  <nav class="publication-pagination" aria-label="Publication pages" hidden></nav>
</div>
