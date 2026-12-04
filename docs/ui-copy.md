# UI copy catalog — Singgah

*What this doc does: the single place to check every word a user sees. UI text is **Indonesian
only**. Sources: `SPEC-singgah.md`, `PROTOTYPE-PROMPT-singgah.md`, `MOCKUP-PROMPT-singgah.md`,
and the approved `design/singgah-mockup-board.html` (12 frames).*

> **v0.2 note.** Section 7 (suggest-a-change sheet and the owner review page `/tinjau.html`) is
> **v0.2, not in the v0.1 MVP**.

**Rule:** zero English words visible in the UI. The only allowed exception is the mandatory OSM
attribution line `© OpenStreetMap contributors`. Code comments stay in simple English.

---

## 1. The non-negotiable string

| Context | Exact text |
|---|---|
| Any unknown / missing value | **`Belum ada info`** |

Capital `B`, exactly as above. SPEC prose sometimes writes `belum ada info` lowercase, but the
approved board and both UI prompts use the capitalized form — the UI uses **`Belum ada info`**.
Never replace it with a guess, a dash, `–`, `N/A`, `Tidak diketahui`, or an empty space.

Related honesty strings:

| Context | Exact text |
|---|---|
| Never verified | `Belum diverifikasi` |
| Verified some time ago | `Diverifikasi 3 hari lalu` / `Diverifikasi …` |
| Recently verified pill | `✓ 2 jam lalu` |
| v0.3.0 confirmed today | `Dikonfirmasi hari ini` |
| v0.3.0 confirmed N days ago | `Dikonfirmasi 3 hari lalu` |
| v0.3.0 new rows | `Mandi gratis` · `Boleh tidur` · `Aman malam` (values `Ya` / `Tidak` / `Belum ada info`) |
| v0.3.0 filter chips | `Mandi gratis` · `Boleh tidur` · `Aman malam` |
| v0.3.0 warning select label | `Peringatan` (options: `Tutup` · `Terkunci malam hari` · `Tidak aman`; default `Tidak ada peringatan`) |

## 1b. v0.4.0 strings (OQ-23)

| Element | Text |
|---|---|
| Start panel title | `Butuh apa sekarang?` |
| Buttons | `Mandi` · `Tidur` · `Salat` · `Air` |
| Locating | `Mencari lokasi…` |
| No match | `Belum ada spot yang cocok di sekitar sini.` |
| No location, matches unsorted | `Lokasi belum tersedia, daftar tidak diurutkan dari jarak.` |
| Add route button | `Muat rute GPX` |
| Clear route | `Hapus rute` |
| Bad file | `Berkas GPX tidak bisa dibaca.` |
| File too big | `Berkas terlalu besar (maksimal 5 MB).` |
| Route list title | `50 km berikutnya` |
| Route list row | `12 km di depan` |
| No location note | `Dihitung dari awal rute karena lokasi belum tersedia.` |
| Nothing ahead | `Tidak ada spot di jalur 50 km ke depan.` |
| Hint for dimmed pins (under the route title) | `Pin pudar = lebih dari 3 km dari rute` |

## 1c. v0.5.0 string (OQ-24)

| Element | Text |
|---|---|
| Devices that confirmed (detail view, shown only when N > 0) | `Dikonfirmasi 3 pengendara` |

## 2. Screen-by-screen catalog

### Home / list
| Element | Text |
|---|---|
| Search placeholder | `Cari masjid, musala, SPBU…` (see Conflicts §4) |
| Bottom sheet title | `Terdekat dari saya` |
| Filter chips | `Semua` · `Masjid` · `Masjid Besar` · `Musala` · `Terminal` · `SPBU` · `Rest Area` |
| Add FAB | `+ Tambah` |
| Type badges | `Masjid Besar` · `Musala` · `Terminal` · `SPBU` · `Rest Area` |
| Distance | `1,2 km` (Indonesian decimal comma) |
| User's own pending section | `Tinjauan saya` |
| Pending badge | `Menunggu tinjauan` |

### Detail card
| Element | Text |
|---|---|
| Attribute labels | `Air` · `Jam` · `Parkir sepeda` · `Ramah perempuan` · `Catatan` |
| Verify button | `Masih ada ✓` |
| Route button | `Rute` |
| Back button | icon only (`bi-arrow-left`) |
| Etiquette note example | `Izin dulu ke marbot kalau mau tidur` |
| Yes / No | `Ya` · `Tidak` |

