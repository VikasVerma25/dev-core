# MongoDB — Module Plan

Status: outline (not researched) · Track: Data · Depends on: none
Rules: [`../app-design.md`](../app-design.md)

## Goal
Model data for access patterns, read `explain()` output fluently, design indexes, and reason
about consistency, replication and sharding failures.

## Orientation unit (newcomer entry)
Job: store and query JSON-like documents with flexible schemas, scaling out via replication and sharding.
Vocabulary: document, BSON, collection, database, `_id`, index, query/aggregation pipeline, replica set, primary/secondary, shard, shard key, write/read concern.
Landscape: relational DBs (PostgreSQL/MySQL incl. JSONB), other NoSQL (key-value: Redis/DynamoDB; wide-column: Cassandra), search engines (→ Elasticsearch) — when a relational DB is the better default.

## Candidate units
| Unit | Situation | Mechanism |
|---|---|---|
| `why-documents` | Relational schema needs 7 joins per page view | Document model, access-pattern-driven design, trade-offs vs SQL |
| `embed-vs-reference` | Document hits 16 MB / unbounded array slows writes | Embedding, referencing, bucket/subset patterns, document limits |
| `index-internals` | Query slow despite "having an index" | B-tree indexes, `explain()` (COLLSCAN/IXSCAN, keys vs docs examined), ESR guideline ⚠ |
| `compound-covered` | Sort runs in memory and fails | Index order, prefix rule, sort with index, covered queries |
| `storage-engine` | Write latency spikes | WiredTiger cache, checkpoints, journal, compression |
| `concurrency` | Two updates to one document — who wins? | Document-level atomicity, update operators, transactions |
| `replication` | Read your own write fails | Replica sets, elections, oplog, read/write concerns, read preference |
| `sharding` | One shard at 100% CPU | Shard keys, hot spots, chunk balancing, targeted vs scatter-gather |
| `aggregation` | Pipeline runs out of memory | Stage order, `$match`/`$project` early, spilling to disk |

## Sims
B-tree lookup and range scan · `explain()` visualizer from Recorded output · shard key distribution · replica election timeline.

## Sources
mongodb.com/docs (manual, data modeling, indexes, replication, sharding), MongoDB source/JIRA for behaviour notes, *MongoDB: The Definitive Guide*.
