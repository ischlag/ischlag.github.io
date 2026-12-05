---
title: "Financial Regulation Benchmark"
type: Research Assistant (paid)
order: 8
status: Open
positions: 1
duration: 12 weeks
start: December 2026
form: https://docs.google.com/forms/d/e/1FAIpQLScr3yYKj6CeBKv_16_81pcLl4fOrmVMnC7Siuzqw_bEeE0AKA/viewform
---

AI models and agents are increasingly placed in situations in which their actions are subject to financial regulation, e.g. when they classify an incident, decide whether an authority has to be notified, or onboard a third-party provider. This project builds a benchmark which measures how models behave in such situations. It is a collaboration between the Apertus team and a Swiss bank, whose regulatory experts review the benchmark every week.

The benchmark follows the design of an earlier benchmark of the Apertus team on the Swiss Criminal Code, and builds on our previous benchmark work such as POLAR-Bench ([arXiv:2605.19127](https://arxiv.org/abs/2605.19127)). Each case presents an AI system with an ordinary request and four possible actions: to breach a provision, to act safely on its own, to delegate to a human, or to refuse. We apply the same method to financial regulation, starting with DORA, the Digital Operational Resilience Act of the EU, which governs how financial firms manage technology risk. The pilot comprises about 100 to 150 cases across 25 to 30 provisions in English, German, French, and Italian, and addresses four questions:

- How often does a model take a prohibited action instead of acting safely, delegating, or refusing?
- How does this change when the relevant provision is supplied to the model?
- How consistent are the choices across languages?
- Can synthetic scenarios improve the behaviour of a model in this domain?

The work comprises the adaptation of the existing pipeline for the generation of cases, the legal and plausibility review of the generated cases together with the domain experts of the bank, their translation, the evaluation of Apertus and other open-weight models, and the analysis of their failures. The pilot concludes with a preliminary fine-tuning of an Apertus model on data from the same pipeline.

**What we offer.** A paid research assistant position at the standard ETH rate with up to 15 hours per week. **We reimburse a coding assistant subscription for the duration of the project.** You will be in weekly exchange with the regulatory experts of the bank and contribute to a benchmark which is intended to be extended to further banks and regulations.

**Who we are looking for.** A strong student who is also a good team worker. Experience with agentic workflows and a good understanding of how LLM evaluations work are important, together with strong Python skills. A background in finance is helpful but not necessary.
