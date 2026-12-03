# Plan v0.5.0 — Trust and less owner work (PROPOSAL, not approved)

*What this does: assesses T1–T3 from `docs/improvement-plan.md` Phase 4 and proposes a safer shape. Nothing is built. Needs a schema change, an auth change and a decision-log entry, all of which need owner approval.*

## Assessment

1. **A device token is not an identity.** The token lives in `localStorage` and is sent by the browser. Anyone can clear storage, or call the Supabase API with random tokens, and look like many devices. "N confirmations from different devices" therefore stops honest duplicates but not one determined person. It cannot be a security control.
2. **Pending spots cannot be confirmed by the public.** RLS only lets visitors read `approved` rows. Suggestions are never public. So "matching confirmations auto-approve a spot" has nothing to confirm. The only matching signal available is several devices sending the same suggestion.
3. **Auto-approval is instant-publish.** `AGENTS.md` says to ask before enabling it, and the product rule is that only the owner approves. It also makes spam profitable: 3 forged tokens would publish a fake spot or rewrite a real one.
4. **The real bottleneck is one reviewer.** The safest way to cut owner work is more trusted reviewers (T3), which uses accounts that cannot be forged.

## Proposal (smallest safe version)

| Part | What | Risk | Schema / auth change |
|---|---|---|---|
| A. Device token for confirmations (T2) | Random token in `localStorage`. `bump_verified` also records `(spot_id, token, at)`. One token cannot confirm the same spot twice an hour. The detail view can say `Dikonfirmasi N pengendara`. This is a display signal only, no auto-approval. | Low | Yes: new table `spot_confirmations`, and a changed function |
| B. Trusted reviewers (T3) | Owner creates 2 or 3 Supabase accounts and adds their ids to `admins`. They use `/tinjau.html`. | Low if the owner picks people they know | No schema change. Only rows in `admins`. Needs the owner's decision |
| C. Auto-apply (T1), optional and only if wanted | Only for **suggestions** (never new spots, never `gone`, `warning`, hide, `notes`, `hours`). Only the boolean fields. Applied when N distinct tokens send the same value for the same spot. Logged, with an owner "Batalkan" undo on `/tinjau.html`. | Medium: forgeable, see point 1 | Yes: new table `suggestion_votes` or counters, and a function |

Recommended: do A and B. Do not do C until the owner has real traffic and has seen spam attempts. If C is wanted anyway, N should be at least 3 and the owner should know it is forgeable.

## Decisions the owner must make (T1 asks the owner to write the number)

1. Approve the schema change for A (`spot_confirmations`)?
2. Which reviewers go into `admins` (B)? This is an auth change.
3. Auto-approval (C): yes or no. If yes: which fields, what number N, and is "forgeable by a determined person" acceptable?
4. Should new spots ever be auto-approved? Recommendation: no.

## Order of work (after approval)

1. Spec first: `SPEC-singgah.md` v0.5.0 section, `data-model.md`, `api-contract.md`, decision log (new OQ with the owner's number and reason).
2. A: `supabase/confirmations.sql` (new table, no anon select, spam cap, updated `bump_verified`), token helper in `src/lib`, tests, detail text.
3. B: no code; add reviewer rows to `admins`, update `docs/owner-guide.md`.
4. C only if approved: counters, function, owner undo, tests.
5. `npm test`, `npm run build`, manual checklist, PR, tag `v0.5.0` after deploy.
