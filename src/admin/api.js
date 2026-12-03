// src/admin/api.js — satu-satunya file admin yang bicara ke Supabase (kontrak: docs/api-contract.md §8.4).
// Memakai kunci anon yang sama; hak lebih datang dari sesi login + is_admin() di RLS, bukan dari kunci.
// Klien admin ini TERPISAH dari klien publik (src/lib/supabase.js): sesi login disimpan di
// kunci localStorage sendiri, sehingga halaman publik tidak pernah ikut "login sebagai pemilik".

import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../lib/config.js';

const adminClient = (() => {
  try {
    return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { storageKey: 'singgah-admin-auth' },
    });
  } catch (err) {
    if (import.meta.env.DEV) console.error('[admin] createClient gagal — cek src/lib/config.js:', err);
    return null;
  }
})();

// Beri pesan jelas bila config.js belum diisi.
function client() {
  if (!adminClient) {
    throw new Error('SUPABASE_URL / SUPABASE_ANON_KEY belum diisi di src/lib/config.js');
  }
  return adminClient;
}

// Kolom yang boleh diubah lewat updateSpot (§8.4) — selain ini diabaikan.
const EDITABLE_FIELDS = [
  'name', 'type', 'lat', 'lng', 'water', 'hours', 'bike_parking', 'women_friendly', 'notes',
  'free_shower', 'can_sleep', 'safe_at_night', // v0.3.0
];

// Ubah / hapus baris, lalu pastikan benar-benar ada baris yang kena. RLS bisa diam-diam
// mencocokkan 0 baris (tanpa error), jadi tanpa cek ini UI akan mengira berhasil.
function assertChanged(data, what) {
  if (!data || data.length === 0) {
    throw new Error(`${what}: tidak ada baris yang berubah (izin ditolak atau data sudah tidak ada).`);
  }
}

export async function signIn(email, password) {
  const { data, error } = await client().auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.session;
}

export async function signOut() {
  const { error } = await client().auth.signOut();
  if (error) throw error;
}

export async function getSession() {
  const { data, error } = await client().auth.getSession();
  if (error) throw error;
  return data.session ?? null;
}

export async function isAdmin() {
  const { data, error } = await client().rpc('is_admin');
  if (error) throw error;
  return data === true;
}

export async function listPendingSpots() {
  const { data, error } = await client()
    .from('spots')
    .select('*')
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function approveSpot(id) {
  const { data, error } = await client()
    .from('spots')
    .update({ status: 'approved' })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  assertChanged(data, 'approveSpot');
}

// Hanya baris pending yang boleh dihapus — jangan sampai spot approved ikut terhapus.
export async function rejectSpot(id) {
  const { data, error } = await client()
    .from('spots')
    .delete()
    .eq('id', id)
    .eq('status', 'pending')
    .select('id');
  if (error) throw error;
  assertChanged(data, 'rejectSpot');
}

export async function listPendingSuggestions() {
  const { data, error } = await client()
    .from('spot_suggestions')
    .select('*, spot:spots(*)')
    .eq('status', 'pending')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

export async function applySuggestion(id, fields) {
  const { error } = await client().rpc('apply_suggestion', { suggestion_id: id, fields });
  if (error) throw error;
}

export async function dismissSuggestion(id) {
  const { data, error } = await client()
    .from('spot_suggestions')
    .update({ status: 'done', reviewed_at: new Date().toISOString() })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  assertChanged(data, 'dismissSuggestion');
}

export async function hideSpot(id) {
  const { data, error } = await client()
    .from('spots')
    .update({ status: 'hidden' })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  assertChanged(data, 'hideSpot');
}

export async function restoreSpot(id) {
  const { data, error } = await client()
    .from('spots')
    .update({ status: 'approved' })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  assertChanged(data, 'restoreSpot');
}

// Cari nama spot (approved + hidden), maks 50. Karakter % dan _ dari pengguna di-escape
// supaya dibaca sebagai huruf biasa, bukan wildcard (backslash = escape bawaan Postgres).
export async function searchSpots(query) {
  const escaped = String(query ?? '').replace(/[\\%_]/g, '\\$&');
  const { data, error } = await client()
    .from('spots')
    .select('*')
    .ilike('name', `%${escaped}%`)
    .in('status', ['approved', 'hidden'])
    .order('name')
    .limit(50);
  if (error) throw error;
  return data;
}

export async function updateSpot(id, changes) {
  const safe = {};
  for (const key of EDITABLE_FIELDS) {
    if (changes && Object.prototype.hasOwnProperty.call(changes, key) && changes[key] !== undefined) {
      safe[key] = changes[key];
    }
  }
  if (Object.keys(safe).length === 0) {
    throw new Error('updateSpot: tidak ada kolom yang boleh diubah.');
  }
  const { data, error } = await client()
    .from('spots')
    .update(safe)
    .eq('id', id)
    .select('id');
  if (error) throw error;
  assertChanged(data, 'updateSpot');
}
