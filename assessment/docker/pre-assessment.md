# Docker pre-assessment

Closed book: no docs, no units, no AI. About 40 minutes. Write your answers in a separate file.
"I don't know" is a valid answer. Do not open `answers/` until every answer is written.

Maximum: 44 points.

---

### P1 `[A0 · L1 · Explain]` (3)
A colleague says: "A container is a lightweight virtual machine." What is right about that, and what is wrong?

### P2 `[A0 · L1 · Choice]` (1)
The Tally image is built from `python:3.12-slim`, which is based on Debian. It runs on an Ubuntu server.
Inside the container, `uname -r` prints the version of which kernel? Justify your answer in one sentence.

a) Debian's kernel, because the image is Debian
b) The Ubuntu server's kernel
c) A small kernel that Docker ships with every image

### P3 `[A0 · L2 · Predict]` (2)
Tally is running with `-p 8000:8000`. You run a second Tally container on the same host, also with `-p 8000:8000`.
What happens to the second container, and why?

### P4 `[A0 · L2 · Troubleshoot]` (4)
`docker ps` prints an error saying it failed to connect to the Docker API. Ten minutes ago it worked.
List what could cause it, and how you would tell the causes apart.

### P5 `[C1 · L1 · Predict]` (2)
```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY . .
RUN pip install -r requirements.txt
CMD ["python", "app.py"]
```
The image was built once. You change one line in `app.py` and build again. Which steps run again, and why?

### P6 `[C1 · L2 · Design]` (3)
Rewrite the Dockerfile from P5 so that editing `app.py` does not reinstall dependencies. Explain each change.

### P7 `[C1 · L2 · Explain]` (3)
You haven't changed `requirements.txt`, but `RUN pip install -r requirements.txt` still ran again. In your own words,
what decides whether Docker can reuse a step?

### P8 `[C1 · L3 · Predict]` (2)
Builds are fast on your laptop. In CI, every build reinstalls all dependencies, even with a well-ordered
Dockerfile. Why?

### P9 `[C1 · L4 · Interview]` (4)
"Your Dockerfile has `RUN apt-get update` on its own line, and `RUN apt-get install -y curl` on the next one. What
can go wrong?"
*Follow-up:* "How would you make sure a build gets fresh packages when you need them?"

### P10 `[D1 · L1 · Predict]` (2)
`docker stop tally` takes about 10 seconds, and `docker ps -a` shows `Exited (137)`. What does 137 tell you, and why
did it take 10 seconds?

### P11 `[D1 · L2 · Explain]` (3)
What is the difference between `CMD python app.py` and `CMD ["python", "app.py"]` when the container is stopped?

### P12 `[D1 · L3 · Troubleshoot]` (4)
A worker finishes its current job when it receives SIGTERM. A job can take up to 25 seconds. During deploys, some jobs
are left half-done. The worker's code handles SIGTERM correctly. What is happening, and what do you change?

### P13 `[D1 · L4 · Explain]` (3)
Why does a process running as PID 1 behave differently from the same program running as any other PID?

### P14 `[D1 · L4 · Interview]` (4)
"What does `docker run --init` do, and when do you need it?"
*Follow-up:* "Does it make every app shut down gracefully?"

### P15 `[A0 · L4 · Choice]` (1)
You need to run one small Python script every night on a server that already has the right Python version. Nothing
else runs there. Is Docker the right tool? Answer yes or no, with one sentence why.

### P16 `[C1 · L3 · Explain]` (3)
A later `RUN rm -rf /root/.cache/pip` line is added to make the image smaller. Does the image get smaller? Why?
