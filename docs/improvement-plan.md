# Improvement plan — roast, differentiation, small tasks, branching

*What this doc does: records the project roast (2026-12-03), how Singgah differs from similar
apps, a task list in small steps, and how to branch and ship each step. It is a **proposal**.
Nothing here is approved yet. Every task marked ⚠ changes the schema, adds a dependency or adds
a feature, so the owner must approve it first (AGENTS.md "Ask the owner before"). Update
`docs/SPEC-singgah.md` first, then code.*

---

## 1. Roast summary

**Good**
- Specific niche: free wash and rest spots for cyclists and backpackers, Jakarta→Yogya.
- Honest data: "Belum ada info", no invented coordinates.
- Strong safety base: RLS, approval queue, spam caps, security headers, security review on file.
- Cheap to run (Vue + Supabase free tier + Vercel).

**Weak**
- No real users yet. An empty community map is useless.
- Thin data: 11 hand-researched spots. About 7,000 OSM rows only say "a masjid exists here".
- No trust signal: "Masih ada ✓" is per spot, not per person, and shows no history.
- The owner approves every spot, so the owner is the bottleneck.
- Online only. Weak signal on the road is normal.
- Loose ends: not deployed, `tasks/todo.md` out of date, `.idea/` committed, OSM tile limits,
  Supabase free tier pauses after about 7 days idle.
- Much documentation, no real-world test yet.

## 2. How Singgah differs from similar apps

| App | Does | Gap Singgah fills |
|---|---|---|
| Google Maps | Every masjid, SPBU, terminal | No "free wash / can rest / bike parking" data |
| iOverlander | Community map of camping, water, showers worldwide | Camper and van focus, English-first, thin Indonesian coverage |
| Mosque finder apps | Mosque, prayer times, qibla | Built for prayer, not for washing, resting or bike parking |
| Komoot / Strava / gowes groups | Routes and ride communities | No structured rest-stop data; knowledge sits in chats |

**Positioning:** a map for washing and resting on a budget, in Indonesian, for one corridor, with
better data there than anywhere else. Real competitor: "ask in the WhatsApp group".

## 3. Task plan

Each task is small: one branch, one PR, one thing to check. Order matters. Do phases in order.

### Phase 0 — Clean up and launch (target tag `v0.2.0`)
| ID | Task | Done when |
|---|---|---|
| L1 | Remove `.idea/` from git, add it to `.gitignore` | `git ls-files .idea` is empty |
| L2 | Update `tasks/todo.md` to match what is built | Every finished step is marked |
| L3 | Merge PR #3 after the test plan in the PR passes | PR merged into `main` |
| L4 | Check `spots_status_check` is the only status CHECK (query in the PR review) | One row returned |
| L5 | Supabase dashboard: sign-ups off, MFA on, owner added to `admins` | Owner can sign in to `/tinjau.html` |
| L6 | Run `node scripts/seed-spots.mjs --dry-run`, then the real seed if the table is empty | `select count(*)` on approved spots matches |
| L7 | Run `docs/manual-test-checklist.md` on a real phone over mobile data | Owner signs off |
| L8 | Create the Vercel account, run `npx vercel --prod`, tag `v0.2.0` | Public URL loads; no CSP errors in the console |
| L9 | Weekly heartbeat (GitHub Actions cron with a real query) | Project stays awake after 7 days |
| L10 | Pick a tile provider (MapTiler recommended, key restricted to the domain); update `TILE_URL`, the CSP in `vercel.json` and the attribution | Map loads from the new host |

### Phase 1 — Get real users and real data (target `v0.2.x`)
| ID | Task | Done when |
|---|---|---|
| U1 | Dogfood: owner rides one real Jakarta→Yogya trip and logs every wrong or missing spot | A written list of fixes |
| U2 | Fill the corridor by hand: 30+ researched spots along the route, with real coordinates | Approved spots along the corridor have no gaps over about 50 km |
| U3 | Share with 2 or 3 gowes or backpacker groups; collect feedback in one place | At least 10 pieces of feedback from outside users |
| U4 | Add a simple usage count (no personal data, for example a Vercel analytics page view count) ⚠ | Owner can see weekly visits |

### Phase 2 — Make the data more useful (target `v0.3.0`) ⚠ schema change
| ID | Task | Done when |
|---|---|---|
| D1 | Spec first: new fields `free_shower`, `can_sleep`, `safe_at_night` (true / false / null) | SPEC and `docs/data-model.md` updated and approved |
| D2 | SQL file for the new columns, keeping the column grant for anon insert in sync | Run in Supabase; add-spot still works |
| D3 | Add the fields to the add-spot form, the suggestion sheet, the detail view and the filter chips (copy in `docs/ui-copy.md` first) | Each field shows "Belum ada info" when null |
| D4 | Show "terakhir dikonfirmasi N hari lalu" instead of a plain tick | Text matches `last_verified_at` |
| D5 | Add a "peringatan" flag in the suggestion sheet: closed, locked at night, unsafe | Flag reaches the review page |

