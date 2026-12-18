# Docker post-assessment

Take this at least a day after finishing A0, C1 and D1. Closed book: no docs, no units, no AI. About 60 minutes.
Write your answers in a separate file. Do not open `answers/` until every answer is written.

Every scenario is new. Items marked **T** use apps or situations that do not appear in the units.

Maximum: 62 points.

---

## Orientation (A0)

### Q1 `[A0 · L1 · Explain · T]` (3)
A teammate says: "Our image is based on Ubuntu 22.04, so the container gets the Ubuntu 22.04 kernel and its features,
even on our old CentOS 7 hosts." What is wrong, and what does an image actually contain?

### Q2 `[A0 · L2 · Troubleshoot · T]` (4)
A Node.js API runs as a container named `api`. You fix a bug in the code, run `docker build -t api .` (it succeeds),
then `docker restart api`. The bug is still there. What is wrong, how do you confirm it, and what is the right way to
roll out the fix?

### Q3 `[A0 · L2 · Troubleshoot · T]` (4)
`docker run -d --name report report-job` succeeds and prints an ID, but `docker ps` shows nothing. What do you run
next, what are you looking for, and name two different root causes it could reveal.

### Q4 `[A0 · L4 · Choice · T]` (2, one per part)
Pick the tool and justify each pick in one sentence:
a) A team needs three services (API, Postgres, Redis) running together on each developer's laptop.
b) A company needs to run 40 services across 12 machines, with rolling updates and automatic restarts when a machine
   fails.

---

## Build cache (C1)

### Q5 `[C1 · L1 · Predict · T]` (2)
```dockerfile
FROM node:22-slim
WORKDIR /app
COPY . .
RUN npm ci
RUN npm run build
CMD ["node", "dist/server.js"]
```
You only edit `README.md`. Which steps run again on the next build, and why?

### Q6 `[C1 · L2 · Design · T]` (3)
Fix the Dockerfile from Q5 so that code edits do not reinstall dependencies. The repo also contains the
`node_modules/` folder from local development, and a `.git/` folder. What else do you add, and why?

### Q7 `[C1 · L2 · Predict · T]` (2)
With your fixed Dockerfile from Q6, a developer adds one new package (so `package.json` and `package-lock.json`
change). Which steps run again?

### Q8 `[C1 · L3 · Troubleshoot]` (4)
Your CI imports a shared build cache, so a build with no changes normally shows every step `CACHED`. Nobody has
changed the code, the dependencies or the Dockerfile (`FROM python:3.12-slim`). Yet Monday's build rebuilds every step
after `FROM`, and the image has different OS packages than Friday's. The two build logs differ in one line (illustrative digests):
```
Friday:  [1/5] FROM docker.io/library/python:3.12-slim@sha256:5b5f…
Monday:  [1/5] FROM docker.io/library/python:3.12-slim@sha256:9c1e…
```
Explain what happened, why every later step missed the cache even though it was imported, and how you would make
builds reproducible. What does your fix cost you?

### Q9 `[C1 · L3 · Explain · T]` (3)
```dockerfile
RUN curl -fsSL https://example.com/tool/latest/tool.tar.gz | tar -xz -C /usr/local/bin
```
The vendor released a new version of `tool` last week. Your builds still contain the old one. Why? Give two ways to fix
it, and the trade-off of each.

### Q10 `[C1 · L4 · Predict · T]` (2)
```dockerfile
FROM golang:1.23 AS api
WORKDIR /src
COPY api/ .
RUN go build -o /out/api .

FROM node:22-slim AS web
WORKDIR /web
COPY web/ .
RUN npm ci && npm run build

FROM debian:bookworm-slim
COPY --from=api /out/api /usr/local/bin/api
COPY --from=web /web/dist /srv/web
CMD ["api"]
```
You change one Go file under `api/`. With BuildKit, which steps run again? Is the `npm ci && npm run build` step
affected?

### Q11 `[C1 · L4 · Interview]` (4)
"Walk me through how BuildKit decides that a `COPY` step can be reused."
*Follow-up:* "Two developers build the same commit. One gets a cache hit on `COPY . .`, the other doesn't. Their files
have the same contents. What could differ?"

---

## PID 1 and graceful shutdown (D1)

### Q12 `[D1 · L2 · Troubleshoot · T]` (4)
A Python image (`python:3.12-slim`) uses:
```dockerfile
COPY start.sh /start.sh
ENTRYPOINT ["/start.sh"]
```
`start.sh` is:
```sh
#!/bin/sh
python migrate.py
python worker.py
```
`worker.py` has a working SIGTERM handler, but `docker stop` takes 10 seconds and gives exit code 137. Explain why,
and give the smallest fix.

### Q13 `[D1 · L3 · Predict · T]` (2)
A team fixes a slow shutdown by adding `--init`, and keeps `CMD python app.py` (shell form) on a Debian-based image.
`docker stop` is now instant. Is the app's shutdown code running? What exit code do you expect?

### Q14 `[D1 · L3 · Design · T]` (3)
A message consumer must finish its current message (up to 40 seconds) when stopped. It runs under Docker Compose.
What must be true in the image *and* the Compose file for it to stop cleanly? Write the relevant lines.

### Q15 `[D1 · L3 · Choice · T]` (1)
Which exit code do you expect when a container's main process (as PID 1) handles SIGTERM by printing "bye" and calling
`sys.exit(0)`? Justify in one sentence.

a) 0  b) 137  c) 143

### Q16 `[D1 · L4 · Troubleshoot · T]` (4)
A video service runs `ffmpeg` as a child process for each upload. After a few days, `ps` inside the container shows
hundreds of `[ffmpeg] <defunct>` entries, and eventually new uploads fail to start `ffmpeg`. The service runs as PID 1.
What are these entries, why do they pile up, and what are two fixes?

### Q17 `[D1 · L4 · Interview]` (4)
"A container gets SIGTERM, but the app inside never sees it. Explain every reason this can happen."
*Follow-up:* "Which of those does `--init` fix, and which does it not?"

### Q18 `[cross-unit · L4 · Troubleshoot · T]` (4)
Three services are stopped with the same `docker stop` during one deploy. Afterwards `docker ps -a` shows:
```
billing    Exited (0)
search     Exited (143)
mailer     Exited (137)
```
For each one, say what happened to its main process when the stop signal arrived, and which one(s) you'd investigate
first and why.

---

## Build cache, continued (C1)

### Q19 `[C1 · L3 · Design · T]` (3)
Your Jenkins agents are throwaway containers: every job starts on a new one. Builds use `docker buildx build`. Every
job reinstalls all dependencies, even though the Dockerfile is well ordered. Write the build command (or the options)
that makes the dependency layers reusable across jobs, say where the cache would live, and name one condition or
trade-off of your setup.

### Q20 `[C1 · L3 · Troubleshoot · T]` (4)
```dockerfile
FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y build-essential
COPY src/ /src
RUN make -C /src && cp /src/out/server /usr/local/bin/
RUN apt-get purge -y build-essential && apt-get autoremove -y && rm -rf /var/lib/apt/lists/* /src
CMD ["server"]
```
The team expected the last line to make the image small. It is still large, and `docker history` shows a big layer
for the `apt-get install` line and a tiny one for the `purge` line. Explain why, how you'd confirm which layer holds
the bytes, and give two fixes with their trade-offs.