### Add-spot flow
| Element | Text |
|---|---|
| Step 1 banner | `Ketuk peta untuk menaruh pin` |
| Step 1 confirm | `Pin di titik ini?` |
| Continue | `Lanjut` / `Lanjut isi info` (see Conflicts §4) |
| Cancel | `Batal` |
| Field: name | `Nama spot` · `Nama spot · wajib` |
| Field: type | `Jenis` |
| Field: water | `Air` |
| Field: hours | `Jam buka` (placeholder `24 jam`) |
| Field: bike | `Parkir sepeda` |
| Field: women | `Ramah perempuan` (3-state `Ya` / `Tidak` / `Belum ada info`) |
| Field: notes | `Catatan` |
| Submit | `Kirim untuk ditinjau` |
| Reassurance line | `Spot baru diperiksa dulu sebelum tampil di peta.` |

### Success, toasts, attribution
| Element | Text |
|---|---|
| Success heading | `Terima kasih!` / `Terima kasih! 🙏` |
| Success body | `Spot kamu menunggu persetujuan.` (see Conflicts §4) |
| Back to map | `Kembali ke peta` |
| Verify toast | `Terima kasih! Verifikasi tercatat.` |
| Verify toast, already confirmed in the last hour | `Spot ini sudah dikonfirmasi dalam 1 jam terakhir. Terima kasih!` |
| Verify toast, real failure | `Gagal menyimpan verifikasi. Coba lagi nanti.` |
| Geolocate failure toast | `Lokasi tidak tersedia.` |
| Map attribution | `© OpenStreetMap contributors` (mandatory, the only English exception) |

## 3. Value labels (from `data/playbook-spots.json` values)

| `water` value | Detail label | Form option label (prototype prompt) |
|---|---|---|
| `kran_mandi` | `Kran mandi` | `Kran mandi terang` |
| `wudhu_only` | `Wudhu saja` | `Hanya air wudhu` |
| `air_isi` | `Air isi` | `Air isi ulang` |
| `tidak_ada` | `Tidak ada` | `Tidak ada air` |
| `null` | `Belum ada info` | `Belum tahu` |

`hours` examples: `24 jam`, `04.00–21.00`. A missing `hours` shows `Belum ada info`.

## 4. Conflicts to confirm (OQ-8 in `docs/decision-log.md`)

The three source documents disagree on these. **The approved board wins until the owner decides.**
Do not mix variants inside one screen.

| Item | `MOCKUP-PROMPT-singgah.md` | `PROTOTYPE-PROMPT-singgah.md` / board |
|---|---|---|
| Search placeholder | `Cari spot…` | `Cari masjid, musala, SPBU…` |
| Filter chip for mosques | `Masjid Besar` | `Masjid` |
| Continue button | `Lanjut` | `Lanjut isi info` |
| Success heading | `Terima kasih! 🙏` | `Terima kasih!` |
| Success body | `Spot kamu menunggu persetujuan.` | `Spot kamu sedang ditinjau. Kalau disetujui, langsung muncul di peta.` |
| Water labels | short (`Wudhu saja`) | longer form options (`Hanya air wudhu`) |

Also: the mockup prompt asks for a "Carto Voyager vibe" map while SPEC Open Question 3 says
default OSM tiles for MVP — see OQ-3.

## 5. Words that must NEVER appear in the UI

`Login` · `Sign up` · `Daftar` (as an account action — `Daftar` as a screen caption on the design
board is internal chrome, not app UI) · `Review` · `Rating` · `Foto` · `Upload` · `Email` ·
`Password` · `Akun` · `Profil` · `N/A` · `Unknown` · `Tidak diketahui` · `Submit` · `Search` ·
`Map` · `Close` · `Cancel` · `Loading...` · any English error message.

**v0.2 exception:** the owner review page (`/tinjau.html`, never linked from the public app) is
allowed to say `Email` (the login field label). The public app still must not. The owner page
uses `Kata sandi`, never `Password`.

Also never: a guessed value where data is missing, or any wording that scolds the user about
pending review. The pending state is gentle: `Spot baru diperiksa dulu sebelum tampil di peta.`

