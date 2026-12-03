<script setup>
// src/admin/AllSpotsTab.vue — tab 'Semua spot': cari spot, ubah datanya, sembunyikan atau pulihkan.
import { ref, onBeforeUnmount } from 'vue';
import { searchSpots, updateSpot, hideSpot, restoreSpot } from './api.js';
import { SPOT_TYPES, TRUST_FIELDS, WATER_LABELS, UNKNOWN_LABEL } from '../lib/spotView.js';

const MIN_CHARS = 2;
const DEBOUNCE_MS = 300;

// ---- Pencarian ----
const queryText = ref('');
const results = ref([]);
const searchState = ref('idle'); // idle | loading | done | error
let lastQuery = ''; // kata kunci terakhir yang dicari (dipakai untuk menyegarkan baris)
let searchSeq = 0; // nomor pencarian; hanya yang terbaru boleh menampilkan hasil
let debounceTimer = null;

onBeforeUnmount(() => clearTimeout(debounceTimer));

// Dipanggil tiap ketikan; menunggu 300 ms setelah ketikan terakhir
function onQueryInput() {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(runSearch, DEBOUNCE_MS);
}

async function runSearch() {
  const q = queryText.value.trim();
  searchSeq += 1;
  const mySeq = searchSeq;
  if (q.length < MIN_CHARS) {
    results.value = [];
    searchState.value = 'idle';
    return;
  }
  lastQuery = q;
  searchState.value = 'loading';
  try {
    const rows = await searchSpots(q);
    if (mySeq !== searchSeq) return; // jawaban lama, abaikan
    results.value = rows.slice(0, 50);
    searchState.value = 'done';
  } catch (err) {
    if (mySeq !== searchSeq) return;
    results.value = [];
    searchState.value = 'error';
  }
}

// ---- Form ubah ----
const selected = ref(null); // baris spot yang sedang dibuka
const form = ref(null);
const busy = ref(false);
const confirmingHide = ref(false);
const successMsg = ref('');
const actionError = ref('');

const typeOptions = Object.entries(SPOT_TYPES).map(([value, t]) => ({ value, label: t.label }));
const waterOptions = Object.entries(WATER_LABELS).map(([value, label]) => ({ value, label }));

// true / false / null → 'true' / 'false' / '' (nilai select berupa teks)
function triToString(v) {
  return v === true ? 'true' : v === false ? 'false' : '';
}

// Ubah nilai spot menjadi isi form (semua berupa teks/boolean sederhana)
function formFromSpot(spot) {
  let women = '';
  if (spot.women_friendly === true) women = 'true';
  if (spot.women_friendly === false) women = 'false';
  return {
    name: spot.name || '',
    type: spot.type || '',
    water: spot.water || '',
    hours: spot.hours || '',
    bike_parking: spot.bike_parking === true,
    women_friendly: women,
    free_shower: triToString(spot.free_shower), // v0.3.0
    can_sleep: triToString(spot.can_sleep),
    safe_at_night: triToString(spot.safe_at_night),
    notes: spot.notes || '',
    lat: String(spot.lat ?? ''),
    lng: String(spot.lng ?? ''),
  };
}

function openSpot(spot) {
  selected.value = spot;
  form.value = formFromSpot(spot);
  confirmingHide.value = false;
  successMsg.value = '';
  actionError.value = '';
}

function closeForm() {
  selected.value = null;
  form.value = null;
  confirmingHide.value = false;
  successMsg.value = '';
  actionError.value = '';
}

// 'true' / 'false' / '' → true / false / null
function stringToTri(s) {
  return s === 'true' ? true : s === 'false' ? false : null;
}

// Teks kosong menjadi null (tidak pernah dikarang)
function textOrNull(value) {
  const t = String(value).trim();
  return t === '' ? null : t;
}

