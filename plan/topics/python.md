# Python — Module Plan

Status: outline (not researched) · Track: Languages · Depends on: none · Feeds: Flask/FastAPI, AI track
Rules: [`../app-design.md`](../app-design.md) · Benchmark reference: [`docker.md`](docker.md)

## Goal
Understand the CPython runtime well enough to predict performance and concurrency behaviour,
debug memory/latency problems, and answer senior Python interview questions.
Baseline: current stable CPython; call out differences for free-threaded builds ⚠.

## Orientation unit (newcomer entry)
Job: general-purpose language optimized for readability and ecosystem breadth. Use cases: web backends, automation, data/ML, tooling.
Vocabulary: interpreter (CPython), bytecode, module/package, virtual environment, pip/wheel, GIL, coroutine, generator.
Landscape: CPython vs PyPy vs free-threaded builds ⚠; vs Go/Node/Java for services (concurrency model, performance, ecosystem) — when Python is the wrong choice.

## Candidate units (situation → mechanism)
| Unit | Situation | Mechanism |
|---|---|---|
| `object-model` | `a = b` then mutating `b` changes `a`; default arg grows across calls | Names vs objects, mutability, identity, default-arg evaluation time |
| `list-dict-internals` | `append` is fast, `insert(0)` is slow; dict keeps order | Dynamic array over-allocation, amortized O(1); compact hash table, probing |
| `memory-gc` | Long-running worker's memory keeps growing | Refcounting, cyclic GC generations, leaks via caches/closures, `tracemalloc` |
| `generators` | Reading a 20 GB file kills the process | Lazy iteration, generator frames, `yield from`, pipelines |
| `gil-threads` | Adding threads made CPU-bound code no faster | GIL, switch interval, I/O vs CPU-bound, free-threaded CPython ⚠ |
| `multiprocessing` | Workers hang or behave differently on macOS vs Linux | Process start methods (fork/spawn/forkserver, defaults changed by version ⚠), pickling, shared memory |
| `asyncio` | One slow call freezes every request | Event loop, coroutines, blocking calls, `to_thread`, cancellation |
| `race-conditions` | Counter is wrong under concurrency | Non-atomic ops, locks, contextvars |
| `imports-packaging` | Works in IDE, `ModuleNotFoundError` in prod | `sys.path`, venvs, wheels, lockfiles, editable installs |
| `profiling` | "Python is slow" — where exactly? | cProfile, sampling profilers, algorithmic vs interpreter overhead |
| `containers-awareness` | Pool sized to 64 in a 2-CPU container | `os.cpu_count()` vs cgroup limits ⚠ → links `docker.cpu-limits` |

## Sims
List growth/capacity explorable · dict hash table with collisions · GIL thread timeline (adjust thread count, CPU vs I/O) ·
event loop scheduler trace · refcount/GC cycle trace · generator pipeline flow.

## Engine stress
First module to want **real execution** → Pyodide sandbox for small snippets (label: real, in-browser CPython; note limits: no threads/processes ⚠). Threading/multiprocessing stays Simulated + Recorded.

## Interview themes
GIL and when it matters · mutable defaults · `is` vs `==` · generators vs lists · decorators/closures ·
async vs threads vs processes · memory leaks in Python · dict internals · MRO/descriptors.

## Sources
docs.python.org (reference, library, HOWTOs), PEPs (e.g. 703 free-threading, 779), CPython source/devguide, *Fluent Python*.
