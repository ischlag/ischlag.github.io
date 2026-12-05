---
title: "Apertus 2 Flash: Quantisation-Aware Distillation"
type: MSc Thesis
project: Apertus 2 Flash
order: 3
status: Taken
---

The objective of Apertus 2 Flash is to distil Apertus 2, a 600B parameter model, into a model that fits on a single H100 GPU during inference. We aim to maximise throughput in tokens per second and, under this constraint, to transfer as much of the capability of the large model as possible. The distillation pipeline itself is already in place: the small model (the student model) is trained on the logits of the large model.

The open question concerns quantisation. To make full use of the 80 GB available at inference, the student model will be served with low-precision weights. Instead of quantising the model after training, we train it in a quantisation-aware manner, such that it learns under the precision at which it is later deployed. This thesis investigates which precisions and quantisation schemes are suitable, and quantifies their effect on model quality, memory footprint, and decoding speed. The most effective variant will become part of the training recipe of Apertus 2 Flash.

**Who we are looking for.** A student with a solid background in deep learning, strong PyTorch skills, and experience in training language models. Experience with quantisation or low-level numerics is an advantage.
