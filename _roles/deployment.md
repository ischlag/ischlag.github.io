---
title: "Apertus 2 Flash: Deployment and Framework Integration"
type: Research Assistant (paid)
project: Apertus 2 Flash
order: 7
status: Open
form: https://docs.google.com/forms/d/e/1FAIpQLSfuVvf3htdvPoWt_YtE9dkNsnUgXtiMxX7dPrNLkfEPNy4lMw/viewform
---

A model is only adopted if it runs correctly and efficiently in the software people already use. Apertus 2 Flash departs from the standard Transformer, as it is a quantised mixture-of-experts model with hybrid layers, and it is intended both for inference providers and for local use. This role is responsible for making it available across the common inference projects and for verifying that each of them runs the model correctly.

This is engineering work. It comprises the following:

- **Integration.** Support Apertus 2 Flash in a variety of projects: transformers, vLLM, and SGLang for serving, and llama.cpp, MLX, and the tools built on them for local inference. This includes the chat template, tool calling, and the quantised weights in the formats these projects require.
- **Correctness checks.** Verify that every integration reproduces the reference implementation: identical tokenisation and chat template, matching outputs for the quantised weights, stable behaviour at long context, and the same results whether a request is processed alone or in a batch. These checks run automatically for each release of the model and of the libraries.
- **Upstream contributions.** Turn the integrations into pull requests which the maintainers of these projects accept, such that the model runs with a regular installation.
- **Kernel optimisation.** Optimise the GPU kernels of the operations which dominate decoding time. We do this with an agentic loop, in which coding agents propose kernel variants, verify their correctness, and benchmark them automatically.
- **Evaluation and performance per runtime.** Run the existing evaluation suite of the Apertus team against every integration to confirm that the scores match those of the reference implementation, and measure decoding speed per request and throughput per GPU for each runtime and hardware with our existing load-testing tools.

**What we offer.** A paid research assistant position at the standard ETH rate, embedded in the Apertus team. **We reimburse a coding assistant subscription for the duration of the project.** Your contributions become part of widely used open-source projects under your own name.

**Who we are looking for.** A student with strong software engineering skills and a record of open-source contributions, ideally pull requests which were merged into a larger project. You are comfortable reading large codebases in Python and C++, and you communicate well with maintainers and reviewers. Experience with at least one LLM inference framework and an understanding of how inference works internally, e.g. caching, batching, and sampling, are expected. Please include a link to your GitHub profile and to contributions you are proud of in your application.
