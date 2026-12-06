---
layout: default
title: Writing
description: Essays, technical notes, and commentary on open-source AI, language models, and neural architectures.
---

<section class="writing-index">
  <p class="page-description">Essays, technical write-ups, and commentary on open-source AI, large language models, and neural architectures.</p>

  {% assign posts = site.writing | where_exp: "p", "p.draft != true" | sort: "date" | reverse %}
  {% if posts.size > 0 %}
    <div class="writing-list">
      {% for post in posts %}
        <article class="writing-entry">
          <div class="writing-entry-date">{{ post.date | date: "%b %Y" }}</div>
          <div class="writing-entry-content">
            <h2><a href="{{ post.url | relative_url }}">{{ post.title }}</a></h2>
            {% if post.description %}
              <p>{{ post.description }}</p>
            {% elsif post.subtitle %}
              <p>{{ post.subtitle }}</p>
            {% endif %}
          </div>
        </article>
      {% endfor %}
    </div>
  {% else %}
    <p class="writing-empty">First articles coming soon.</p>
  {% endif %}
</section>
