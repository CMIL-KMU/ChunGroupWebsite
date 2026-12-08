---
title: News
nav:
  order: 4
  tooltip: Latest news from the lab
---

# {% include icon.html icon="fa-solid fa-newspaper" %}{% include t.html key="news.heading" %}

{% include tags.html tags=site.tags %}

{% include search-info.html %}

<p class="news-page-status" role="status" aria-live="polite"></p>
<div class="news-list" data-page-size="10" data-mobile-page-size="5">
  {% assign news_posts = site.posts | sort: 'date' | reverse %}
  {% for post in news_posts %}
    {% include post-excerpt.html lookup=post.slug %}
  {% endfor %}
</div>
<nav class="news-pagination" aria-label="News pages" hidden></nav>