// Ubah isi form menjadi nilai yang siap disimpan; { error } bila tidak valid
function readForm() {
  const f = form.value;
  const name = f.name.trim();
  if (name === '') return { error: 'Nama spot wajib diisi.' };
  if (!SPOT_TYPES[f.type]) return { error: 'Pilih jenis spot.' };
  const lat = Number(f.lat);
  const lng = Number(f.lng);
  if (f.lat.trim() === '' || !Number.isFinite(lat) || lat < -90 || lat > 90) {
    return { error: 'Lintang (lat) harus angka antara -90 dan 90.' };
  }
  if (f.lng.trim() === '' || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    return { error: 'Bujur (lng) harus angka antara -180 dan 180.' };
  }
  let women = null;
  if (f.women_friendly === 'true') women = true;
  if (f.women_friendly === 'false') women = false;
  return {
    values: {
      name,
      type: f.type,
      lat,
      lng,
      water: f.water === '' ? null : f.water,
      hours: textOrNull(f.hours),
      bike_parking: f.bike_parking,
      women_friendly: women,
      free_shower: stringToTri(f.free_shower),
      can_sleep: stringToTri(f.can_sleep),
      safe_at_night: stringToTri(f.safe_at_night),
      notes: textOrNull(f.notes),
    },
  };
}

// Hanya kolom yang berbeda dari data spot saat ini
function onlyChanged(values, spot) {
  const changes = {};
  for (const key of Object.keys(values)) {
    const before = spot[key] === undefined ? null : spot[key];
    if (values[key] !== before) changes[key] = values[key];
  }
  return changes;
}

// Segarkan baris setelah aksi: cari ulang, lalu ganti baris itu. Bila gagal, pakai data lokal.
async function refreshRow(id, localPatch) {
  let fresh = null;
  if (lastQuery.length >= MIN_CHARS) {
    try {
      searchSeq += 1;
      const mySeq = searchSeq;
      const rows = await searchSpots(lastQuery);
      if (mySeq === searchSeq) {
        results.value = rows.slice(0, 50);
        searchState.value = 'done';
        fresh = rows.find((r) => r.id === id) || null;
      }
    } catch (err) {
      fresh = null; // aksi sudah berhasil; daftar hanya belum tersegarkan
    }
  }
  const current = fresh || { ...selected.value, ...localPatch };
  if (!fresh) {
    results.value = results.value.map((r) => (r.id === id ? current : r));
  }
  selected.value = current;
  form.value = formFromSpot(current);
}

async function save() {
  successMsg.value = '';
  actionError.value = '';
  const parsed = readForm();
  if (parsed.error) {
    actionError.value = parsed.error;
    return;
  }
  const changes = onlyChanged(parsed.values, selected.value);
  if (Object.keys(changes).length === 0) {
    actionError.value = 'Belum ada yang diubah.';
    return;
  }
  busy.value = true;
  try {
    await updateSpot(selected.value.id, changes);
    await refreshRow(selected.value.id, changes);
    successMsg.value = 'Perubahan tersimpan.';
  } catch (err) {
    actionError.value = 'Gagal menyimpan. Coba lagi.';
  } finally {
    busy.value = false;
  }
}

async function confirmHide() {
  successMsg.value = '';
  actionError.value = '';
  busy.value = true;
  try {
    await hideSpot(selected.value.id);
    confirmingHide.value = false;
    await refreshRow(selected.value.id, { status: 'hidden' });
    successMsg.value = 'Spot disembunyikan.';
  } catch (err) {
    actionError.value = 'Gagal menyembunyikan. Coba lagi.';
  } finally {
    busy.value = false;
  }
}

async function restore() {
  successMsg.value = '';
  actionError.value = '';
  busy.value = true;
  try {
    await restoreSpot(selected.value.id);
    await refreshRow(selected.value.id, { status: 'approved' });
    successMsg.value = 'Spot dipulihkan.';
  } catch (err) {
    actionError.value = 'Gagal memulihkan. Coba lagi.';
  } finally {
    busy.value = false;
  }
}

function typeLabel(type) {
  return SPOT_TYPES[type] ? SPOT_TYPES[type].label : UNKNOWN_LABEL;
}
</script>

