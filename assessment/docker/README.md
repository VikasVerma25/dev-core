# Docker self-assessment

This is how the three draft units are validated before more Docker content is written:
**A0 Orientation**, **C1 Build cache** and **D1 PID 1 and graceful shutdown**.

The reviewer here is also the learner, so the process is built to keep you honest. You write answers before seeing the
keys, a rubric scores reasoning rather than recall, and the post-test uses new scenarios rather than repeated
questions.

## What this proves, and what it doesn't

Passing this self-assessment shows that **you** understand the material. It does **not** show that the units work
equally well for developers who are new to Docker, or who come to it with different backgrounds. You already know the
project, wrote or reviewed its plans, and may know parts of Docker. You can't un-know any of that.

So this assessment is a **necessary gate, not a sufficient one**. It catches wrong facts, gaps, and checks that test
the wrong thing. It cannot catch explanations that are only clear to someone who already understands them. That needs
learners new to the material (the learner test in `plan/stages/docker.md`), which stays open until people are
available. Don't describe a passed self-assessment as "validated with learners".

## Files

| File | Open when |
|---|---|
| [`pre-assessment.md`](pre-assessment.md) | **Before** opening the units. Questions only. |
| [`post-assessment.md`](post-assessment.md) | **After** finishing all three units. New scenarios, questions only. |
| [`answers/pre-answers.md`](answers/pre-answers.md) | Only after your pre-assessment answers are written down. |
| [`answers/post-answers.md`](answers/post-answers.md) | Only after your post-assessment answers are written down. |
| [`self-review.md`](self-review.md) | After the post-assessment is scored: per-unit checklist, weak-area tracker, what to revisit. |

## Procedure

1. **Pre-assessment** (about 40 min, closed book: no docs, no units, no AI). Write your answers in a separate file,
   for example `my-answers/pre.md`. Writing "I don't know" is a valid answer and is better than a guess dressed up as
   knowledge.
2. **Score it** with `answers/pre-answers.md` and the rubric below. Record each score in the tracker in
   `self-review.md`.
3. **Do the units** in order (A0 → C1 → D1). Predict before every reveal, and prove each rung's check.
4. **Wait at least a day**, then take the **post-assessment** (about 60 min, closed book). The delay tests what you
   retained, not what is in short-term memory.
5. **Score it**, fill in `self-review.md`, and follow its revisit list.
6. **Report content problems** as you go: wrong facts, unclear explanations, places where the unit made you predict
   wrongly for a bad reason. These are more useful than your score.

> Bias warning: if you have read `plan/` or `research/notes.md`, your pre-assessment will be inflated. Note that next
> to the score, and judge the units mainly on the post-assessment transfer items (marked **T**).

## Question types

Each question is labelled with its unit, level and type, for example `[C1 · L3 · Troubleshoot]`.

| Type | You do | Points |
|---|---|---|
| **Predict** | State the outcome before it happens, then why. | 2: outcome 1, reason 1 |
| **Explain** | Explain a mechanism in your own words. | 3 |
| **Troubleshoot** | Diagnose an unfamiliar failure from evidence. | 4 |
| **Design** | Write or fix a Dockerfile or configuration, and justify it. | 3 |
| **Interview** | Answer a question, then a follow-up. | 4: answer 2, follow-up 2 |
| **Choice** | Pick an option *and* justify it in one sentence. | 1, only if the justification is right |

Items marked **T** (transfer) use an app, stack or situation that does not appear in the units.

## Scoring rubric

**Explain (0–3)**
- 0: wrong, or nothing written.
- 1: names the right term ("the cache is invalidated") but does not explain the mechanism.
- 2: correct mechanism, in your own words.
- 3: correct mechanism, plus a limit or edge case (when it does not apply, what it costs).

**Troubleshoot (0–4)**, one point each:
- a plausible hypothesis that fits *all* the evidence;
- the command or evidence that would confirm or rule it out;
- the root cause;
- a fix *and* a way to prevent it happening again.

**Design (0–3)**
- 1: works.
- 2: works and you can say why each change matters.
- 3: also names its trade-off or what it does not solve.

**Interview (0–4)**
- 2 for the answer, using the Explain scale but capped at 2.
- 2 for the follow-up: 1 if partly right, 2 if right and specific.

Score strictly: if a key point is missing from your answer, don't give yourself the point because you "knew it".

## Reading the result

For each unit, compute **score ÷ maximum**. Do the same for each level (L1–L4) and for the transfer items.

| Result | Meaning |
|---|---|
| Post ≥ 80% overall, every unit ≥ 70%, L4 ≥ 60%, no concept at 0 | The unit teaches what it claims. |
| Post ≥ 80% but transfer items < 60% | It taught the example, not the idea. The unit needs more varied scenarios. |
| A concept scored 0 in the post-assessment after you did the unit | **The content is at fault until proven otherwise.** Review that section. |
| Small gain from pre to post on a concept you didn't know | The explanation or the lab for it is not working. |

**Gate for expanding the Docker module** (a self-check, not proof the units work for other learners; see above): post-assessment passes, every concept-level weak area found in
`self-review.md` has either been fixed in the content or explained, and the technical review (claim by claim against
`modules/docker/research/notes.md`) is done.
