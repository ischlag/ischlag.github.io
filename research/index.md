---
layout: default
title: Research
---

<div class="research-intro">
  <p>Publications organised by research theme (each paper is listed under its primary theme; see <a href="https://scholar.google.com/citations?user=nFQJEskAAAAJ&view_op=list_works&sortby=pubdate" target="_blank">Google Scholar</a> for a chronological list). <em>* denotes equal contribution or co-supervision.</em></p>
</div>

## Foundational Architectures & Generalisation

<div class="research-section-intro">
  <p>Fast Weight Programmers, DeltaNet, linear-time attention, and self-modifying neural networks beyond standard Transformers.</p>
</div>

<div class="paper-list-compact">
  {% assign architecture_papers = "schnurr2026adapting,cerruti2026linear,huang2024deriving,schlag2023fast,schlag2023large,zhuge2023mindstorms,hutchins2022block,lewkowycz2022solving,irie2021modern,schlag2021learning,irie2021going,schlag2021linear,schlag2021augmenting,irie2021improving,schlag2019enhancing,schlag2018learning,schlag2017gated" | split: "," %}
  {% for paper_key in architecture_papers %}
    {% assign paper = site.data.publications | where: "key", paper_key | first %}
    {% if paper %}
      <div class="paper-compact">
        <div class="paper-title">{{ paper.title }}</div>
        <div class="paper-meta-compact">
          <span class="authors">{{ paper.authors }}</span> &middot;
          {% if paper.links.size > 0 %}
            <a href="{{ paper.links[0].url }}" class="venue-link" target="_blank">{{ paper.venue }} {{ paper.year }}</a>
          {% else %}
            <span class="venue">{{ paper.venue }} {{ paper.year }}</span>
          {% endif %}
          {% if paper.note %}<span class="paper-badge">{{ paper.note }}</span>{% endif %}
        </div>
      </div>
    {% endif %}
  {% endfor %}
</div>

## Scaling, Training Dynamics & Verifiable Open Models

<div class="research-section-intro">
  <p>Apertus at supercomputer scale, multimodal and compute-optimal scaling laws, low-precision training, RLVR, memorisation, and data governance.</p>
</div>

<div class="paper-list-compact">
  {% assign scaling_open_papers = "apertus2026v15,khandelwal2026scaling,garciagiraldo2026learning,limozin2026sft,coles2026engineering,irmiger2026vision,hernandezcano2025apertus,hernandez2025towards,xu2025positional,fan2025can,he2024understanding,anagnostidis2024navigating,schafer2024effect,schafer2024role,stanic2023languini" | split: "," %}
  {% for paper_key in scaling_open_papers %}
    {% assign paper = site.data.publications | where: "key", paper_key | first %}
    {% if paper %}
      <div class="paper-compact">
        <div class="paper-title">{{ paper.title }}</div>
        <div class="paper-meta-compact">
          <span class="authors">{{ paper.authors }}</span> &middot;
          {% if paper.links.size > 0 %}
            <a href="{{ paper.links[0].url }}" class="venue-link" target="_blank">{{ paper.venue }} {{ paper.year }}</a>
          {% else %}
            <span class="venue">{{ paper.venue }} {{ paper.year }}</span>
          {% endif %}
          {% if paper.note %}<span class="paper-badge">{{ paper.note }}</span>{% endif %}
        </div>
      </div>
    {% endif %}
  {% endfor %}
</div>

## Open Foundation Models for Science, Education & Society

<div class="research-section-intro">
  <p>Multilingual evaluation, exam-based benchmarks, safety alignment, and agentic privacy-utility trade-offs.</p>
</div>

<div class="paper-list-compact">
  {% assign society_papers = "doan2026personafactory,neuwinger2026aligned,zheng2026polar,kressig2026building,badanin2026concept,romanou2024include" | split: "," %}
  {% for paper_key in society_papers %}
    {% assign paper = site.data.publications | where: "key", paper_key | first %}
    {% if paper %}
      <div class="paper-compact">
        <div class="paper-title">{{ paper.title }}</div>
        <div class="paper-meta-compact">
          <span class="authors">{{ paper.authors }}</span> &middot;
          {% if paper.links.size > 0 %}
            <a href="{{ paper.links[0].url }}" class="venue-link" target="_blank">{{ paper.venue }} {{ paper.year }}</a>
          {% else %}
            <span class="venue">{{ paper.venue }} {{ paper.year }}</span>
          {% endif %}
          {% if paper.note %}<span class="paper-badge">{{ paper.note }}</span>{% endif %}
        </div>
      </div>
    {% endif %}
  {% endfor %}
</div>
