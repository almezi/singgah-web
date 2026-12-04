# About the project

## Inspiration

Cyclists and backpackers in Indonesia often reach the end of a long day with the same question: where can I wash, drink water, and rest for free? The usual answers are a big masjid, a musala, a bus terminal, a gas station (SPBU) or a rest area. That knowledge lives in word of mouth, scattered blog posts and WhatsApp groups. No single map shows it.

Singgah ("to stop by") is that map. It is a mobile-first web app for finding free wash and rest spots. It starts small, covering Yogya city and the Jakarta→Yogya corridor. [Add your own trip or story here. This is the part only you can write.]

## What it does

- Shows spots on a map and in a list, each tagged by type: masjid besar, musala, terminal, SPBU or rest area.
- Each spot has a detail page with water, hours, bike parking, women-friendly and notes. Unknown data shows as **"Belum ada info"**. The app never invents defaults.
- Anyone can add a spot without logging in. New spots wait as `pending` until the owner approves them.
- **"Masih ada ✓"** lets a visitor confirm a spot still exists.
- **"Sarankan perubahan"** lets visitors suggest corrections.
- The owner reviews submissions and suggestions on a private page, `/tinjau.html`.
- Dark mode, and a UI that is in Indonesian only.

## How I built it

- **Frontend:** Vue 3 + Vite in plain JavaScript, with Bootstrap 5 and Leaflet (with marker clustering) for the map.
- **Backend:** Supabase (Postgres). Row Level Security means the public can only read `approved` rows and insert `pending` ones.
- **Verification:** "Masih ada ✓" calls a `security definer` Postgres function, `bump_verified(spot_id)`. It only updates `last_verified_at` and allows one bump per spot per hour. That way no public UPDATE or DELETE policy is needed.
- **Admin:** The owner login uses its own Supabase client and session storage key, kept separate from the stateless public client.
- **Process:** I worked spec-first. I wrote the spec and plan, got them approved, and only then wrote code. A verified plain-JS prototype stayed untouched as the design reference.
- **Data:** I seeded real spots from OpenStreetMap (Overpass) plus researched playbook data.
- **Security:** I did a security review and fixed what it found. The fixes were separate clients, spam limits, column-level insert grants, CSP and other headers in `vercel.json`, and a self-hosted font.

Sorting spots by distance from the user uses the great-circle distance. For two points with latitudes $\varphi_1,\varphi_2$ and longitudes $\lambda_1,\lambda_2$, on Earth's radius $R \approx 6371\text{ km}$:

$$
d = 2R \arcsin\!\sqrt{\sin^2\!\frac{\varphi_2-\varphi_1}{2} + \cos\varphi_1\cos\varphi_2\,\sin^2\!\frac{\lambda_2-\lambda_1}{2}}
$$

(Confirm this matches the app's distance helper in `src/lib/spotView.js` before publishing.)

## Challenges

- **Open submissions without accounts.** Letting anyone add data while collecting no personal data and keeping spam out took RLS, column-level grants, rate limits and a moderation queue.
- **Two auth worlds in one app.** Visitors are anonymous and the owner is logged in. Sharing one client would have leaked sessions, so I split them.
- **Honest data.** Many spots lack hours or water info. Showing "Belum ada info" is less impressive than a guess, but it is correct.
- **Learning as I go.** I'm a beginner coder, so I kept the code explicit and simple, with a one-line header comment on every file.
- **Deployment.** The app is built and tested against a live Supabase project but not yet deployed. What's left is running the SQL and the real seed, choosing a tile provider, deploying to Vercel, and running the manual checklist on a real phone.

## What I learned

- Writing the spec first saved time. Most hard decisions were made on paper, not mid-code.
- Security belongs in the database as policies and grants. The UI is not enough.
- Small, honest scope (one region, no photos, no reviews, no offline mode) gets a useful product out sooner.
- Moderation is a product feature, not an afterthought.

## What's next

Deploy, tag `v0.2.0`, and test it on a real trip. After that, follow the post-launch roadmap in `docs/improvement-plan.md`, one owner-approved task at a time.
