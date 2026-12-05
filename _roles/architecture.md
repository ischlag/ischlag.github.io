---
title: "Apertus 2 Flash: Architectural Innovations to Improve Throughput"
type: Semester Project or MSc Thesis
project: Apertus 2 Flash
order: 2
status: Open
supervision: "Supervised by Konrad Szewczyk"
form: https://docs.google.com/forms/d/e/1FAIpQLSdid1hnbuF4zhohKsLbHqr3574BQja_GsazPqFgxLh2_5GlXw/viewform
---

The architecture of Apertus 2 Flash has to satisfy the constraint that, during inference, the entire model fits into the 80 GB of a single H100 GPU. The constraint does not apply to training. It should further support a context window of up to one million tokens and a decoding speed of 30 tokens per second per request. As the memory holds both the weights and the state of every concurrent request, there is a trade-off between the size of the model and the number of requests that can be served in parallel. The objective is to maximise throughput, i.e. tokens per second per GPU, with a model that is as large as possible.

This project explores architectural innovations from published work which improve throughput over the baseline. The baseline is a mixture-of-experts architecture which roughly follows Apertus 2, and all candidates are studied in combination with it. Candidates include:

- **Layer skipping and early exit.** Tokens which are easy to predict leave the network after a subset of the layers.
- **Recurrent depth (looping).** The same block of layers is applied several times, which reduces the memory required for the weights and leaves more of it for concurrent requests.
- **Hybrid and recurrent layers.** Attention layers are replaced by recurrent layers whose state per request does not grow with the context.
- **Shared state or KV cache.** Several layers reuse the same recurrent state or the same cached keys and values, which reduces the memory per request at long context.

Each candidate is implemented, distilled at a small scale, and compared with the baseline with respect to quality, memory, and throughput. The outcome is a recommendation for the architecture of the full-size model. The integration of the selected architecture into serving and local inference frameworks is carried out together with the research assistant for deployment.

**Who we are looking for.** A student with strong PyTorch skills who is familiar with associative RNNs such as the DeltaNet and with the recent literature in this direction.