<template>
  <section aria-labelledby="all-spots-heading">
    <div class="admin-section-heading">
      <h2 id="all-spots-heading">Semua spot</h2>
      <p>Cari spot untuk memperbarui informasi, menyembunyikan, atau memulihkannya.</p>
    </div>

    <div class="admin-spots-layout">
      <aside class="admin-search-panel" aria-label="Pencarian spot">
        <label for="all-spots-search" class="form-label">Cari spot</label>
        <input
          id="all-spots-search"
          v-model="queryText"
          type="search"
          class="form-control"
          placeholder="Ketik minimal 2 huruf nama spot"
          autocomplete="off"
          @input="onQueryInput"
        />

        <div class="admin-search-status" aria-live="polite">
          <p v-if="searchState === 'idle'" class="mb-0">Ketik minimal 2 huruf untuk mencari.</p>
          <p v-else-if="searchState === 'loading'" class="mb-0">
            <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
            Mencari…
          </p>
          <div v-else-if="searchState === 'error'" class="alert alert-danger mb-0" role="alert">
            Gagal mencari spot. Coba lagi.
          </div>
          <p v-else-if="results.length === 0" class="mb-0">Tidak ada spot yang cocok.</p>
        </div>

        <ul v-if="results.length > 0" class="admin-results">
          <li v-for="spot in results" :key="spot.id" class="admin-result">
            <button
              type="button"
              class="admin-result__button"
              :aria-pressed="Boolean(selected && selected.id === spot.id)"
              @click="openSpot(spot)"
            >
              <span class="admin-result__name">{{ spot.name }}</span>
              <span
                v-if="selected && selected.id === spot.id"
                class="admin-result__selected"
              >
                <i class="bi bi-check-circle-fill" aria-hidden="true"></i>
                Dipilih
              </span>
              <span class="admin-result__badges">
                <span class="badge text-bg-secondary">{{ typeLabel(spot.type) }}</span>
                <span v-if="spot.status === 'hidden'" class="badge text-bg-warning">
                  Disembunyikan
                </span>
              </span>
            </button>
          </li>
        </ul>
      </aside>

      <form
        v-if="selected && form"
        class="admin-editor"
        novalidate
        @submit.prevent="save"
      >
        <div class="admin-editor__header">
          <h3>Ubah spot</h3>
          <span v-if="selected.status === 'hidden'" class="badge text-bg-warning">
            Disembunyikan
          </span>
          <button type="button" class="btn-close" aria-label="Tutup form" @click="closeForm"></button>
        </div>

        <div class="admin-editor__body">
          <div class="admin-form-grid">
            <div class="admin-field">
              <label for="edit-name" class="form-label">Nama</label>
              <input id="edit-name" v-model="form.name" type="text" class="form-control" :disabled="busy" />
            </div>

            <div class="admin-form-grid admin-form-grid--two">
              <div class="admin-field">
                <label for="edit-type" class="form-label">Jenis</label>
                <select id="edit-type" v-model="form.type" class="form-select" :disabled="busy">
                  <option v-for="t in typeOptions" :key="t.value" :value="t.value">{{ t.label }}</option>
                </select>
              </div>

              <div class="admin-field">
                <label for="edit-water" class="form-label">Air</label>
                <select id="edit-water" v-model="form.water" class="form-select" :disabled="busy">
                  <option value="">{{ UNKNOWN_LABEL }}</option>
                  <option v-for="w in waterOptions" :key="w.value" :value="w.value">{{ w.label }}</option>
                </select>
              </div>
            </div>

            <div class="admin-field">
              <label for="edit-hours" class="form-label">Jam buka</label>
              <input
                id="edit-hours"
                v-model="form.hours"
                type="text"
                class="form-control"
                :placeholder="UNKNOWN_LABEL"
                :disabled="busy"
              />
            </div>

            <div class="admin-form-grid admin-form-grid--two">
              <div class="admin-field admin-switch-field">
                <div class="form-check">
                  <input
                    id="edit-bike"
                    v-model="form.bike_parking"
                    type="checkbox"
                    class="form-check-input"
                    :disabled="busy"
                  />
                  <label for="edit-bike" class="form-check-label">Ada parkir sepeda</label>
                </div>
              </div>

              <div class="admin-field">
                <label for="edit-women" class="form-label">Ramah perempuan</label>
                <select id="edit-women" v-model="form.women_friendly" class="form-select" :disabled="busy">
                  <option value="">{{ UNKNOWN_LABEL }}</option>
                  <option value="true">Ya</option>
                  <option value="false">Tidak</option>
                </select>
              </div>
            </div>

            <div class="admin-form-grid admin-form-grid--trust">
              <div v-for="f in TRUST_FIELDS" :key="f.key" class="admin-field">
                <label :for="'edit-' + f.key" class="form-label">{{ f.label }}</label>
                <select :id="'edit-' + f.key" v-model="form[f.key]" class="form-select" :disabled="busy">
                  <option value="">{{ UNKNOWN_LABEL }}</option>
                  <option value="true">Ya</option>
                  <option value="false">Tidak</option>
                </select>
              </div>
            </div>

            <div class="admin-field">
              <label for="edit-notes" class="form-label">Catatan</label>
              <textarea
                id="edit-notes"
                v-model="form.notes"
                class="form-control"
                rows="3"
                :placeholder="UNKNOWN_LABEL"
                :disabled="busy"
              ></textarea>
            </div>

            <div class="admin-form-grid admin-form-grid--two">
              <div class="admin-field">
                <label for="edit-lat" class="form-label">Lintang (lat)</label>
                <input
                  id="edit-lat"
                  v-model="form.lat"
                  type="text"
                  inputmode="decimal"
                  class="form-control"
                  :disabled="busy"
                />
              </div>
              <div class="admin-field">
                <label for="edit-lng" class="form-label">Bujur (lng)</label>
                <input
                  id="edit-lng"
                  v-model="form.lng"
                  type="text"
                  inputmode="decimal"
                  class="form-control"
                  :disabled="busy"
                />
              </div>
            </div>
          </div>

          <div class="admin-status-stack" aria-live="polite">
            <div v-if="actionError" class="alert alert-danger" role="alert">{{ actionError }}</div>
            <div v-if="successMsg" class="alert alert-success" role="status">{{ successMsg }}</div>
          </div>

          <div v-if="confirmingHide" class="alert alert-warning admin-confirm mb-0" role="alert">
            <p class="mb-2">Sembunyikan spot ini dari publik? Spot bisa dipulihkan kapan saja.</p>
            <div class="admin-confirm__actions">
              <button type="button" class="btn btn-danger" :disabled="busy" @click="confirmHide">
                Ya, sembunyikan
              </button>
              <button
                type="button"
                class="btn btn-outline-secondary"
                :disabled="busy"
                @click="confirmingHide = false"
              >
                Batal
              </button>
            </div>
          </div>

          <div class="admin-actions">
            <button type="submit" class="btn btn-primary" :disabled="busy">
              {{ busy ? 'Menyimpan…' : 'Simpan' }}
            </button>

            <button
              v-if="selected.status === 'approved' && !confirmingHide"
              type="button"
              class="btn btn-outline-danger"
              :disabled="busy"
              @click="confirmingHide = true"
            >
              Sembunyikan
            </button>

            <button
              v-if="selected.status === 'hidden'"
              type="button"
              class="btn btn-outline-success"
              :disabled="busy"
              @click="restore"
            >
              Pulihkan
            </button>
          </div>
        </div>
      </form>

      <div v-else class="admin-editor-placeholder">
        <div>
          <i class="bi bi-pencil-square admin-state__icon" aria-hidden="true"></i>
          Pilih spot dari hasil pencarian untuk mengubah informasinya.
        </div>
      </div>
    </div>
  </section>
</template>
