# Flask & FastAPI — Module Plan

Status: outline (not researched) · Track: Backend · Depends on: Python (`asyncio`, `gil-threads`)
Rules: [`../app-design.md`](../app-design.md)

One module, two frameworks: the comparison *is* the teaching (WSGI vs ASGI, sync vs async, implicit vs declared dependencies).

## Goal
Trace an HTTP request from socket to handler and back, and reason about concurrency, validation,
auth, errors and deployment of Python web services.

## Orientation unit (newcomer entry)
Job: turn HTTP requests into Python function calls and their return values into HTTP responses.
Vocabulary: HTTP method/status/header, endpoint, route, request/response, WSGI, ASGI, app server (gunicorn/uvicorn), middleware, serialization, validation, dependency injection, JWT/session.
Landscape: Django (batteries-included), Flask (micro, sync, extensions), FastAPI (async, typed, auto docs), Starlette/Litestar; Node (Express), Go (net/http) — what each optimizes for and when to pick which.

## Candidate units
| Unit | Situation | Mechanism |
|---|---|---|
| `request-lifecycle` | What happens between `curl` and your function? | Server (gunicorn/uvicorn) → WSGI/ASGI → app → routing → handler → response |
| `routing` | Route never matches / wrong route wins | Route tables, converters, ordering, path params |
| `contexts` | `request` works in a handler, fails in a thread | Flask app/request contexts, contextvars, FastAPI explicit `Request` |
| `middleware` | Need timing/auth/CORS for every request | Middleware stack order (onion), ASGI middleware |
| `dependency-injection` | DB session leaks under load | FastAPI `Depends`, yield dependencies, per-request scope |
| `validation` | Bad payloads reach business logic | Pydantic models, error responses (422), serialization |
| `async-vs-sync` | One endpoint makes all endpoints slow | `async def` on event loop vs `def` in threadpool; blocking calls in async ⚠ |
| `workers-scaling` | 4 workers, still timeouts | Process/thread/worker models, connection pools, backpressure |
| `auth` | Token works locally, rejected in prod | Sessions vs JWT, OAuth2 flows, clock skew, secret rotation |
| `errors-observability` | 500 with no useful log | Exception handlers, structured logging, request IDs |

## Sims
Request flow through server → middleware onion → router → DI graph → handler (Trace) ·
event loop vs threadpool under a slow endpoint (Explorable: concurrency slider) · DI resolution tree.

## Sources
flask.palletsprojects.com, werkzeug docs, fastapi.tiangolo.com, starlette, pydantic docs, PEP 3333 (WSGI), ASGI spec, gunicorn/uvicorn docs.
