<script setup>
// src/admin/AllSpotsTab.vue — tab 'Semua spot': cari spot, ubah datanya, sembunyikan atau pulihkan.
import { ref, onBeforeUnmount } from 'vue';
import { searchSpots, updateSpot, hideSpot, restoreSpot } from './api.js';
import { SPOT_TYPES, WATER_LABELS, UNKNOWN_LABEL } from '../lib/spotView.js';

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
  <div id="all-spots-tab">
    <label for="all-spots-search" class="form-label fw-semibold">Cari spot</label>
    <input
      id="all-spots-search"
      v-model="queryText"
      type="search"
      class="form-control mb-3"
      placeholder="Ketik minimal 2 huruf nama spot"
      autocomplete="off"
      @input="onQueryInput"
    />

    <div aria-live="polite">
      <p v-if="searchState === 'idle'" class="text-body-secondary">
        Ketik minimal 2 huruf untuk mencari.
      </p>
      <p v-else-if="searchState === 'loading'" class="text-body-secondary">Mencari…</p>
      <div v-else-if="searchState === 'error'" class="alert alert-danger" role="alert">
        Gagal mencari spot. Coba lagi.
      </div>
      <p v-else-if="results.length === 0" class="text-body-secondary">Tidak ada spot yang cocok.</p>
    </div>

    <ul v-if="results.length > 0" class="list-group mb-4">
      <li
        v-for="spot in results"
        :key="spot.id"
        class="list-group-item p-0"
        :class="{ active: selected && selected.id === spot.id }"
      >
        <button
          type="button"
          class="btn w-100 text-start d-flex align-items-center flex-wrap gap-2 py-2 px-3 border-0"
          :class="selected && selected.id === spot.id ? 'text-white' : ''"
          style="min-height: 44px"
          @click="openSpot(spot)"
        >
          <span class="fw-semibold me-auto">{{ spot.name }}</span>
          <span class="badge text-bg-secondary">{{ typeLabel(spot.type) }}</span>
          <span v-if="spot.status === 'hidden'" class="badge text-bg-warning">Disembunyikan</span>
        </button>
      </li>
    </ul>

    <form v-if="selected && form" class="card card-body" novalidate @submit.prevent="save">
      <div class="d-flex align-items-center gap-2 mb-3">
        <h2 class="h5 mb-0 me-auto">Ubah spot</h2>
        <span v-if="selected.status === 'hidden'" class="badge text-bg-warning">Disembunyikan</span>
        <button type="button" class="btn-close" aria-label="Tutup form" @click="closeForm"></button>
      </div>

      <div class="mb-3">
        <label for="edit-name" class="form-label">Nama</label>
        <input id="edit-name" v-model="form.name" type="text" class="form-control" :disabled="busy" />
      </div>

      <div class="mb-3">
        <label for="edit-type" class="form-label">Jenis</label>
        <select id="edit-type" v-model="form.type" class="form-select" :disabled="busy">
          <option v-for="t in typeOptions" :key="t.value" :value="t.value">{{ t.label }}</option>
        </select>
      </div>

      <div class="mb-3">
        <label for="edit-water" class="form-label">Air</label>
        <select id="edit-water" v-model="form.water" class="form-select" :disabled="busy">
          <option value="">{{ UNKNOWN_LABEL }}</option>
          <option v-for="w in waterOptions" :key="w.value" :value="w.value">{{ w.label }}</option>
        </select>
      </div>

      <div class="mb-3">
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

      <div class="form-check mb-3">
        <input
          id="edit-bike"
          v-model="form.bike_parking"
          type="checkbox"
          class="form-check-input"
          :disabled="busy"
        />
        <label for="edit-bike" class="form-check-label">Ada parkir sepeda</label>
      </div>

      <div class="mb-3">
        <label for="edit-women" class="form-label">Ramah perempuan</label>
        <select id="edit-women" v-model="form.women_friendly" class="form-select" :disabled="busy">
          <option value="">{{ UNKNOWN_LABEL }}</option>
          <option value="true">Ya</option>
          <option value="false">Tidak</option>
        </select>
      </div>

      <div class="mb-3">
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

      <div class="row g-3 mb-3">
        <div class="col-6">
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
        <div class="col-6">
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

      <div aria-live="polite">
        <div v-if="actionError" class="alert alert-danger" role="alert">{{ actionError }}</div>
        <div v-if="successMsg" class="alert alert-success" role="status">{{ successMsg }}</div>
      </div>

      <div class="d-flex flex-wrap gap-2">
        <button type="submit" class="btn btn-primary" style="min-height: 44px" :disabled="busy">
          {{ busy ? 'Menyimpan…' : 'Simpan' }}
        </button>

        <button
          v-if="selected.status === 'approved' && !confirmingHide"
          type="button"
          class="btn btn-outline-danger"
          style="min-height: 44px"
          :disabled="busy"
          @click="confirmingHide = true"
        >
          Sembunyikan
        </button>

        <button
          v-if="selected.status === 'hidden'"
          type="button"
          class="btn btn-outline-success"
          style="min-height: 44px"
          :disabled="busy"
          @click="restore"
        >
          Pulihkan
        </button>
      </div>

      <div v-if="confirmingHide" class="alert alert-warning mt-3 mb-0" role="alert">
        <p class="mb-2">Sembunyikan spot ini dari publik? Spot bisa dipulihkan kapan saja.</p>
        <div class="d-flex gap-2">
          <button
            type="button"
            class="btn btn-danger"
            style="min-height: 44px"
            :disabled="busy"
            @click="confirmHide"
          >
            Ya, sembunyikan
          </button>
          <button
            type="button"
            class="btn btn-outline-secondary"
            style="min-height: 44px"
            :disabled="busy"
            @click="confirmingHide = false"
          >
            Batal
          </button>
        </div>
      </div>
    </form>
  </div>
</template>
