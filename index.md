---
layout: default
title: Imanol Schlag
---

<div class="hero-section">
  <div class="hero-content">
    <div class="hero-text">
      <p class="hero-role">Apertus Lead at ETH Zurich &middot; AI Research Scientist, <a href="https://ai.ethz.ch/" target="_blank">ETH AI Center</a></p>
      <p>
        I co-lead the development of <a href="https://apertus-ai.org/" target="_blank">Apertus</a>, the flagship open-source large language model of the <a href="https://www.swiss-ai.org/" target="_blank">Swiss AI Initiative</a>. Together with a large cross-institutional team of engineers, researchers, and students across Switzerland, we build <strong>fully open, responsibly trained, and trustworthy</strong> large language models at the scale of thousands of GPUs on the Alps supercomputer at <a href="https://www.cscs.ch/" target="_blank">CSCS</a>.
      </p>
      <p>
        My research spans large-scale open language modelling, neural architectures (including <a href="https://proceedings.mlr.press/v139/schlag21a" target="_blank">DeltaNet</a>, a linear-time attention alternative now at the core of some of the world's largest open-weight models, including Alibaba's Qwen3.5 to Qwen4 family and Moonshot AI's Kimi K3), and scaling and generalisation.
      </p>
      <p>
        At ETH Zurich, I teach <a href="https://ai.ethz.ch/education/courses/large-scale-ai-engineering.html" target="_blank">Large-Scale AI Engineering</a>, giving MSc students hands-on experience training distributed neural networks on Alps. I also serve on the advisory boards of <a href="https://zentrumsds.ch/governance-und-historie/#beirat" target="_blank">Zentrum SDS</a> (Swiss Centre for Digital Sovereignty), <a href="https://einstain.ch/de/organisation" target="_blank">EinstAIn</a>, and the <a href="https://swissai.ch/uber-uns" target="_blank">Swiss AI Association</a> (formerly KImpact), and help shape <a href="https://vrenni.ai/de/about" target="_blank">vrenni.ai</a> to empower SMEs with Apertus.
      </p>
    </div>

    <div class="hero-image">
      <img src="/assets/images/imanol-schlag.jpg" alt="Imanol Schlag" class="profile-photo">
      <div class="social-icons">
        <a href="mailto:ischlag@ethz.ch">[email]</a>
        <a href="https://scholar.google.com/citations?user=nFQJEskAAAAJ&view_op=list_works&sortby=pubdate" target="_blank">[Google Scholar]</a>
        <a href="https://github.com/ischlag" target="_blank">[GitHub]</a>
        <a href="https://twitter.com/imanolschlag" target="_blank">[Twitter/X]</a>
        <a href="https://www.linkedin.com/in/imanol-schlag-609b65b0/" target="_blank">[LinkedIn]</a>
      </div>
    </div>
  </div>
</div>

<section class="about-section">
  <h2>Research</h2>
  <p>My research asks how we can build neural systems that <strong>learn and generalise beyond the limits of today's static models</strong>, and how <strong>open, verifiable foundation models</strong> can serve as durable infrastructure for science, education, and society. It spans three interconnected directions:</p>

  <p><strong>Foundational Architectures &amp; Generalisation.</strong> Today's large models rely on static weights trained in large batches and limited to in-context adaptation. My core research investigates neural computation beyond standard Transformers: <strong>Fast Weight Programmers</strong>, self-modifying neural networks, and linear-time attention mechanisms that enable richer memory, continual adaptation, and systematic generalisation. This line introduced <a href="https://proceedings.mlr.press/v139/schlag21a" target="_blank">DeltaNet</a> (with <a href="https://www.cs.yale.edu/homes/irie/" target="_blank">Kazuki Irie</a> and <a href="https://people.idsia.ch/~juergen/" target="_blank">Jürgen Schmidhuber</a>), whose variants now sit at the core of some of the world's largest open-weight models, including Alibaba's Qwen3.5 to Qwen4 family and Moonshot AI's Kimi K3.</p>

  <p><strong>Scaling, Training Dynamics &amp; Verifiable Open Models.</strong> Building <a href="https://apertus-ai.org/" target="_blank">Apertus</a> at the scale of thousands of GPUs on the Alps supercomputer serves as a scientific platform to study questions accessible only when controlling the full stack: compute-optimal and multimodal scaling laws, low-precision training (such as FP8), post-training and reinforcement learning with verifiable rewards, and <strong>verifiable, trustworthy training</strong> (quantifying the effects of data governance, opt-outs, and memorisation, and making training runs reproducible and verifiable end to end).</p>

  <p><strong>Open Foundation Models for Science, Education &amp; Society.</strong> As scientific discovery and university education become increasingly mediated by foundation models, relying solely on opaque commercial APIs creates structural risks for academia and society. A growing part of my work explores how fully open models can be systematically evaluated, adapted, and deployed for scientific workflows, pedagogical impact, and public-interest applications.</p>
</section>

<section class="selected-publications">
  <h2>Selected Publications</h2>
  <div class="publication-items">
    <p><em>Apertus: Democratizing Open and Compliant LLMs for Global Language Environments</em><br>
    A. Hernández-Cano, A. Hägele, A.H. Huang, A. Romanou, ..., <strong>I. Schlag</strong>, et al. &middot; <a href="https://aclanthology.org/2026.acl-long.2172/" target="_blank">ACL 2026</a></p>

    <p><em>Scaling Laws for Multimodal Data Mixtures</em><br>
    A. Khandelwal, A.K. Tarun, Y. Xu, <strong>I. Schlag</strong>, G. Farnadi, S. Reddy, L. Zettlemoyer, A. Bosselut &middot; <a href="https://arxiv.org/abs/2610.14423" target="_blank">NeurIPS 2026 (Spotlight)</a></p>

    <p><em>Towards Fully FP8 GEMM LLM Training at Scale</em><br>
    A. Hernández-Cano, D. Garbaya, <strong>I. Schlag</strong>, M. Jaggi &middot; <a href="https://arxiv.org/abs/2505.20524" target="_blank">NeurIPS 2025</a></p>

    <p><em>Positional Fragility in LLMs: How Offset Effects Reshape Our Understanding of Memorization Risks</em><br>
    Y. Xu, A.-J. Solergibert i Llaquet, A. Bosselut, <strong>I. Schlag</strong> &middot; <a href="https://arxiv.org/abs/2505.13171" target="_blank">NeurIPS 2025</a></p>

    <p><em>Can Performant LLMs Be Ethical? Quantifying the Impact of Web Crawling Opt-Outs</em><br>
    D. Fan, V. Sabolčec, M. Ansaripour, A.K. Tarun, M. Jaggi, A. Bosselut, <strong>I. Schlag</strong> &middot; <a href="https://arxiv.org/abs/2504.06219" target="_blank">COLM 2025 (Oral)</a></p>

    <p><em>A Modern Self-Referential Weight Matrix That Learns to Modify Itself</em><br>
    K. Irie*, <strong>I. Schlag</strong>*, R. Csordás, J. Schmidhuber &middot; <a href="https://proceedings.mlr.press/v162/irie22b" target="_blank">ICML 2022</a></p>

    <p><em>Linear Transformers are Secretly Fast Weight Programmers</em><br>
    <strong>I. Schlag</strong>*, K. Irie*, J. Schmidhuber &middot; <a href="https://proceedings.mlr.press/v139/schlag21a/" target="_blank">ICML 2021</a> (introduced DeltaNet)</p>
  </div>
  <p><a href="/research/" class="view-all-link">View all publications</a></p>
</section>

<section class="news-section">
  <h2>Recent Highlights</h2>
  <div class="news-items">
    <p><span class="news-date">Dec 2026</span> &mdash; 2 papers accepted at ICLR 2027 on <a href="https://arxiv.org/abs/2609.36337" target="_blank">linear-time tabular ICL</a> and <a href="https://arxiv.org/abs/2610.40516" target="_blank">multilingual safety training</a></p>
    <p><span class="news-date">Dec 2026</span> &mdash; Published an interactive essay on <a href="/writing/cost-of-ai-independence/">the cost of AI independence</a> for Switzerland</p>
    <p><span class="news-date">Nov 2026</span> &mdash; Top-5 finalist for "Pioneer of the Year" at the <a href="https://www.digitaleconomyaward.ch/images/content/DigitalEconomyAward2026_PressRelease_EN.pdf" target="_blank">Digital Economy Award 2026</a></p>
    <p><span class="news-date">Nov 2026</span> &mdash; Invited talk at the <a href="https://www.sofair.uk/" target="_blank">SOFAIR Global Summit on Open Source AI</a> in London 🇬🇧 and keynote at the 2nd Japanese Symposium on Open LLMs (NII / LLMC) in Tokyo 🇯🇵</p>
    <p><span class="news-date">Oct 2026</span> &mdash; Published the <a href="https://arxiv.org/abs/2610.15542" target="_blank">Apertus 1.5 technical report</a> on arXiv</p>
    <p><span class="news-date">Sep 2026</span> &mdash; 3 papers accepted at NeurIPS 2026: 1 spotlight on <a href="https://arxiv.org/abs/2610.14423" target="_blank">multimodal data-mixture scaling laws</a> and 2 posters in the Evaluations &amp; Datasets Track on <a href="https://arxiv.org/abs/2605.19127" target="_blank">agent privacy-utility (POLAR-Bench)</a> and <a href="https://arxiv.org/abs/2604.23747" target="_blank">SFT-then-RL for reasoning</a></p>
    <p><span class="news-date">Sep 2026</span> &mdash; <a href="https://ethz.ch/en/news-and-events/eth-news/news/2026/09/apertus-partners-with-protons-lumo-ai-assistant.html" target="_blank">Apertus partners with Proton's Lumo AI assistant</a> (<a href="https://proton.me/blog/lumo-apertus-partnership" target="_blank">Proton blog</a>)</p>
    <p><span class="news-date">Jul 2026</span> &mdash; 🎉 Released <a href="https://apertus-ai.org/articles/2026-07-apertus-1-5/" target="_blank">Apertus 1.5</a>: continued pretraining on 2T additional tokens, image and (experimental) speech input, 262k context, and optional thinking mode (<a href="https://huggingface.co/swiss-ai/Apertus-v1.5-70B" target="_blank">Hugging Face</a>, <a href="https://ai.ethz.ch/news-and-events/ai-center-news/2026/07/apertus-15-building-the-next-generation-of-open-ai-infrastructure.html" target="_blank">ETH AI Center news</a>)</p>
    <p><span class="news-date">Jun 2026</span> &mdash; 🎉 Released <a href="https://apertus-ai.org/articles/2026-06-apertus-mini/" target="_blank">Apertus Mini</a>: 0.5B, 1.5B, and 4B models distilled from Apertus 8B (<a href="https://huggingface.co/collections/swiss-ai/apertus-mini-6a1ed4b1b7983e243a7e6e5a" target="_blank">Hugging Face</a>)</p>
    <p><span class="news-date">Jun 2026</span> &mdash; Received the <a href="https://www.swissnlp.org/" target="_blank">SwissNLP Award 2026</a> for Apertus at SwissText</p>
    <p><span class="news-date">Jun 2026</span> &mdash; Invited talk at the <a href="https://santafe.edu/info/epistemic-institutions-in-the-age-of-ai/abstract" target="_blank">Santa Fe Institute</a> in New Mexico, USA 🇺🇸, on epistemic institutions in the age of AI</p>
    <p><span class="news-date">Jan 2026</span> &mdash; Received the Global Swiss AI Award 2025 from the Mindfire Foundation for Apertus (<a href="https://www.bilanz.ch/unternehmen/global-swiss-ai-award-geht-an-bjoern-ommer-und-apertus/m1z6hqv" target="_blank">Bilanz</a>)</p>
  </div>
  <details class="news-older">
    <summary>Show all news &amp; talks (2023-2026)</summary>
    <div class="news-items">
      <p><span class="news-date">Nov 2026</span> &mdash; Input talk and panel discussion "KI zwischen Kontrolle und Autonomie" at the University of Bern</p>
      <p><span class="news-date">Nov 2026</span> &mdash; Invited talk at the EY Apéro Bern</p>
      <p><span class="news-date">Nov 2026</span> &mdash; Virtual talk on Apertus for the <a href="https://www.santafe.edu/" target="_blank">Santa Fe Institute</a>, CMU, and Lumina working group 🇺🇸</p>
      <p><span class="news-date">Nov 2026</span> &mdash; Keynote and panel discussion at the <a href="https://www.sfi.ch/am26" target="_blank">Swiss Finance Institute (SFI) Annual Meeting 2026</a> in Zurich</p>
      <p><span class="news-date">Nov 2026</span> &mdash; Invited talk at the <a href="https://machine-intelligence.io/" target="_blank">Machine Intelligence Summit</a> at IPZ Dübendorf</p>
      <p><span class="news-date">Oct 2026</span> &mdash; Public lecture at the <a href="https://www.ngw.ch/" target="_blank">Naturwissenschaftliche Gesellschaft Winterthur (NGW)</a> (<a href="https://youtu.be/PQSSCrOkhyA" target="_blank">recording</a>)</p>
      <p><span class="news-date">Oct 2026</span> &mdash; Invited talk at <a href="https://www.fhnw.ch/" target="_blank">FHNW</a> School of Computer Science in Windisch</p>
      <p><span class="news-date">Oct 2026</span> &mdash; Talk guest on Patrick Karpiczenko's "Zukunftsmusik: Macht &amp; KI" at <a href="https://www.schauspielhaus.ch/" target="_blank">Schauspielhaus Zürich</a></p>
      <p><span class="news-date">Oct 2026</span> &mdash; Main-stage panel at the <a href="https://fro.tuebingen.ai/" target="_blank">Frontier AI Innovation Conference</a> (German AI Centers &amp; ELIAS Alliance) in Stuttgart, Germany 🇩🇪</p>
      <p><span class="news-date">Oct 2026</span> &mdash; Workshop and main-stage panel at the <a href="https://www.plusx.ai/" target="_blank">AI+X Summit 2026</a> in Zurich</p>
      <p><span class="news-date">Sep 2026</span> &mdash; Co-organised the <a href="https://luma.com/yz3g1757" target="_blank">3rd Open LLM Builders Summit</a> at the ETH AI Center</p>
      <p><span class="news-date">Sep 2026</span> &mdash; Invited talk "Apertus - Democratizing the Foundation for Global Sovereign AI" at the <a href="https://digitalswitzerland.com/events/digitalswitzerland-forum-2026" target="_blank">digitalswitzerland forum 2026</a> in Bern, alongside Federal Councillor Albert Rösti</p>
      <p><span class="news-date">Sep 2026</span> &mdash; Invited talk at the <a href="https://www.buhlergroup.com/" target="_blank">Bühler</a> Innovation Day</p>
      <p><span class="news-date">Sep 2026</span> &mdash; Invited talk at <a href="https://hackapertus.ch/" target="_blank">Hack Apertus</a>, the Switzerland-wide open-source hackathon series building on Apertus</p>
      <p><span class="news-date">Sep 2026</span> &mdash; Invited talk in the <a href="https://fh-hwz.ch/de/weiterbildung/cas/cas-agentic-ai-hwz" target="_blank">CAS Agentic AI</a> at the HWZ Hochschule für Wirtschaft Zürich</p>
      <p><span class="news-date">Jun 2026</span> &mdash; Keynote at the <a href="https://www.alumni.ethz.ch/en/welcome/affiliate-organisations/schweiz/ortsgruppe-zuerich.html" target="_blank">ETH Alumni</a> event "KI - Quo vadis" in the ETH Audimax (400+ people), presenting Apertus and the state of AI models</p>
      <p><span class="news-date">Jun 2026</span> &mdash; Presentation on Apertus at <a href="https://ethz-foundation.ch/tg26/" target="_blank">Thanks Giving 2026</a>, the ETH Zürich Foundation's annual event for its donors</p>
      <p><span class="news-date">May 2026</span> &mdash; Keynote at the <a href="https://www.ch-open.ch/open-source-ai-conference-2026/" target="_blank">Open Source AI Conference</a></p>
      <p><span class="news-date">May 2026</span> &mdash; Invited talk at <a href="https://www.supsi.ch/en/apertus-democratizing-the-foundation-for-global-sovereign-ai" target="_blank">SUPSI</a> on Apertus and democratising the foundation for global sovereign AI</p>
      <p><span class="news-date">Apr 2026</span> &mdash; Keynote at the <a href="https://www.hpcadvisorycouncil.ch/agenda/" target="_blank">HPC-AI Swiss Conference</a></p>
      <p><span class="news-date">Apr 2026</span> &mdash; Keynote at the <a href="https://sds2026.ch/" target="_blank">Swiss Conference on Data Science and AI (SDS 2026)</a></p>
      <p><span class="news-date">Apr 2026</span> &mdash; Keynote at the <a href="https://uphillconf.com/archive/2026/" target="_blank">Uphill Conference</a></p>
      <p><span class="news-date">Apr 2026</span> &mdash; Keynote at the <a href="https://www.genaizurich.ch/speakers" target="_blank">GenAI Zurich</a> conference</p>
      <p><span class="news-date">Mar 2026</span> &mdash; Keynote at the <a href="https://www.ey.com/en_ch/events/2026/03/ey-national-ai-conference-2026" target="_blank">EY National AI Conference</a></p>
      <p><span class="news-date">Mar 2026</span> &mdash; Panel discussion on <a href="https://www.m4music.ch/events/de/2026/m4music-festival/conference/ki-im-musikschaffen-zwischen-recht-kreativitat-und-zukunftsperspektiven/" target="_blank">KI im Musikschaffen - zwischen Recht, Kreativität und Zukunftsperspektiven</a> at the m4music Festival</p>
      <p><span class="news-date">Mar 2026</span> &mdash; Presentation on Apertus and the Swiss AI Initiative to the AI@EC Network, the European Commission's internal AI community led by the Directorate-General for Translation</p>
      <p><span class="news-date">Mar 2026</span> &mdash; <a href="https://allenai.org/blog/olmohybrid" target="_blank">OLMo Hybrid</a> by the Allen Institute for AI uses a close variant of <a href="https://proceedings.mlr.press/v139/schlag21a" target="_blank">DeltaNet</a></p>
      <p><span class="news-date">Feb 2026</span> &mdash; Lecture at the <a href="https://www.ivz.ch/index.html" target="_blank">Industrieverband Zürich (IVZ)</a></p>
      <p><span class="news-date">Feb 2026</span> &mdash; Presentation on Apertus at the <a href="https://agenda-ch-sap-public-services-forum-2026.cfapps.eu10-004.hana.ondemand.com/#/event/components/1244/agenda_items/3048/show" target="_blank">SAP Public Services Forum</a></p>
      <p><span class="news-date">Dec 2025</span> &mdash; Invited talk at the <a href="https://www.meetup.com/language-ai-meetup/" target="_blank">Language AI Meetup</a></p>
      <p><span class="news-date">Nov 2025</span> &mdash; Invited talk at the <a href="https://www.microsoft.com/en-us/research/lab/spatial-ai-zurich/" target="_blank">Microsoft Spatial AI Lab</a></p>
      <p><span class="news-date">Nov 2025</span> &mdash; Invited talk at the Swisscom Event «AI Governance, Risk und Compliance (GRC) für schweizer Banken»</p>
      <p><span class="news-date">Nov 2025</span> &mdash; Invited talk and discussion at the <a href="https://www.schulthessforum.ch/ipundai/" target="_blank">Schulthess Forum</a> with legal experts from Swiss law firms and the <a href="https://www.ige.ch/en/about-us" target="_blank">Swiss Federal Institute of Intellectual Property (IPI)</a> on intellectual property and copyright</p>
      <p><span class="news-date">Nov 2025</span> &mdash; Invited talk on the Swiss AI Initiative and Apertus at the <a href="https://lamarr-institute.org/news/workshop-foundation-model/" target="_blank">International Workshop on Pretraining and Posttraining of Sovereign Foundation Models</a> in Berlin 🇩🇪</p>
      <p><span class="news-date">Nov 2025</span> &mdash; <a href="https://ai.ethz.ch/research/events/academic-talks/details.working-on-frontier-ai-research-insights-from-anthropic-eth-ai-center.75873.html" target="_blank">Panel discussion with members of the Anthropic team</a> located in Zürich at the ETH AI Center</p>
      <p><span class="news-date">Nov 2025</span> &mdash; Keynote at the <a href="https://142790344.hs-sites-eu1.com/exclusive-ai-breakfast-agents-and-ai-that-actually-work" target="_blank">AI Breakfast Vontobel</a></p>
      <p><span class="news-date">Nov 2025</span> &mdash; Keynote and hackathon jury during the Innovation Day at <a href="https://www.swissquote.ch/" target="_blank">Swissquote</a> in Gland</p>
      <p><span class="news-date">Nov 2025</span> &mdash; Guest lecture in the course "Ethics of Digital Transformation and AI" by Prof. Dr. theol. lic. phil. Peter G. Kirchschläger at the <a href="https://www.unilu.ch/" target="_blank">University of Lucerne</a></p>
      <p><span class="news-date">Oct 2025</span> &mdash; Apertus featured in <a href="https://www.3sat.de/wissen/nano/251014-sendung-offenes-ki-sprachmodell-chatgpt-deepseek-apertus-schweizer-ki-fuer-europas-unabhaengigkeit-und-antwort-auf-tech-giganten-nano-100.html" target="_blank">3sat and SRF nano</a> TV report on open AI models for European independence</p>
      <p><span class="news-date">Oct 2025</span> &mdash; Hosted the Apertus workshop and Swiss AI SME workshop at the <a href="https://www.plusx.ai/" target="_blank">AI+X Summit</a>, and presented to the general public on why Switzerland is building its own language models at the <a href="https://www.plusx.ai/public-night" target="_blank">Public Night</a></p>
      <p><span class="news-date">Oct 2025</span> &mdash; Invited talk at the Language Technologies Lab of the Barcelona Supercomputing Center (BSC) 🇪🇸, the team behind the <a href="https://projecteaina.cat/tech/en/introducing-the-salamandra-family-of-models/" target="_blank">Salamandra models</a></p>
      <p><span class="news-date">Oct 2025</span> &mdash; Guest lecture for CS-461 at EPFL on LLM development and Apertus</p>
      <p><span class="news-date">Oct 2025</span> &mdash; Invited talk at <a href="https://www.hslu.ch/de-ch/" target="_blank">HSLU</a> on the Swiss AI Initiative and Apertus</p>
      <p><span class="news-date">Sep 2025</span> &mdash; Received an award for our work on Apertus at the <a href="https://luma.com/091dxtgb" target="_blank">Culture &amp; Society AI Awards Night</a></p>
      <p><span class="news-date">Sep 2025</span> &mdash; Gave a keynote at the <a href="https://zurichaisafety.day/" target="_blank">Zürich AI Safety Day</a></p>
      <p><span class="news-date">Sep 2025</span> &mdash; 2 papers accepted at NeurIPS 2025 (<a href="https://arxiv.org/abs/2505.20524" target="_blank">1</a>, <a href="https://arxiv.org/abs/2505.13171" target="_blank">2</a>) and 1 oral paper accepted at COLM 2025 (<a href="https://arxiv.org/abs/2504.06219" target="_blank">link</a>)</p>
      <p><span class="news-date">Sep 2025</span> &mdash; <a href="https://www.linkedin.com/posts/chrisbeyeler_manchmal-braucht-es-mut-zeit-zu-investieren-activity-7373948854649389056-8rIK" target="_blank">Met with National Council members</a> Gerhard Andrey and Benoit Gaillard (with <a href="https://www.beyonder.ch/team/chris-beyeler" target="_blank">Chris Beyeler</a>, <a href="https://www.lakritza.ch/" target="_blank">Judith Niederberger</a>, and <a href="https://albertoferrara.ch/" target="_blank">Alberto Pasquale Ferrara</a> from KImpact) on AI legislation</p>
      <p><span class="news-date">Sep 2025</span> &mdash; Follow-up interview with <a href="https://www.srf.ch/news/wirtschaft/schweizer-ki-sprachmodell-apertus-mitentwickler-fehler-zu-finden-ist-nicht-schwer" target="_blank">10vor10</a> on national TV</p>
      <p><span class="news-date">Sep 2025</span> &mdash; <a href="https://open.spotify.com/episode/5qDXRWQwUU3ytPkVWsJIax" target="_blank">Inside AI Podcast</a> appearance hosted by Marcel Salathé (EPFL AI Center)</p>
      <p><span class="news-date">Sep 2025</span> &mdash; Presented the Swiss AI Initiative and Apertus to the SRG SSR AI &amp; Data Guild</p>
      <p><span class="news-date">Sep 2025</span> &mdash; Keynote at the <a href="https://ehealthsummit.ch/" target="_blank">eHealth Summit</a> presenting Apertus and generative AI use cases in health</p>
      <p><span class="news-date">Sep 2025</span> &mdash; Keynote on Apertus at the <a href="https://latticeflow.ai/lp/trustworthy-ai-in-practice" target="_blank">Trustworthy AI in Practice</a> event by LatticeFlow</p>
      <p><span class="news-date">Sep 2025</span> &mdash; The newly released <a href="https://qwen.ai/blog?id=4074cca80393150c248e508aa62983f9cb7d27cd&from=research.latest-advancements-list" target="_blank">Qwen3-Next</a> model uses <a href="https://proceedings.mlr.press/v139/schlag21a" target="_blank">DeltaNet</a>, which I developed with Kazuki Irie, to improve LLM efficiency at scale!</p>
      <p><span class="news-date">Sep 2025</span> &mdash; Presentation on Apertus to <a href="https://swissai.ch/" target="_blank">KImpact - Verband für künstliche Intelligenz</a> (now the Swiss AI Association)</p>
      <p><span class="news-date">Sep 2025</span> &mdash; Keynote on the Swiss AI Initiative and Apertus at the <a href="https://symposium.enhancer.ch/" target="_blank">EnhanceR Symposium</a></p>
      <p><span class="news-date">Sep 2025</span> &mdash; Interview on Apertus with <a href="https://www.srf.ch/play/tv/10-vor-10/video/apertus-schweizer-ki-sprachmodell-lanciert?urn=urn:srf:video:f65cd0f7-e918-4f4e-bee1-0884bfb9a794" target="_blank">10vor10</a> on national TV</p>
      <p><span class="news-date">Sep 2025</span> &mdash; 🎉 Released <a href="https://arxiv.org/abs/2509.14233" target="_blank">Apertus</a> 8B and 70B LLMs trained on 15T tokens: fully open, transparent, and trustworthy</p>
      <p><span class="news-date">Aug 2025</span> &mdash; Presentation on the Swiss AI Initiative and our LLM effort at the <a href="https://www.aimeetup.ch" target="_blank">AI Meetup for Business Leaders</a></p>
      <p><span class="news-date">Jul 2025</span> &mdash; <a href="https://www.youtube.com/watch?v=o6fF8w91emU" target="_blank">Prompt Zero Podcast</a> appearance by Blick (in Swiss German)</p>
      <p><span class="news-date">Jul 2025</span> &mdash; Keynote at the first <a href="https://lu.ma/pfjxc8v9" target="_blank">International Open-Source Model Builder Summit</a> before the AI for Good Summit in Geneva</p>
      <p><span class="news-date">Jun 2025</span> &mdash; <a href="https://www.startupticker.ch/en/events/pan-talk-swiss-ai-initiative-der-weg-zur-ki-souveraenitaet" target="_blank">pan.talk keynote</a> on Swiss AI Initiative: The Path to AI Sovereignty</p>
      <p><span class="news-date">Jun 2025</span> &mdash; Grant accepted "A Swiss-Centric Foundation Model for Switzerland's Sovereign AI Future"</p>
      <p><span class="news-date">Jun 2025</span> &mdash; Grant accepted "Democratizing LLMs for Global Languages with Mixtures of Multilingual Experts"</p>
      <p><span class="news-date">Jun 2025</span> &mdash; Successfully taught the first iteration of our MSc course at ETHZ: Large-Scale AI Engineering</p>
      <p><span class="news-date">May 2025</span> &mdash; Presentation of the Swiss AI Initiative to European Commission with EU delegation from each member state</p>
      <p><span class="news-date">May 2025</span> &mdash; Invited talk at <a href="https://blog.fhgr.ch/ai/ki-an-der-fh-graubuenden/" target="_blank">FH Graubünden AI event</a> presenting the Swiss AI Initiative and our LLM effort</p>
      <p><span class="news-date">Mar 2025</span> &mdash; <a href="https://www.linkedin.com/posts/schulthess-juristische-medien-ag_die-swiss-legal-tech-conference-versammelte-activity-7308510132907208705-cHxI" target="_blank">Keynote at Swiss Legal Tech Conference</a></p>
      <p><span class="news-date">Mar 2025</span> &mdash; <a href="https://www.ai-in-marketing.ch/" target="_blank">Keynote at the AI in Marketing conference</a> (400+ people)</p>
      <p><span class="news-date">Mar 2025</span> &mdash; Invited talk at <a href="https://www.hpcadvisorycouncil.com/events/2025/swiss-conference/" target="_blank">HPC-AI Conference</a> on the Swiss AI Initiative and our LLM Effort</p>
      <p><span class="news-date">Mar 2025</span> &mdash; Invited talk at <a href="https://www.linkedin.com/posts/gen-ai-360_its-coming-the-next-genai-360-will-be-activity-7301179082560405505-u4Tq" target="_blank">GenAI 360</a></p>
      <p><span class="news-date">Mar 2025</span> &mdash; <a href="https://squirro.com/squirro-podcast/dr-imanol-schlag-pioneering-the-future-of-ai" target="_blank">Redefining AI Podcast</a> appearance (Season 3, Ep. 17)</p>
      <p><span class="news-date">Mar 2025</span> &mdash; Expert input to <a href="https://www.srf.ch/wissen/kuenstliche-intelligenz/denken-auf-knopfdruck-warum-chatgpt-jetzt-selbstgespraeche-fuehrt" target="_blank">SRF Echo der Zeit</a> episode</p>
      <p><span class="news-date">Dec 2024</span> &mdash; <a href="https://www.zurichai.ch/events/zurichnlp-14" target="_blank">Zürich NLP Meetup</a> talk on "The Swiss AI LLM Effort: Building Transparent and Responsible AI for Switzerland and Beyond"</p>
      <p><span class="news-date">Dec 2024</span> &mdash; Contributed talk at <a href="https://swissdatacommunity.ch/alle-events/swisscommunity-day-on-data-2024/" target="_blank">Swiss Community Day on Data</a></p>
      <p><span class="news-date">Dec 2024</span> &mdash; Keynote and panel at EY National Trusted AI Conference with <a href="https://www.linkedin.com/in/marcstampfli/" target="_blank">Marc Stampfli</a> and <a href="https://www.linkedin.com/in/anne-scherer/" target="_blank">Anne Scherer</a></p>
      <p><span class="news-date">Nov 2024</span> &mdash; Invited talk at DeepMind, London 🇬🇧 on Linear Transformers and DeltaNet</p>
      <p><span class="news-date">Nov 2024</span> &mdash; <a href="https://www.srf.ch/wissen/wissens-chats/chat-kuenstliche-intelligenz-die-fachrunde-von-a-bis-z" target="_blank">SRF KI Fachrunde</a> appearance</p>
      <p><span class="news-date">Oct 2024</span> &mdash; Invited talk at AI+X conference at the Swiss AI Initiative workshop</p>
      <p><span class="news-date">Sep 2024</span> &mdash; Invited talk at <a href="https://ethz.ch/staffnet/de/news-und-veranstaltungen/intern-aktuell/archiv/2024/09/kompetenter-umgang-mit-ki.html" target="_blank">ETH-wide AI Upskilling</a> «Die Magie der KI entschlüsseln»</p>
      <p><span class="news-date">May 2024</span> &mdash; Invited talk at <a href="https://ieee.ch/2024/07/08/2024-general-assembly/" target="_blank">2024 IEEE Switzerland Section General Assembly</a></p>
      <p><span class="news-date">May 2024</span> &mdash; Invited talk at the Swiss publisher association (Verlegerverband) on Large Language Models and the Swiss AI Initiative</p>
      <p><span class="news-date">May 2024</span> &mdash; <a href="https://www.beyonder.ch/blog/ki-schwachstellen-entschlusselt-einblick-in-verborgene-risiken-und-manipulationen" target="_blank">Marketing Booster Podcast</a> appearance</p>
      <p><span class="news-date">Feb 2024</span> &mdash; Started a position as research scientist at the ETH AI Center</p>
      <p><span class="news-date">Aug 2023</span> &mdash; Started a postdoctoral position at ETHZ with Prof. Thomas Hofmann</p>
      <p><span class="news-date">Aug 2023</span> &mdash; Invited talk at IBM on Linear Transformers and DeltaNet</p>
      <p><span class="news-date">May 2023</span> &mdash; Defended my PhD on Fast Weight Programmers for Greater Systematic Generalisation in Language with distinction.</p>
    </div>
  </details>
</section>

<section class="about-section">
  <h2>Bio</h2>
  <p>I began my career with an apprenticeship in informatics at a Swiss bank followed by my military service. I then earned my BSc in Computer Science from FHNW and MSc in Artificial Intelligence with distinction from the University of St Andrews, Scotland. I completed my PhD with distinction at USI/IDSIA under <a href="https://people.idsia.ch/~juergen/" target="_blank">Prof. Jürgen Schmidhuber</a> in 2023, focusing on systematic generalisation of neural networks and fast weight programmers, scalable self-modifying neural architectures <a href="https://susi.usi.ch/usi/documents/326257" target="_blank">(thesis)</a>. During my PhD I was invited to join Meta FAIR, Google Research, and Microsoft Research for research internships, where I investigated foundational questions in neural computation, scalable neural network architectures, and LLMs. After my defence I worked with <a href="https://da.inf.ethz.ch/people/ThomasHofmann/" target="_blank">Prof. Thomas Hofmann</a> as a postdoc before joining the ETH AI Center staff. Since then, I have been a lecturer at ETH Zurich and serve as the Apertus Lead at ETH Zurich.</p>
</section>

<section class="opportunities-section" id="opportunities">
  <h2>Opportunities</h2>

  <p><strong>Students.</strong> We welcome motivated MSc students from ETH Zurich, EPFL, and other universities to join our research efforts through a semester project, MSc thesis, or a student assistant position. We offer research and engineering opportunities across various topics like LLM development, high-performance infrastructure, and trustworthy AI. Students can apply through our <a href="https://forms.gle/Hm7RSzrECMUiTRyT7" target="_blank">application form</a>.</p>

  <p><strong>Engineers.</strong> We have an engineering team developing cutting-edge foundation models in collaboration with researchers through the Swiss AI Initiative. We are always interested in connecting with motivated and talented individuals across all areas of LLM development, so feel free to reach out if you're interested in future opportunities.</p>
</section>
