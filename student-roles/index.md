---
layout: default
title: Open Student Roles in the Apertus Team
noindex: true
sitemap: false
---

{% comment %}
Unlinked page (noindex, not in the sitemap): only people with the URL find it.
Each role is a file in _roles/ and gets its own page at /student-roles/<file name>/.
To add a role, copy a file in _roles/; the list is sorted by "order".
Apertus 2 Flash roles carry the project name as a title prefix and "project: Apertus 2 Flash".
Set "status: Taken" once a role is filled.
{% endcomment %}

{% assign roles = site.roles | sort: "order" %}

# Open Student Roles in the Apertus Team

Open positions for ETH Zurich students in the Apertus team, for the winter break and the spring semester 2027. Click a role for the details and the application form.

<ul class="role-list">
{% for r in roles %}
  <li><a href="{{ r.url | relative_url }}">{{ r.title }}</a>{% if r.status == "Taken" %} <strong class="role-taken">Taken</strong>{% endif %} <span class="role-note">{{ r.type }}{% if r.positions %}, {{ r.positions }} position{% if r.positions != 1 %}s{% endif %}{% endif %}</span></li>
{% endfor %}
</ul>