### Phase 3 — Core experience (target `v0.4.0`)
| ID | Task | Done when |
|---|---|---|
| X1 | Spec first: a "butuh apa sekarang" start screen (mandi, tidur, salat, air) that sorts nearby spots | Approved copy and layout |
| X2 | Implement the start screen using the existing `useGeolocation` and `filteredSpots` | One tap from the first screen to a nearest spot |
| X3 | Route overlay ⚠: load a GPX file in the browser (no upload to a server) and show only spots within about 3 km of the line | Spots outside the corridor are dimmed |
| X4 | "Next 50 km" list along the loaded route | List order follows the route |

### Phase 4 — Trust and less owner work (target `v0.5.0`) ⚠ schema and decision log
| ID | Task | Done when |
|---|---|---|
| T1 | Decide the rule in the decision log: how many matching confirmations auto-approve a spot or a suggestion | Owner writes the number and the reason |
| T2 | Confirmations from different devices using a random anonymous token in `localStorage`; no personal data | One device cannot confirm the same spot twice an hour |
| T3 | Optional: invite 2 or 3 trusted riders as extra reviewers on `/tinjau.html` | They appear in `admins` |

### Phase 5 — Offline (target `v0.6.0`) ⚠ reverses a parked decision
| ID | Task | Done when |
|---|---|---|
| O1 | Decide in the decision log whether to unpark offline (reasons from Phase 1 feedback) | Decision recorded |
| O2 | Cache the approved spot list for the corridor and show it when the network fails | Airplane mode still shows the list |
| O3 | Tile caching only within the provider's policy (see `research-mobile-strategy.md`) | Provider terms checked and noted |

### Standing items (any time, small)
- Rate limiting in front of the API (Vercel or Cloudflare) before real traffic.
- Re-run the security review after each phase that changes the schema or the CSP.
- Keep `docs/guided-tour.md` and `docs/api-contract.md` in step with the code.

## 4. Branching strategy for this plan

This extends `docs/branching-strategy.md`. That file said `build/mvp` is deleted after v0.1.0.
The repo has since used `build/sarankan-perubahan` for v0.2. The rule below replaces both.

**Rule: `main` is always deployable. One short-lived branch per task group. One PR per branch.
One tag per deploy.**

```
main ────●─────────●──────────●────────●──── (tags: v0.2.0, v0.2.1, v0.3.0 ...)
          \       /  \       /  \      /
           fix/..    feat/..    feat/..
```

| Branch name | Use | Example |
|---|---|---|
| `main` | Deployable code and approved docs. Protected: changes only through a PR. | |
| `chore/<name>` | Cleanup, docs, CI | `chore/remove-idea-files` (L1, L2) |
| `fix/<name>` | A bug in released code | `fix/tile-csp` |
| `feat/<phase>-<name>` | One feature or one phase step group | `feat/d-trust-fields` (D1 to D5) |
| `spec/<name>` | Spec and decision changes only, when you want review before code | `spec/route-overlay` |

Rules:
1. Branch from `main`. Keep it small: a PR should be about one phase block, not a whole phase.
2. **Spec before code.** For any ⚠ task: PR 1 is the spec and decision-log change (`spec/...`).
   The owner approves it in a later turn. Only then does the code PR start.
3. **Parallel agents share one working directory**, so they commit to the same branch, to
   different files (one file = one owner, as in `docs/branching-strategy.md` §2). Do not make a
   branch per agent. Use `git worktree` only if you really need two branches at once.
4. SQL files are migrations. Name them by purpose, keep them safe to re-run, list the run order
   in `supabase/README.md`, and note in the PR which files the owner must run.
5. Merge with a squash or a normal merge. Delete the branch after merging.
6. Commit messages: `type(scope): short summary` (`feat`, `fix`, `chore`, `docs`, `ci`), as in
   the git log now.
7. Tag after every deploy: `v0.2.0` first deploy, `v0.2.1` fixes, `v0.3.0` new fields,
   and so on. Rollback means redeploying the previous tag.

## 5. Development workflow for each task

1. Read the task row, `docs/SPEC-singgah.md` and `docs/api-contract.md`.
2. If the task is ⚠, update the spec and decision log first and wait for owner approval.
3. Create the branch from `main` (see names above).
4. Write the change in small commits. Keep the one-line "what this does" header on every file.
   UI text is Indonesian only. Unknown data shows "Belum ada info".
5. Add or update Vitest tests for pure helpers.
6. Run `npm test` and `npm run build`. CI runs both on every push and PR.
7. For database changes: run the SQL in Supabase, then repeat the add-spot, suggestion and
   verify checks from `docs/manual-test-checklist.md`.
8. Open the PR with: what changed, which SQL files to run in which order, and a test plan.
9. Merge, deploy with `npx vercel --prod`, check the console for CSP errors, tag the release.
10. Update `tasks/todo.md` and this file (mark the task done with the date).

## 6. Suggested first week

1. L1, L2, L3, L4 (cleanup and merge).
2. L5, L6, L7 (database and phone check).
3. L8, L9, L10 (deploy and tag `v0.2.0`).
4. Start U1: take it on one real ride.
