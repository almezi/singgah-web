# Route research — Yogya → Purworejo → Kebumen (trial stretch)

*What this doc does: a desk-research trial for Phase 1 (U2) of `docs/improvement-plan.md`. It
lists the gaps along one stretch and about 10 candidate spots to check on a ride. Nothing here
is in the database. Every field that is not confirmed stays `Belum ada info`. Researched
2026-12-03.*

---

## 1. Method

1. **Route.** OSRM public router, driving profile, Malioboro (Yogya) → Kebumen town:
   **about 102 km**, via Gamping, Sentolo, Wates, Temon, Purworejo, Kutoarjo, Prembun.
   A bicycle may take the parallel Daendels coast road instead; that is not covered here.
2. **OSM places along the route.** One Overpass query with `around:` the route line: muslim
   places of worship (400 m), fuel stations (300 m), bus stations (800 m), rest areas, showers
   and toilets. Result: 127 places (88 mosques or musala, 42 of them without a name; 21 SPBU;
   15 bus stations or bus pools; 3 toilets; 0 showers; 0 rest areas).
3. **Web search** for each main candidate: facilities, hours, bike parking, women's facilities.

## 2. Findings

**Finding 1 — about 36 km of this stretch has no spots in Singgah today.** The seed script's
bounding boxes (`scripts/seed-spots.mjs`) are "Yogyakarta city" (west edge 110.24) and
"Purworejo" (south edge −7.82). The road from **Sentolo through Wates to Temon** (route km ~14
to ~50) falls between them. So Masjid Agung Kulon Progo, Terminal Wates and every Kulon Progo
mosque are missing from the live map. Fix: add a Kulon Progo bbox to the seed script, or add
the spots below by hand. Either way, the owner decides.

**Finding 2 — terminals and SPBU are not seeded at all.** The seed takes only muslim places
of worship from OSM. Terminal and SPBU are spot types in the app, but only the 11 playbook
spots use them. On this stretch OSM has 21 SPBU and 4 public terminals.

**Finding 3 — online sources rarely say anything useful.** Searches returned map and directory
pages (placedigger, Omio, Waze) that confirm a place exists and where, and almost never say
whether there is water, a shower, bike parking or a women's area. Omio lists a WC at Terminal
Wates. That is the only facility fact found. **Desk research can pick the spots and the
coordinates. Only a visit can fill in the fields.**

## 3. Candidates (in route order)

Km is distance along the route from Malioboro. "In Singgah?" means: is the place inside a
seeded bbox, so an `osm` row probably exists already.

