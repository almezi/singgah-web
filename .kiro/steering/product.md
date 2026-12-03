# Product — Singgah

Singgah is a mobile-first web app where cyclists and backpackers in Indonesia find free wash and
rest spots: masjid besar, musala, terminal, SPBU and rest areas.

- Launch area: Yogya city and the Jakarta→Yogya corridor only.
- Open add-spot flow, no login for visitors. User submissions land `status='pending'`. Only the
  owner approves them, on `/tinjau.html` (v0.2; the Supabase dashboard is the fallback). Only
  `approved` rows are publicly readable.
- Visitors can send "Sarankan perubahan" suggestions; the owner applies or dismisses them.
- Parked on purpose: photos, visitor accounts, reviews, PWA/offline. See `docs/improvement-plan.md`
  for the post-launch roadmap (proposal).
- UI text is Indonesian only. Unknown data shows as `Belum ada info`. Never invent defaults.
- The owner is a beginner coder. Keep code explicit and simple, start each file with a one-line
  "what this does" comment, and explain in simple English.

Source of truth: `docs/SPEC-singgah.md`. Update the spec first when a decision changes, then
the docs, then code. Do not silently resolve items in `docs/decision-log.md`.

#[[file:AGENTS.md]]
