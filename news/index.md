---
title: News
nav:
  order: 4
  tooltip: Latest news from the lab
---

# {% include icon.html icon="fa-solid fa-newspaper" %}{% include t.html key="news.heading" %}

<div class="news-filters">
<button class="news-filter-prev" type="button" aria-label="Scroll tags left" aria-controls="news-tags-row" hidden>‹</button>
<button class="news-filter-next" type="button" aria-label="Scroll tags right" aria-controls="news-tags-row" hidden>›</button>
{% include tags.html tags=site.tags news=true id="news-tags-row" %}
</div>

<div class="news-results-summary">
  <p class="news-page-status" role="status" aria-live="polite"></p>
  <button class="news-reset" type="button" onclick="onSearchClear()" disabled>{% include icon.html icon="fa-solid fa-arrow-rotate-left" %} Reset filters</button>
</div>
<div class="news-list" data-page-size="10" data-mobile-page-size="5">
  {% assign news_posts = site.posts | sort: 'date' | reverse %}
  {% for post in news_posts %}
    {% include post-excerpt.html lookup=post.slug %}
  {% endfor %}
</div>
<nav class="news-pagination" aria-label="News pages" hidden></nav>
