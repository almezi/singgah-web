// src/lib/supabase.js — satu pintu untuk semua panggilan Supabase.
// Klien + fungsi API beku (kontrak: docs/api-contract.md §4, OQ-2 diamended OQ-15 →
// supabase-js via npm). Lane lain TIDAK pernah mengimpor file ini langsung — mereka
// memakai state dari useSpots lewat props/events dari App.vue.

import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config';
import { SUGGEST_FIELDS } from './suggestionView';
import { getDeviceToken } from './deviceToken';

// createClient dibungkus try/catch: selama owner belum menempel URL asli di config.js,
// aplikasi tetap jalan (UI tampil normal) — panggilan database baru melempar pesan jelas.
export const supabase = (() => {
  try {
    // Klien publik TANPA sesi login: tidak menyimpan, memulihkan, atau membaca sesi apa pun.
    // Jadi pemilik yang sedang login di tinjau.html tidak membuat halaman publik berjalan
    // sebagai role `authenticated` (semua aturan tulis publik hanya untuk `anon`).
    return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  } catch (err) {
    // Jangan diam-diam: di dev tampilkan sebabnya agar salah isi config.js mudah ketemu.
    if (import.meta.env.DEV) console.error('[supabase] createClient gagal — cek src/lib/config.js:', err);
    return null;
  }
})();

function assertClient() {
  if (!supabase) {
    throw new Error('SUPABASE_URL / SUPABASE_ANON_KEY belum diisi di src/lib/config.js');
  }
}

/*
 * Kontrak kolom SPOT yang beku (docs/api-contract.md §5) — jangan ubah nama maupun daftar:
 * id, name, type, lat, lng, water, hours, bike_parking, women_friendly,
 * free_shower, can_sleep, safe_at_night (v0.3.0),
 * notes, status, source, last_verified_at, created_at
 */

// isUnknown(value) pindah ke src/lib/spotView.js (2026-11-15, review: ini helper
// tampilan, bukan urusan database) — impor dari situ bila diperlukan.

// loadApprovedSpots() — baca SEMUA spot approved; RLS membatasi baris di sisi database.
// PostgREST membatasi ±1000 baris per permintaan secara bawaan, jadi kita ambil
// halaman demi halaman (range) sampai habis.
export async function loadApprovedSpots() {
  assertClient();
  const PAGE = 1000;
  const all = [];
  let from = 0;
  for (;;) {
    const { data, error } = await supabase
      .from('spots')
      .select('*')
      .eq('status', 'approved')
      .order('id') // urutan tetap antar halaman — tanpa ini baris bisa dobel/hilang
      .range(from, from + PAGE - 1);
    if (error) throw error;
    all.push(...data);
    if (data.length < PAGE) return all; // halaman terakhir yang tidak penuh = selesai
    from += PAGE;
  }
}

// insertPendingSpot(payload) — spot baru; RLS memaksa status='pending', source='user'.
// PENTING — TANPA .select(): meminta balikan baris (return=representation) membuat
// PostgREST membaca ulang baris baru lewat SELECT policy (hanya 'approved'), dan baris
// pending tentu tak terlihat oleh anon → seluruh insert ditolak (42501). Pola yang
// benar: kirim minimal (return=minimal), lalu bangun baris lokal untuk 'Tinjauan saya'.
// id lokal dibuat di sini hanya untuk kunci tampilan — bukan id database.
// localId() — kunci tampilan lokal. crypto.randomUUID hanya ada di HTTPS/localhost; di
// http://192.168.x.x (tes di ponsel) ia undefined, jadi ada cadangan.
function localId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'local-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

export async function insertPendingSpot(payload) {
  assertClient();
  const row = { ...payload, status: 'pending', source: 'user', last_verified_at: null };
  // id dibuat SEBELUM insert: kalau ada yang melempar, itu terjadi sebelum database
  // menulis — sehingga "Gagal mengirim" tidak pernah muncul untuk insert yang sebenarnya
  // berhasil (yang memancing kirim ulang dan baris pending ganda).
  const id = localId();
  const { error } = await supabase.from('spots').insert(row);
  if (error) throw error;
  return { ...row, id };
}

// insertSuggestion(spotId, changes) — "Sarankan perubahan": satu baris ke spot_suggestions.
// `changes` boleh berisi SUGGEST_FIELDS, `warning` (closed/locked_night/unsafe), `gone` (boolean), `comment` (teks, maks 300).
// Ditolak SEBELUM panggilan jaringan bila tidak ada field dan `gone` bukan true.
// PENTING — TANPA .select(): sama seperti insertPendingSpot, anon tidak punya SELECT policy
// di tabel ini, jadi meminta balikan baris akan membuat seluruh insert ditolak (42501).
const SUGGESTION_KEYS = [...SUGGEST_FIELDS, 'gone', 'comment', 'warning'];

export async function insertSuggestion(spotId, changes) {
  const input = changes || {};
  const hasField =
    SUGGEST_FIELDS.some((key) => input[key] !== undefined) || input.warning !== undefined;
  if (!hasField && input.gone !== true) {
    throw new Error('Tidak ada perubahan untuk dikirim.');
  }
  assertClient();
  const row = { spot_id: spotId };
  for (const key of SUGGESTION_KEYS) {
    if (input[key] !== undefined) row[key] = input[key]; // hanya kunci yang diizinkan
  }
  const { error } = await supabase.from('spot_suggestions').insert(row);
  if (error) throw error;
}

// bumpVerified(spotId) — "Masih ada ✓": lewat fungsi Postgres bump_verified
// (security definer, batas 1 bump per spot per jam — keputusan G3, 2026-11-09)
// v0.5.0: ikut mengirim token acak perangkat → batas 1×/jam berlaku per perangkat per spot
export async function bumpVerified(spotId) {
  assertClient();
  const { data, error } = await supabase.rpc('bump_verified', {
    spot_id: spotId,
    device_token: getDeviceToken(),
  });
  if (error) throw error;
  return data;
}

// loadConfirmationCounts() — { spotId: jumlah perangkat berbeda yang pernah konfirmasi }.
// Hanya tampilan tambahan: gagal (mis. SQL v0.5.0 belum dijalankan) → {} dan app tetap jalan.
export async function loadConfirmationCounts() {
  if (!supabase) return {};
  try {
    const { data, error } = await supabase.rpc('confirmation_counts');
    if (error || !Array.isArray(data)) return {};
    return Object.fromEntries(data.map((row) => [row.spot_id, row.devices]));
  } catch {
    return {};
  }
}
