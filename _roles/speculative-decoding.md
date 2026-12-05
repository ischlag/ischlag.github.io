---
title: "Apertus 2 Flash: Speculative Decoding for Hybrid Models"
type: MSc Thesis, Semester Project or Research Assistant (paid)
project: Apertus 2 Flash
order: 4
status: Open
supervision: "Supervised by Yu Zhu"
form: https://docs.google.com/forms/d/e/1FAIpQLScUEuORYIecUwHzV85DzerWSorrNatp94dI57n2Ndn6IWChng/viewform
---

In speculative decoding, an inexpensive drafter proposes several tokens ahead, which the full model then verifies in a single forward pass. Over the past months, we have trained drafters for the Apertus 1.5 models and for the first Apertus 2 model, using DSpark and EAGLE, integrated them into vLLM, and measured them extensively, both for serving and for the collection of rollouts in agentic reinforcement learning. This project builds on that work, including its code and benchmarks, and extends it to Apertus 2 Flash.

Three findings from this work define the project:

- **The benefit depends on the load.** Speculative decoding accelerates a single request several-fold, but the gain decreases as more requests share the GPU, and long drafts become a loss at high load because a growing share of the computation is spent on tokens which are rejected. The draft length therefore has to follow the load. More elaborate schedulers and per-request draft lengths did not improve on this.
- **Acceptance follows the alignment of the drafter.** How many drafted tokens are accepted on a given workload or language is explained by how closely the drafter matches the target model on it, and much less by how predictable the text is.
- **Recurrent layers make the speculative state expensive.** Hybrid models replace most attention layers with recurrent layers which maintain a fixed-size state. To verify a draft and to roll back rejected tokens, the current implementation stores a copy of this state for every drafted token. This memory grows with the draft length and with the number of concurrent requests, and limits how many requests can be served.

For Apertus 2 Flash, each request should decode at 30 tokens per second whilst a single GPU serves as many requests as possible within 80 GB. This leads to the following questions:

- **Speculative state.** How can drafts be verified and rolled back in a hybrid model without a full copy of the recurrent state per drafted token, and without substantial recomputation or latency? First experiments in which the state is recomputed instead of stored are promising.
- **Operating point.** At which loads does speculative decoding increase the throughput per GPU, and can it allow a larger model to be served whilst each request still reaches 30 tokens per second?
- **Drafter.** As acceptance depends on the alignment with the target model, how should the drafter be trained for a model which is itself obtained by distillation, and how much of the 80 GB may it occupy?

**Who we are looking for.** A student with experience in LLM inference frameworks such as vLLM, solid PyTorch skills, and a careful approach to performance measurement.
