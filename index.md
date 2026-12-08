---
---

{% capture explore_text %}{% include t.html key="home.explore" %}{% endcapture %}
{% capture join_details_text %}{% include t.html key="home.join_details" %}{% endcapture %}
{% capture all_publications_text %}{% include t.html key="home.all_publications" %}{% endcapture %}
{% capture more_news_text %}{% include t.html key="home.more_news" %}{% endcapture %}

<div class="home-hero">
  <h1 class="home-hero-title">{% include t.html en="Computational Materials Intelligence Lab" %}</h1>
  <p class="home-hero-desc content-block">
    We are a computational research group working at the interface of artificial intelligence and atomistic simulations, with a focus on the predictive design of functional materials. We develop AI-accelerated computational frameworks that enable efficient exploration of complex materials design spaces.
  </p>

  <div class="home-hero-cta">
    {%
      include button.html
      link="research"
      text=explore_text
      icon="fa-solid fa-arrow-right"
      flip=true
      style="bare"
    %}
  </div>
</div>

<!-- section break -->

<div class="home-section-heading">
  <h2>{% include t.html key="home.featured" %}</h2>
  {% include button.html link="publications" text=all_publications_text icon="fa-solid fa-arrow-right" flip=true style="bare" %}
</div>

{% assign sorted_publications = site.data.citations | sort: "date" | reverse %}
{% assign featured_publications = sorted_publications | where_exp: "citation", "citation.image != nil" | limit: 4 %}
<div class="slider-wrapper">
  <button class="slider-arrow prev" onclick="scrollSlider('research-slider', -1)" aria-label="Previous slider item">❮</button>
  <div class="slider-container" id="research-slider">
    {% for pub in featured_publications %}
      <div class="slide">
        {% include citation.html style="rich" lookup=pub.id hide_marker=true hide_tags=true date_format="%Y" hide_id=true %}
      </div>
    {% endfor %}
  </div>
  <button class="slider-arrow next" onclick="scrollSlider('research-slider', 1)" aria-label="Next slider item">❯</button>
</div>

<!-- section break -->

<div class="home-section-heading">
  <h2>{% include t.html key="home.updates" %}</h2>
  {% include button.html link="news" text=more_news_text icon="fa-solid fa-arrow-right" flip=true style="bare" %}
</div>

{% assign sorted_posts = site.posts | sort: "date" | reverse %}
<div class="cols home-news-grid" style="--cols: 2;">
  <div>
    {%- comment -%}
      Honors & achievements as a plain title + date list: they read as a
      record, so several are visible at once without paging through a slider.
      A post with `show_day: false` shows year-month only.
    {%- endcomment -%}
    {% assign honors_posts = sorted_posts | where_exp: "post", "post.tags contains 'achievements'" %}
    {% if honors_posts.size > 0 %}
      <ul class="home-highlight-list">
        {% for post in honors_posts limit: 4 %}
          <li>
            <a href="{{ post.url | relative_url | uri_escape }}">{% include t.html en=post.title %}</a>
            {% include home-post-meta.html post=post %}
          </li>
        {% endfor %}
      </ul>
    {% else %}
      <p style="color: var(--gray); font-style: italic; margin-top: 15px;">{% include t.html key="home.no_honors" %}</p>
    {% endif %}
  </div>

  <div>
    {% assign lab_life_posts = sorted_posts | where_exp: "post", "post.tags contains 'lab-life'" %}
    {% if lab_life_posts.size > 0 %}
      <div class="slider-wrapper">
        <button class="slider-arrow prev" onclick="scrollSlider('lab-life-slider', -1)" aria-label="Previous slider item">❮</button>
        <div class="slider-container" id="lab-life-slider">
          {% for post in lab_life_posts limit: 5 %}
            <div class="slide">
              {% include post-excerpt.html lookup=post.slug show_excerpt=false %}
            </div>
          {% endfor %}
        </div>
        <button class="slider-arrow next" onclick="scrollSlider('lab-life-slider', 1)" aria-label="Next slider item">❯</button>
      </div>
    {% else %}
      <p style="color: var(--gray); font-style: italic; margin-top: 15px;">{% include t.html key="home.no_lab_life" %}</p>
    {% endif %}
  </div>
</div>

<!-- section break -->

<div class="home-recruitment-banner">
  <h2>{% include icon.html icon="fa-solid fa-user-plus" %}{% include t.html key="home.join_title" %}</h2>
  <p class="content-block">
    We welcome applications from motivated people with diverse backgrounds in Chemistry, Physics, Materials Science, Chemical Engineering, Computer Science, and energy engineering who are interested in computational materials chemistry.
  </p>

  <div class="recruitment-cta">
    {%
      include button.html
      link="recruitment"
      text=join_details_text
      icon="fa-solid fa-circle-info"
      style="bare"
    %}
  </div>
</div>
