# Git & GitHub — Module Plan

Status: outline (not researched) · Track: Infrastructure · Depends on: none
Rules: [`../app-design.md`](../app-design.md)

## Goal
Understand Git as a **content-addressed object store plus movable refs**, so every command
(merge, rebase, reset, revert) becomes predictable and every "lost" commit recoverable.

## Orientation unit (newcomer entry)
Job: track every version of a codebase and let many people change it in parallel, then combine the changes.
Vocabulary: repository, commit, branch, HEAD, working tree, staging area (index), remote, clone/fetch/pull/push, merge, rebase, pull request, fork.
Landscape: centralized VCS (SVN, Perforce — still used for large binaries/games ⚠), Mercurial; GitHub vs GitLab vs Bitbucket (hosting, review, CI); Git ≠ GitHub.

## Candidate units
| Unit | Situation | Mechanism |
|---|---|---|
| `object-model` | What is actually in `.git`? | Blobs, trees, commits, tags, SHA addressing, packfiles |
| `refs-head` | "Detached HEAD" warning | Branches as pointers, HEAD, reflog |
| `index` | `git add` then edit — what gets committed? | Working tree vs index vs HEAD |
| `merge` | Two devs edit the same file | Merge base, 3-way merge, conflict markers, merge strategies |
| `rebase` | Rebase "rewrote" teammates' commits | Replay = new commits, interactive rebase, force-push risks, `--force-with-lease` |
| `reset-revert` | Undo a pushed commit safely | reset (moves ref) vs revert (new inverse commit) vs restore |
| `recovery` | Lost work after a bad reset | Reflog, dangling objects, `fsck` |
| `history-hygiene` | Unreadable history, failing bisect | Squash vs merge commits, conventional commits, `bisect` |
| `github-flow` | PR merged but main broke | Branch protection, required checks, merge queues, CODEOWNERS |
| `large-repos` | Clone takes 20 min | Shallow/partial clone, LFS, sparse checkout |

## Sims
Commit DAG with live commands (branch, merge, rebase, reset, cherry-pick) — **the** signature sim ·
object store explorer (hash → object) · three-trees view (worktree/index/HEAD) · 3-way merge diff.

## Engine stress
Graph layout + animated graph transitions; could run real Git via a JS implementation (isomorphic-git ⚠) — decide in research.

## Sources
git-scm.com docs & *Pro Git*, Git source docs (Documentation/technical), GitHub Docs.
