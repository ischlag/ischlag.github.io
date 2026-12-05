---
title: "Apertus 2 Flash: Parallel and Multi-Token Prediction"
type: Semester Project
project: Apertus 2 Flash
order: 5
status: Open
form: https://docs.google.com/forms/d/e/1FAIpQLSfFL0sE1LkTkdGaU6pnQK7bRT2kOD66Mngcoo3rkbCDY98RVw/viewform
---

A language model conventionally produces a single token per forward pass. Decoding is therefore memory bound: for every generated token, the weights of the model have to be read from memory once, and the arithmetic capacity of the GPU remains largely unused. If the model produces several tokens per forward pass, the same read of the weights yields several tokens, and decoding makes better use of the available compute. The objective of this project is to move the decoding of Apertus 2 Flash in this direction.

We consider two approaches. **Parallel token prediction** (Draxler et al., [arXiv:2512.21323](https://arxiv.org/abs/2512.21323), ICLR 2026) converts an autoregressive model into one which predicts several dependent tokens in a single forward pass. It moves the randomness of sampling into auxiliary inputs of the model, such that the subsequent tokens become deterministic functions of these inputs, and it can be trained by distillation from an autoregressive teacher. This makes it a natural fit for Apertus 2 Flash, which is obtained by distillation in any case. The project connects to follow-up work on parallel token prediction at a larger scale, which was carried out on the Alps supercomputer with a compute grant of the Swiss AI Initiative. **Multi-token prediction** is the simpler alternative, in which additional output heads predict the tokens following the next one.

Within a semester project, we expect the following steps:

- Apply parallel token prediction to a small distilled model with the architecture of Apertus 2 Flash, and establish whether the conversion carries over to a hybrid architecture with recurrent layers.
- Implement multi-token prediction on the same model as a point of comparison.
- Measure, for both approaches, the number of tokens produced per forward pass, the effect on quality, and the resulting throughput as a function of the number of concurrent requests, i.e. up to which load decoding remains memory bound and the approach pays off.
- Evaluate the combination with speculative decoding, in which the predicted tokens are verified by the model such that the output distribution is preserved.

**Who we are looking for.** A student with a solid background in deep learning and probabilistic modelling, strong PyTorch skills, and experience in training language models.
