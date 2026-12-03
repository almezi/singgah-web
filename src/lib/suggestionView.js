// src/lib/suggestionView.js — helper murni untuk "Sarankan perubahan": field mana yang boleh disarankan dan mana yang berubah (lane L).
// Tanpa Vue, tanpa Supabase — mudah diuji (kontrak: docs/api-contract.md §8.2).

// Satu-satunya field yang boleh disarankan pengunjung
export const SUGGEST_FIELDS = [
  'water',
  'hours',
  'bike_parking',
  'women_friendly',
  'notes',
  'free_shower', // v0.3.0
  'can_sleep',
  'safe_at_night',
];

// Nilai `warning` yang sah (v0.3.0). Hanya ada di saran, bukan kolom spots.
export const WARNING_VALUES = ['closed', 'locked_night', 'unsafe'];

// Field teks bebas: string kosong di form = "belum ada info" (null)
const TEXT_FIELDS = ['hours', 'notes'];

// changedFields(current, form) — hanya kunci SUGGEST_FIELDS yang nilainya di `form`
// berbeda dari `current`. Kunci yang tidak ada di form (atau undefined) = tidak berubah.
// `false` adalah perubahan nyata (true → false). Tidak pernah mengembalikan undefined.
export function changedFields(current, form) {
  const changes = {};
  for (const key of SUGGEST_FIELDS) {
    if (!form || form[key] === undefined) continue; // tidak ada di form = tidak berubah
    let next = form[key];
    if (TEXT_FIELDS.includes(key) && next === '') next = null; // kolom kosong bukan perubahan
    const before = current && current[key] !== undefined ? current[key] : null;
    if (next !== before) changes[key] = next;
  }
  return changes;
}
