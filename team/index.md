---
title: Team
nav:
  order: 2
  tooltip: About our team
---

{% include member-tabs.html active="team" %}

<h1 class="member-page-title"><i class="icon fa-solid fa-users" aria-hidden="true"></i><span>{% include t.html key="team.heading" %}</span></h1>

{% include member-list.html exclude_pi=true %}

{% include section.html %}

<div class="content-block" markdown="1">
Please [reach out]({{ '/recruitment/' | relative_url }}) if you are interested in joining!
</div>
