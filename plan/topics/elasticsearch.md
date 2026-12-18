# Elasticsearch — Module Plan

Status: outline (not researched) · Track: Data · Depends on: none (links MongoDB index units)
Rules: [`../app-design.md`](../app-design.md)

## Goal
Understand search as **analysis + inverted index + scoring on Lucene segments distributed over shards**,
and debug relevance, latency and cluster-health problems.

## Orientation unit (newcomer entry)
Job: full-text search, relevance ranking and fast aggregations over large volumes of text/log data.
Vocabulary: index, document, mapping, field types (text/keyword), analyzer, token, inverted index, shard, replica, node, cluster, query DSL, relevance score.
Landscape: database full-text (PostgreSQL FTS), OpenSearch (fork, licence history ⚠), Solr, lighter engines (Meilisearch, Typesense), vector databases for semantic search (→ AI track) — and when not to use it as a primary datastore.

## Candidate units
| Unit | Situation | Mechanism |
|---|---|---|
| `why-search-engine` | `LIKE '%term%'` is slow and ranks badly | Full-text needs, inverted index vs B-tree |
| `analysis` | Search for "Running" doesn't find "run" | Analyzers: tokenizer, filters, stemming; index vs search analyzer |
| `mappings` | Exact filter on a `text` field fails; cluster slows with 10k fields | text vs keyword, dynamic mapping, mapping explosion |
| `segments-refresh` | Document indexed but not searchable yet | Segments, refresh interval (near real-time), merges, translog |
| `shards-replicas` | Cluster yellow/red; over-sharding | Primary/replica allocation, routing, shard sizing |
| `scoring` | Wrong results rank first | BM25, query vs filter context, boosting |
| `query-latency` | Slow query despite indexes | Wildcards/regex, deep pagination (`from+size` vs `search_after`), aggregations, profile API |
| `memory` | Node OOM / circuit breaker trips | Heap, fielddata vs doc values, OS page cache |

## Sims
Analyzer pipeline (type text → tokens) · inverted index build & query walk · segment/refresh timeline ·
shard allocation board (kill a node, watch replicas promote) · BM25 term contributions.

## Sources
elastic.co reference docs (pin version ⚠), Lucene docs, *Elasticsearch: The Definitive Guide* (older — version caveats).
