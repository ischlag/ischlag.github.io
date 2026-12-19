---
title: "Apertus 2 Flash: Towards Verifiable LLM Training"
type: Semester Project or MSc Thesis
project: Apertus 2 Flash
order: 6
status: Taken
supervision: "Supervised by James Chiang (Systems Security Group, ETH Zurich) and Imanol Schlag"
form: https://docs.google.com/forms/d/e/1FAIpQLSdSTBmgZywL4pWajNtSIa20tnOctZ7MI9pA2HVRxqr_XeMSPQ/viewform
---

At present, a third party cannot verify that the weights of a model are the result of the training data and the training pipeline its developers describe. Verifiable training addresses this. If the training data can be reproduced and the training pipeline is available, the trainer can commit to a record of the training run, and independent verifiers can re-execute parts of it on their own hardware to confirm that they arrive at the same result. This increases trust in the model, as anyone with sufficient resources can check its provenance independently of its developers.

The central difficulty is numerical. The same training step executed on a different machine generally yields slightly different results, as floating-point summation depends on the order of its operands, whereas hashes can only be compared for equality. We have achieved bit-exact reproduction of our mixture-of-experts training across runs and across several parallelism layouts at a small cost in throughput. Ongoing work by James Chiang extends this to verifiers with fewer GPUs than the trainer, beginning with a different number of model replicas.

This project builds on that work. Its objective is to make verification feasible across different setups, i.e. fewer nodes, different parallelism layouts, different hardware generations, and different vendors. Further steps concern the verification protocol itself: what the trainer has to commit to and store, which steps a verifier re-executes, and the cost this incurs on both sides. This is research and development at this stage. Our hope is that it can eventually be used in the training of Apertus 2 Flash.

**Related work**

- Donaghy et al., [OPEN-1B: A Fully Auditable Training Run](https://arxiv.org/abs/2609.17380), 2026
- Rhyner et al., [CertiSum: Bitwise-Identical MXFP4 Training Across Platforms and Parallelism Layouts](https://arxiv.org/abs/2611.21584), 2026
- Srivastava, Arora and Boneh, [Optimistic Verifiable Training by Controlling Hardware Nondeterminism](https://arxiv.org/abs/2403.09603), 2024
- Jia et al., [Proof-of-Learning: Definitions and Practice](https://arxiv.org/abs/2103.05633), 2021

**Who we are looking for.** A student with strong systems and PyTorch skills, a careful experimental approach, and an interest in large-scale training. Experience with distributed training or GPU programming, or an interest in cryptography, is an advantage.
