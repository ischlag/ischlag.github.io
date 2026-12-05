---
title: "Open Book Apertus: Towards Auditable AI Model Development"
type: Research Assistant (paid)
order: 1
status: Open
positions: 2
duration: 6 months
start: December 2026 or January 2027
level: MSc students
form: https://docs.google.com/forms/d/e/1FAIpQLSfbVi_vPLeCG8JbFCP6kyUVp8Z-vhy6kRThZw4ZrMPBIcaPVQ/viewform
---

This project is a collaboration between the Apertus team at ETH Zurich and the group of Prof. Michiel Bakker at MIT, coordinated by Dr Joshua Yang. We are looking for two students.

Apertus is developed in the open, yet its development has so far been documented primarily through technical reports written after each release. The underlying records, i.e. discussions in the team chat, GitHub issues, internal documentation, meeting transcripts, Weights & Biases logs, and the job logs of the cluster, are distributed across many tools, and each team maintains them according to its own practices. As a consequence, the information for a release has to be gathered manually, and it is difficult to trace a reported result back to the runs, checkpoints, and decisions that produced it. This project investigates what needs to be recorded, and how, such that the development of a large language model becomes auditable by humans and by AI agents. Since Apertus is fully open, we can study this question on the records of an actual model development effort.

The project consists of two workstreams, and we expect both students to contribute to both.

**Documentation.** We develop a shared standard for logging runs, checkpoints, evaluations, and decisions, together with the supporting tooling, such as a searchable internal knowledge base. As most of our engineering is carried out with coding agents, a central element is the environment in which these agents operate: the instruction files and conventions that lead to well-documented work as a by-product of an engineer's regular workflow. This may further include a meeting bot which records meetings and assists Apertus engineers and contributors in documenting their results and decisions.

**Auditing.** We develop an AI agent with read-only access to these records which audits specific claims about a model release, e.g. whether the runs described in the technical report match those that were logged. The agent is first evaluated on synthetic records with planted errors and subsequently on real ones. The same records also serve as the basis for an automatically generated draft of the technical report, which is updated on a weekly basis to reflect the work carried out so far.

**What we offer.** Paid research assistant positions through the ETH AI Center at the standard ETH rate. The students are supervised by Dr Joshua C. Yang (postdoc at MIT, previously at ETH Zurich) and Prof. Michiel A. Bakker (MIT) and are embedded in the Apertus team. **We reimburse a coding assistant subscription for the duration of the project.** We aim for joint research output, with co-authorship based on substantive contributions.

**Time.** Close to full-time between semesters (30 to 41 hours per week) and up to 15 hours per week during the semester.

**Who we are looking for.** Students with strong experience in working with AI agents and in building agentic workflows, strong software engineering skills, and a basic understanding of LLM development. **Good teamwork and communication skills are essential**, as the work requires close interaction with engineers from all Apertus teams.
