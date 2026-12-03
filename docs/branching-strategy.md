# Branching strategy

*What this doc does: defines how to use git for Singgah. First adopted 2026-11-09 (OQ-13).
**Rewritten 2026-12-03** to match what the repo really does now: pull requests into a protected
`main`, short-lived branches, one tag per deploy. The roadmap that uses it is
`docs/improvement-plan.md`. Related: `AGENTS.md` (gated phases), `tasks/todo.md`,
`docs/deployment.md` (deploy and rollback).*

---

## 0. The rule in one line

**`main` is always deployable. All work happens on a short-lived branch and enters `main` through
a pull request. Every deploy gets a tag. Branch by phase or task, never by agent.**

It is GitHub Flow with a tag per release. It is small on purpose: one owner, a beginner, one
Supabase project, and a manual test checklist.

---

## 1. Where the repo is (checked 2026-12-03)

| Fact | Value |
|---|---|
| Remote | `origin` → `https://github.com/almezi/singgah-web.git` |
| Merged so far | `build/mvp` (v0.1, PR #1 and #2) and `build/sarankan-perubahan` (v0.2, PR #3) |
| Current work branch | `build/v0.2.0-1` (Phase 0: clean up and launch) |
| Tags | **none yet.** The first deploy will be `v0.2.0` (v0.1.0 was never tagged) |
| CI | `.github/workflows/ci.yml`: `npm ci`, `npm test`, `npm run build`, on pushes to `main` and `build/mvp` and on every pull request |
| Deploy | manual: `npx vercel --prod` from a clean, tagged `main` |

Old `build/mvp` and `build/sarankan-perubahan` branches can be deleted locally and on GitHub once
you are sure everything is in `main`.

---

## 2. Branches

| Branch | Lifetime | What lives here | Rule |
|---|---|---|---|
| `main` | permanent | released code and approved docs | Always deployable. Protected: changes only through a PR. |
| `build/<release>-<n>` | days to weeks | one release's worth of work, for example `build/v0.2.0-1` | Half-finished states are OK here. Never deployed from here. |
| `feat/<phase>-<name>` | days | one feature or one block of tasks from the plan, for example `feat/d-trust-fields` | One PR. Delete after merge. |
| `fix/<name>` | hours to days | one bug in released code, for example `fix/tile-csp` | One PR, then a patch tag. |
| `chore/<name>` | hours | cleanup, CI, docs only | One PR. |
| `spec/<name>` | days | spec and decision-log changes that need owner approval before code | One PR. Code starts only after the owner approves it in a later turn. |

Use a `build/` branch when a release bundles many small tasks (like Phase 0). Use `feat/` and
`fix/` for everything else. Do not keep both open for the same files.

Tags mark releases, not branches: `v0.2.0` first deploy, `v0.2.1` a fix, `v0.3.0` new features.
Rollback means redeploying an earlier tag.

---

## 3. The constraint that still decides a lot: parallel agents share one directory

A git branch belongs to the **whole working directory**. If agent A is on `feat/map` and agent B
on `feat/list`, one `git switch` moves both of them. So:

- ✅ **Branch by task or phase.** Agents on the same branch edit **different files**. The
  one-file-one-owner rule in `tasks/todo.md` and `docs/api-contract.md` gives the isolation.
- ❌ **Never a branch per agent** in the same directory.
- ⚠ If you ever need real branch isolation, use `git worktree` (one directory per branch).
  It is advanced. Park it.
- ⚠ **Two AI sessions in one directory are the same risk.** On 2026-12-03 two sessions edited the
  same docs at once. Run one session per directory, or one worktree per session.

---

## 4. Flow for one task

```
main ──●────────────────●─────────────●──── tags: v0.2.0 · v0.2.1 · v0.3.0
        \              / \            /
         build/v0.2.0-1   feat/d-trust-fields
```

1. **Branch from an up-to-date `main`.**
   ```
   git switch main && git pull
   git switch -c feat/d-trust-fields
   ```
2. **Spec first for anything marked ⚠ in the plan** (schema, new dependency, auth, new feature).
   Open a `spec/<name>` PR with the SPEC and decision-log change. Wait for owner approval in a
   later turn. Only then start the code branch.
3. **Commit small.** Message format: `type(scope): short summary`, with type one of `feat`, `fix`,
   `chore`, `docs`, `ci`, `refactor`, `test`. Examples from the history:
   `feat(suggestions): add spot change suggestions…`, `fix(auth): isolate admin session…`.
4. **Check locally:** `npm test` and `npm run build`. For database changes also run the matching
   checks in `docs/manual-test-checklist.md`.
5. **Open a PR into `main`.** The description lists: what changed, which SQL files the owner must
   run and in which order, anything needing owner approval, and a test plan with checkboxes.
6. **CI must be green**, then the owner reviews and merges (squash or merge commit, both fine).
   Delete the branch after merging.
7. **Deploy from a clean `main`:**
   ```
   git switch main && git pull && git status      # must be clean
   npm test && npm run build
   npx vercel --prod
   git tag -a v0.2.0 -m "Singgah v0.2.0" && git push origin v0.2.0
   ```
8. **After the deploy:** open the live site, check the console for CSP errors, then update
   `tasks/todo.md` (mark the task done with the date).

---

## 5. Hard rules

1. **Deploy only from a clean `main`.** `npx vercel --prod` ships whatever is in the working
   tree, whatever the branch. Run `git status` and `git branch --show-current` first.
2. **Tag every production deploy.** No tag means no known-good rollback point
   (`docs/deployment.md` §6).
3. **Never commit a `service_role` key, `.env`, or any privileged key.** The anon key in
   `src/lib/config.js` is public by design. The seed script's key stays in an environment
   variable. If a key ever leaks, deleting the branch does **not** fix it: rotate the key in
   Supabase first.
4. **No `git push --force` to `main`** and no rebasing shared history. For a beginner, `merge` is
   safer than `rebase`.
5. **Never leave `main` with half-built code.** Unfinished work stays on its branch.
6. **Spec first.** `docs/SPEC-singgah.md` changes land (via a `spec/` PR or the first commit of a
   branch) before the code that depends on them.
7. **Don't commit generated or local files:** `.idea/`, `.DS_Store`, `.vercel/`, `dist/`,
   `node_modules/`, `.env*`. Keep `design/*.png`, it is an approved deliverable.
8. **Protect `main` on GitHub** (require a PR, require the CI check, no direct pushes, no force
   pushes). It is one settings page, and it enforces rule 4 and rule 5 for you.

---

## 6. Database changes need extra care

**Supabase is not versioned by git.** The free tier is one project with no preview database. A
branch cannot have its own schema or its own `spots` rows.

- SQL files in `supabase/` are migrations that **the owner runs by hand**. Name each file by what
  it does, keep it safe to re-run, and list it in the run order in `supabase/README.md`.
- The PR description says which files to run, in which order, and what to check afterwards.
- Merging a PR does not change the database. Running the SQL does. Keep code that needs a new
  column or function from reaching production before the SQL has been run.
- Take a backup (export or snapshot of `spots`) before a schema change.
- Never experiment with RLS on the live project. A mistake can expose `pending` rows.
- Test "add spot" and "suggest a change" submissions land in the **real** pending queue. Clean
  them up on `/tinjau.html` (`docs/owner-guide.md`).

**Vercel Git integration would bypass the manual gate.** If you connect the GitHub repo so that
pushes auto-deploy, every push to `main` deploys, and previews share the same Supabase project.
For now keep the CLI deploy from a clean tagged `main`. If you connect it later, limit
production deploys to `main`.

---

## 7. Why not the alternatives

| Option | Verdict | Why |
|---|---|---|
| GitFlow (`develop`, `release/*`, `hotfix/*`) | ❌ | Too many long-lived branches for one owner and one app. |
| Branch per agent or per lane | ❌ | Breaks the shared working directory (§3). File ownership already isolates the work. |
| Everything straight on `main` | ❌ now | One careless `npx vercel --prod` ships half-finished work. It only made sense before the first deploy. |
| Long-lived `develop` branch | ❌ | A second place where the truth lives. Short branches into `main` are simpler. |
| Short branches + PRs into protected `main` + tags | ✅ | Matches how v0.1 and v0.2 were actually merged. One review point per change, easy rollback. |

---

## 8. CI note

`ci.yml` runs on pushes to `main` and `build/mvp`, and on every pull request. A branch such as
`build/v0.2.0-1` is therefore tested when its PR is opened, not on each push. If you want tests on
every push to your work branches, change `branches: [main, build/mvp]` to `branches: [main]` plus
`'build/**'`, `'feat/**'`, `'fix/**'`. That is a one-line change in `.github/workflows/ci.yml`.

---

## 9. Adoption status

- [x] Short-lived integration branches merged by PR (done for v0.1 and v0.2)
- [x] `npx vercel --prod` stays the only deploy path
- [ ] First tag `v0.2.0` after the first deploy
- [ ] Protect `main` on GitHub (rule 8)
- [ ] Update the CI branch filter (§8)
- [ ] Delete the merged `build/mvp` and `build/sarankan-perubahan` branches

---

## 10. Related docs

- `docs/improvement-plan.md` — roadmap and tasks that use these branches
- `tasks/todo.md` — current phase, lanes, one-file-one-owner
- `docs/deployment.md` — deploy gate, tags, rollback
- `docs/decision-log.md` — OQ-13 (adopted 2026-11-09), OQ-19 (v0.2 built before v0.1 deploy)
- `docs/manual-test-checklist.md` — checks before every deploy
- `supabase/README.md` — SQL run order
- `AGENTS.md` — spec-first rule and hard boundaries
