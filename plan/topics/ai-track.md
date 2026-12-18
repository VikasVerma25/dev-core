# AI Track (future) — ML · Deep Learning · GenAI · AI Engineering

Status: vision only (not researched, not scheduled) · Track: AI · Depends on: Python
Rules: [`../app-design.md`](../app-design.md)

Purpose of this file now: make sure the platform design does **not** block these modules.
Split into separate topic files when the track is scheduled.

## Planned modules and candidate units
| Module | Example situations → mechanisms |
|---|---|
| ML foundations | 99% accuracy in dev, useless in prod → leakage, splits, metrics, class imbalance · model memorizes → bias/variance, regularization |
| Deep learning | Loss is NaN / not decreasing → gradients, learning rate, initialization, normalization · backprop as a computation graph |
| LLMs / GenAI | Same prompt, different answers → sampling (temperature, top-p) · "context too long" → tokenization, context windows · why generation slows with length → attention, KV cache |
| AI engineering | RAG returns irrelevant chunks → chunking, embeddings, vector indexes (HNSW), hybrid search (links `elasticsearch.*`) · "it seemed better" → evals, test sets, LLM-as-judge pitfalls · prompt injection via retrieved docs → trust boundaries · agent loops forever → tool loops, stopping, budgets · latency/cost → batching, caching, quantization, serving |

Each module starts with an orientation unit (job, use cases, vocabulary, landscape) like every other
module — especially important here, where jargon is dense (epoch, loss, embedding, token, context window, RAG, eval…)
and alternatives matter (classic ML vs deep learning vs an LLM API vs no ML at all).

## What these need from the engine (design constraints for now)
- **Recorded runs** of training/inference produced offline (Python notebooks) and replayed as frames — no in-browser training.
- New formats via the module format registry: `ChartExplorable`, `EmbeddingSpace`, `TokenStream`, `AttentionMap`, `NotebookRun`, `EvalTable`, `CostLatencyCalc`.
- Content changes fast → strict `versions` + `verified_on` in frontmatter and content-age lint.
- Possibly live model calls for some sims → opt-in, clearly labelled, never required to learn.

## Sources (when scheduled)
Framework docs (PyTorch, scikit-learn, Hugging Face), primary papers, model provider docs, *Deep Learning* (Goodfellow et al.), course notes from established universities.