## 6. How to check (before every deploy)

1. Open every one of the 6 screens on a phone viewport and read every visible word aloud.
2. Search the code for the forbidden words in §5.
3. Confirm `Belum ada info` appears at least once (the SPBU Kaliurang / SPBU Rest Area example).
4. Confirm the `© OpenStreetMap contributors` attribution is present.
5. Record the result in `docs/manual-test-checklist.md`.

## 7. v0.2 strings (not in the v0.1 MVP)

### 7.1 Public app: suggest a change
| Element | Text |
|---|---|
| Button on the detail card (below `Masih ada ✓`) | `Sarankan perubahan` |
| Sheet title | `Sarankan perubahan` |
| Field labels | `Air` · `Jam buka` · `Parkir sepeda` · `Ramah perempuan` (`Ya` / `Tidak`) · `Catatan` |
| Closed checkbox | `Spot ini sudah tidak ada` |
| Optional explanation (max 300 characters) | `Keterangan` |
| Submit | `Kirim saran` |
| Submit while sending | `Mengirim…` |
| Note under submit | `Saran diperiksa dulu sebelum mengubah spot.` |
| Success | `Terima kasih! Saranmu akan ditinjau dulu.` |

`Kirim saran` stays disabled until a field differs from the current value or `Spot ini sudah
tidak ada` is ticked.

### 7.2 Owner review page (`/tinjau.html`)
| Element | Text |
|---|---|
| Workspace context | `Panel pemilik` |
| Login heading | `Masuk pemilik` |
| Login context | `Masuk untuk meninjau spot dan saran sebelum perubahan tampil di peta.` |
| Login labels | `Email` · `Kata sandi` |
| Login button | `Masuk` (while working: `Memproses…`) |
| Wrong email or password | `Email atau kata sandi salah.` |
| Network or other login failure | `Tidak bisa masuk sekarang. Periksa koneksi lalu coba lagi.` |
| Signed in but not an owner | no spot or suggestion data is shown (the page gates on `isAdmin()`) |
| Sign out | `Keluar` |
| Tab names | `Spot baru` · `Saran perubahan` · `Semua spot` |
| Retry | `Coba lagi` |
| Loading and search | `Memeriksa akses…` · `Memuat spot baru…` · `Memuat saran…` · `Mencari…` |
| `Spot baru` context | `Periksa lokasi dan informasi kiriman sebelum spot tampil di peta.` |
| `Saran perubahan` context | `Bandingkan informasi saat ini dengan saran pengunjung sebelum menerapkannya.` |
| Suggestion comparison | `Saat ini` · `Saran` |
| `Semua spot` context | `Cari spot untuk memperbarui informasi, menyembunyikan, atau memulihkannya.` |
| Selected search result | `Dipilih` |
| No selected search result | `Pilih spot dari hasil pencarian untuk mengubah informasinya.` |

| Tab / context | Buttons and labels |
|---|---|
| `Spot baru` | `Setujui` · `Tolak` · `Simpan` · confirm text `Tolak dan hapus spot ini? Tindakan ini tidak bisa dibatalkan.` |
| `Saran perubahan` | `Terapkan` · `Abaikan` · `Sembunyikan spot` |
| `Semua spot` | search box · `Simpan` · `Sembunyikan spot` · `Pulihkan` |
| Closed-spot warning (suggestion with `gone`) | `Ada yang melaporkan spot ini sudah tidak ada` |
| Edit form labels | `Nama` · `Jenis` · `Air` · `Lintang (lat)` · `Bujur (lng)` · `Jam buka` · `Catatan` |

Error messages on the review page: `Nama wajib diisi.` · `Pilih jenis spot.` ·
`Lintang (lat) harus angka antara -90 dan 90.` · `Bujur (lng) harus angka antara -180 dan 180.` ·
`Gagal menyimpan: …` · `Gagal menyetujui: …` · `Gagal menolak: …` ·
`Terjadi kesalahan. Coba lagi.` The `Saran perubahan` and `Semua spot` tabs may add more
messages; any new string is added here first (every UI string is listed once).

## 8. Related docs

- `docs/design-system.md` — where the strings sit visually
- `docs/data-model.md` — the values behind the labels
- `docs/decision-log.md` — OQ-8
