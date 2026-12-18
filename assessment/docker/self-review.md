# Docker self-review

Fill this in after scoring the post-assessment. Copy it to `my-answers/self-review.md` if you want to keep the
original blank.

There are two parts. The **checklist** is your judgement of yourself, backed by evidence. The **tracker** holds the
scores. Where they disagree (you feel confident but scored low), trust the score.

## 1. Per-unit checklist

Rate each line: **0** = can't, **1** = with hesitation or gaps, **2** = confidently, *without looking anything up*.
The "prove it" column is what you must actually be able to do to claim a 2.

### A0 Orientation

| Can I… | Prove it | 0/1/2 |
|---|---|---|
| **predict** the outcome before running it | Say what `docker ps -a` shows after `docker stop`, and what a second `-p 8000:8000` does | |
| **explain** why | Explain why a container shares the host kernel and what the image provides instead | |
| **troubleshoot** an unfamiliar failure | Given "container not in `docker ps`", list the next 3 commands and what each tells you | |
| **identify trade-offs** | Name 2 situations where Docker is the wrong tool, and what to use instead | |
| **apply** it elsewhere | Explain image vs container using an app that isn't Python (e.g. a Java or Node service) | |

### C1 Build cache

| Can I… | Prove it | 0/1/2 |
|---|---|---|
| **predict** | For any Dockerfile and any one change (source, dependency file, base tag, `.git/`), mark each step as cached or re-run | |
| **explain** | State the 3 parts of a `COPY` cache key and why `RUN` is different | |
| **troubleshoot** | Explain "CI rebuilds everything" and "nothing changed but it rebuilt" from the evidence | |
| **identify trade-offs** | Pinning a base digest vs following a tag; `--no-cache` vs a versioned command | |
| **apply** | Reorder a Dockerfile for a different ecosystem (npm, Maven, Go modules) and write its `.dockerignore` | |

### D1 PID 1 and graceful shutdown

| Can I… | Prove it | 0/1/2 |
|---|---|---|
| **predict** | For base × CMD form × handler × `--init`, give the stop time and exit code | |
| **explain** | Explain the kernel's PID 1 signal rule, and why Debian shell form and Alpine shell form behaved differently | |
| **troubleshoot** | Diagnose a wrapper-script entrypoint that ignores SIGTERM, from `ps` output | |
| **identify trade-offs** | Know when `--init` is enough and when it isn't; what a longer grace period costs | |
| **apply** | Configure a clean stop for a long-running consumer under Compose | |

## 2. Weak-area tracker

Fill in from the answer keys. Each concept's score is its points earned ÷ points possible.

| Concept | What it means | Pre items | Pre % | Post items | Post % | Checklist (0–2) | Status |
|---|---|---|---|---|---|---|---|
| `A0.kernel` | Images bring user space; containers use the host kernel | P1, P2 | | Q1 | | | |
| `A0.image-vs-container` | Image = template; container = a running instance tied to one image | — | | Q2 | | | |
| `A0.troubleshoot` | Port conflicts, unreachable engine, containers that exit | P3, P4 | | Q3 | | | |
| `A0.when-not` | Choosing Docker vs Compose vs an orchestrator vs nothing | P15 | | Q4 | | | |
| `C1.cascade` | A miss invalidates the later steps that depend on it | P5 | | Q5 | | | |
| `C1.ordering` | Dependency files first, source last | P6 | | Q6, Q7 | | | |
| `C1.dockerignore` | What the build context sends, and how it affects the cache | — | | Q6 | | | |
| `C1.cache-key` | Parent + instruction + file checksums; `RUN` keyed by text | P7, P9 | | Q9, Q11 | | | |
| `C1.ci-cache` | An empty cache on fresh runners; export and import | P8 | | Q19 | | | |
| `C1.base-image` | Moving tags, digests, repeatable builds | — | | Q8 | | | |
| `C1.multistage` | Independent stages keep their cache | — | | Q10 | | | |
| `C1.layers` | Deleting in a later layer doesn't shrink the image | P16 | | Q20 | | | |
| `D1.exit-codes` | 0 / 143 / 137 and what each says about shutdown | P10 | | Q15, Q18 | | | |
| `D1.shell-form` | Shell form and wrapper scripts keep a shell as PID 1 | P11 | | Q12 | | | |
| `D1.timeouts` | Stop timeout, grace periods, `STOPSIGNAL` | P12 | | Q14 | | | |
| `D1.pid1-kernel` | The kernel's PID 1 signal rule | P13 | | Q17 | | | |
| `D1.init` | What `--init` fixes and what it doesn't | P14 | | Q13, Q17 | | | |
| `D1.zombies` | Reaping child processes | — | | Q16 | | | |