| # | Km | Name | Type | Lat, lng (OSM) | In Singgah? | Known online | Source |
|---|---|---|---|---|---|---|---|
| 1 | 5.6 | SPBU Pertamina 44.552.07 Ambarketawang | `spbu` | −7.80288, 110.31330 | No (SPBU not seeded) | OSM tag `opening_hours=24/7` | [OSM way/321229426](https://www.openstreetmap.org/way/321229426) |
| 2 | 15.6 | SPBU Pertamina 44.556.01 Sentolo | `spbu` | −7.82601, 110.22589 | No | — | [OSM way/1307893546](https://www.openstreetmap.org/way/1307893546) |
| 3 | 27.9 | Terminal Wates | `terminal` | −7.86442, 110.15124 | No (gap) | WC listed | [OSM way/231287784](https://www.openstreetmap.org/way/231287784), [Omio](https://www.omio.com/bus-stations/indonesia/wates/wates-l87nc) |
| 4 | 28.3 | Masjid Agung Kulon Progo (Wates) | `masjid_besar` | −7.86723, 110.14836 | No (gap) | Exists, address on Jl. Kedungbuing area | [OSM way/231287783](https://www.openstreetmap.org/way/231287783), [Wikimedia photos](https://commons.wikimedia.org/wiki/File:Masjid_Agung_Wates_Kulon_Progo_07.jpg) |
| 5 | 38.6 | SPBU Pertamina, Temon | `spbu` | −7.88694, 110.06933 | No (gap) | OSM tag `opening_hours=24/7` | [OSM way/866190923](https://www.openstreetmap.org/way/866190923) |
| 6 | ~60 (≈2 km detour) | Masjid Agung Purworejo (Darul Muttaqin), Jl. Mayjen Sutoyo, by the alun-alun | `masjid_besar` | −7.71199, 110.00770 | Probably (Purworejo bbox) | Exists, by the alun-alun | [OSM node/2004808630](https://www.openstreetmap.org/node/2004808630), [placedigger](https://id.placedigger.com/masjid-agung-darul-muttaqin-purworejo261431032.html) |
| 7 | 62.6 | Terminal Purworejo | `terminal` | −7.72923, 109.96784 | No (terminal not seeded) | — | [OSM way/305696327](https://www.openstreetmap.org/way/305696327) |
| 8 | 68.8 | Masjid Jami' Al-Izhar, Kutoarjo | `masjid_besar` | −7.72038, 109.91360 | Probably | — | [OSM node/4172512708](https://www.openstreetmap.org/node/4172512708) |
| 9 | 81.4 | Masjid Kauman Prembun | `masjid_besar` | −7.72337, 109.80046 | Probably | — | [OSM way/1192550318](https://www.openstreetmap.org/way/1192550318) |
| 10 | 82.0 | Terminal Bus Prembun | `terminal` | −7.72271, 109.79362 | No | — | [OSM way/639643049](https://www.openstreetmap.org/way/639643049) |
| 11 | 95.7 | Terminal Bus Kebumen (Tipe A) | `terminal` | −7.69710, 109.67925 | No | Run as a Tipe A terminal | [OSM way/631343543](https://www.openstreetmap.org/way/631343543), [terminal site](https://sites.google.com/view/terminal-tipe-a-kebumen/profil/tugas-dan-fungsi) |
| 12 | ~101 | Masjid Agung Kebumen, Jl. Pahlawan | `masjid_besar` | −7.66876, 109.65024 | Probably (Kebumen bbox) | Exists | [OSM way/629788167](https://www.openstreetmap.org/way/629788167), [placedigger](https://id.placedigger.com/mesjid-agung-kebumen706864056.html) |

For every candidate, `water`, `hours` (except the OSM 24/7 tags), `bike_parking`,
`women_friendly` and `notes` are **`Belum ada info`**. A 24/7 SPBU tag says when fuel is sold.
It says nothing about the toilet or musala.

**Spacing:** with the gap filled, the largest stretch without a candidate is Temon (km 38.6) →
Purworejo (km ~60), about 21 km. OSM shows SPBU at km 49.9 and 57.9 that could fill it if they
turn out to have water and a musala.

## 4. Ride checklist (fill in on site)

At each candidate, write down:

- [ ] Water to wash or shower? (`Ya` / `Tidak`; shower or only a tap)
- [ ] Free, or a small fee? How much?
- [ ] Opening hours, or open all night?
- [ ] Safe place for a bike, within sight?
- [ ] Separate women's area?
- [ ] One-line note (e.g. "kamar mandi di belakang, minta izin marbot")
- [ ] Coordinates match the map pin? Correct the pin if not.

Add each confirmed spot with the app's add-spot sheet, or send the list to the agent to
prepare as playbook JSON (owner approves before any seed).

## 5. Open decisions for the owner

1. Add a Kulon Progo bbox to the seed (fills Finding 1 with ~OSM mosques), or only add the
   hand-checked spots?
2. Seed SPBU and terminals from OSM (Finding 2), or only the ones checked in person? Seeding
   them all adds many rows with every field `Belum ada info`.
3. Is the Daendels coast road the one cyclists use? If yes, research it as a second line.

---

*Sources: route from the OSRM demo server; places © OpenStreetMap contributors (ODbL); web
pages as linked. Content from web pages was summarised, not copied.*