**Status rules:**
- **Weak:** post below 60%, or checklist 0.
- **Shaky:** post 60–79%, or a checklist rating 1 points higher than the score supports.
- **Solid:** post 80% or more, *and* checklist 2.
- **Content flag:** post below 60% *after* doing the unit, or no gain from pre to post on a concept you didn't know.
  Write down what in the unit misled you or was missing. This is feedback on the content, not on you.

## 3. What to revisit

For each **Weak** or **Shaky** concept, redo the listed part, predicting before each reveal. Then retry the post
items for that concept *in writing* before re-reading the key.

| Concept | Revisit | Do this in the lab |
|---|---|---|
| `A0.kernel` | A0 · L1, and the *Under the hood* diagram | Step through the internals scene; explain each frame aloud before the caption |
| `A0.image-vs-container` | A0 · L1–L2 | Re-read the recorded run → ps → stop → rm sequence; explain which commands act on the image and which on a container |
| `A0.troubleshoot` | A0 · L2 "When things go wrong" | Predict each recorded failure before revealing it |
| `A0.when-not` | A0 · L4 landscape and "pick the tool" | Redo all 4 scenarios; justify each answer before submitting it |
| `C1.cascade` | C1 · L1 | Edit `app.py` with the naive order; predict every row before **Build** |
| `C1.ordering` | C1 · L2 | Reorder to dependency-first; try `app.py` vs `requirements.txt` edits and compare with both recordings |
| `C1.dockerignore` | C1 · L2 traps | Make a new commit with and without `.dockerignore`; compare with recordings `09b` and `10b` |
| `C1.cache-key` | C1 · L4, *Under the hood* lens | Watch which key changes first; explain why `RUN` keys change only through their parent |
| `C1.ci-cache` | C1 · L3 | ⚡ Fresh CI runner with a good Dockerfile; explain why it rebuilds everything |
| `C1.base-image` | C1 · L3 | **Base image updated upstream**; compare with recording `11b`; explain what pinning a digest changes |
| `C1.multistage` | C1 · L1/L4 notes on stages | No lab yet (it models one stage); re-read the simulation's limits note and the Q10 key |
| `C1.layers` | C1 · L3 (image size) | Re-read the recorded `docker history`; find which layer still holds the bytes |
| `D1.exit-codes` | D1 · L1–L2 | Cycle through the 7 recorded configurations; predict the exit code each time |
| `D1.shell-form` | D1 · L2 | Debian vs Alpine with shell form; explain why they differ |
| `D1.timeouts` | D1 · L3 | Move the timeout slider; compute a rolling deploy's cost in the *Production* lens |
| `D1.pid1-kernel` | D1 · L4 | *Under the hood* lens; explain the rule without looking |
| `D1.init` | D1 · L4 | `--init` with exec form vs shell form (recorded cases 06 and 07) |
| `D1.zombies` | D1 · L4 | Covered only briefly in the unit; if weak, this is a content flag |

## 4. Content log

Note anything that made you predict wrongly for a bad reason, any claim you doubt, and any term that wasn't
explained. Each entry needs: unit, level, what you saw, and what you expected.

| Unit · level | What happened | Suggested fix |
|---|---|---|
| | | |
