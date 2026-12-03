<!-- src/admin/NewSpotsTab.vue — tab "Spot baru": daftar spot pending, edit, Simpan, Setujui, Tolak (lane R3). -->

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css'; // halaman admin terpisah dari App.vue, jadi CSS dimuat di sini
import { TILE_URL } from '../lib/config';
import { SPOT_TYPES, WATER_LABELS, UNKNOWN_LABEL } from '../lib/spotView';
import { listPendingSpots, approveSpot, rejectSpot, updateSpot } from './api';

// Fields the owner may edit (same list as updateSpot in docs/api-contract.md §8.4)
const EDIT_FIELDS = [
  'name',
  'type',
  'lat',
  'lng',
  'water',
  'hours',
  'bike_parking',
  'women_friendly',
  'notes',
];

// ---- State ----
const cards = ref([]); // one card per pending spot: { spot, form, busy, error, confirming }
const loading = ref(true);
const loadError = ref('');

// Leaflet objects are plain (not reactive): id → { map, marker } and id → div element
const miniMaps = {};
const mapEls = {};

// ---- Form helpers ----

// Turn a spot (database row) into the text/number values the form inputs use
function spotToForm(spot) {
  return {
    name: spot.name ?? '',
    type: spot.type ?? '',
    lat: spot.lat,
    lng: spot.lng,
    water: spot.water ?? '',
    hours: spot.hours ?? '',
    bike_parking: spot.bike_parking === true,
    // select values are strings: '' = belum ada info, 'true', 'false'
    women_friendly:
      spot.women_friendly === true ? 'true' : spot.women_friendly === false ? 'false' : '',
    notes: spot.notes ?? '',
  };
}

// Turn the form back into real values. Empty text becomes null (never an invented default).
function formToValues(form) {
  return {
    name: String(form.name).trim(),
    type: form.type,
    lat: Number(form.lat),
    lng: Number(form.lng),
    water: form.water === '' ? null : form.water,
    hours: String(form.hours).trim() === '' ? null : String(form.hours).trim(),
    bike_parking: form.bike_parking === true,
    women_friendly: form.women_friendly === '' ? null : form.women_friendly === 'true',
    notes: String(form.notes).trim() === '' ? null : String(form.notes).trim(),
  };
}

// Returns an error message (Indonesian) or '' when the form is fine
function checkValues(values) {
  if (values.name === '') return 'Nama wajib diisi.';
  if (!SPOT_TYPES[values.type]) return 'Pilih jenis spot.';
  if (!Number.isFinite(values.lat) || values.lat < -90 || values.lat > 90) {
    return 'Lintang (lat) harus angka antara -90 dan 90.';
  }
  if (!Number.isFinite(values.lng) || values.lng < -180 || values.lng > 180) {
    return 'Bujur (lng) harus angka antara -180 dan 180.';
  }
  return '';
}

// Only the fields that differ from the saved spot
function changedValues(card) {
  const values = formToValues(card.form);
  const changes = {};
  for (const field of EDIT_FIELDS) {
    if (values[field] !== card.spot[field]) changes[field] = values[field];
  }
  return changes;
}

function errorText(err) {
  return err && err.message ? err.message : 'Terjadi kesalahan. Coba lagi.';
}

// ---- Mini maps ----

function destroyMiniMap(id) {
  if (miniMaps[id]) {
    miniMaps[id].map.remove();
    delete miniMaps[id];
  }
}

function destroyAllMiniMaps() {
  for (const id of Object.keys(miniMaps)) destroyMiniMap(id);
}

function setMapEl(id, el) {
  if (el) mapEls[id] = el;
  else delete mapEls[id];
}

// A small map that cannot be moved or zoomed, with one dot at the spot
function createMiniMap(card) {
  const id = card.spot.id;
  const el = mapEls[id];
  if (!el || miniMaps[id]) return;
  const lat = Number(card.spot.lat);
  const lng = Number(card.spot.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

  const map = L.map(el, {
    center: [lat, lng],
    zoom: 16,
    zoomControl: false,
    dragging: false,
    touchZoom: false,
    scrollWheelZoom: false,
    doubleClickZoom: false,
    boxZoom: false,
    keyboard: false,
    tap: false,
  });
  L.tileLayer(TILE_URL, {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(map);
  const marker = L.circleMarker([lat, lng], {
    radius: 9,
    color: '#fff',
    weight: 3,
    fillColor: '#0e7c66',
    fillOpacity: 1,
    interactive: false,
  }).addTo(map);
  miniMaps[id] = { map, marker };
}

// When the owner edits lat/lng, move the dot (only if both numbers are valid)
function onCoordInput(card) {
  const lat = Number(card.form.lat);
  const lng = Number(card.form.lng);
  const mini = miniMaps[card.spot.id];
  if (!mini || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return;
  mini.marker.setLatLng([lat, lng]);
  mini.map.setView([lat, lng]);
}

// ---- Loading ----

async function load() {
  loading.value = true;
  loadError.value = '';
  destroyAllMiniMaps();
  try {
    const spots = await listPendingSpots(); // newest first (api.js)
    cards.value = spots.map((spot) => ({
      spot,
      form: spotToForm(spot),
      busy: false,
      error: '',
      confirming: false,
    }));
    loading.value = false;
    await nextTick(); // wait until the card divs exist
    for (const card of cards.value) createMiniMap(card);
  } catch (err) {
    cards.value = [];
    loadError.value = errorText(err);
    loading.value = false;
  }
}

onMounted(load);

onBeforeUnmount(destroyAllMiniMaps);

// ---- Actions ----

function removeCard(card) {
  destroyMiniMap(card.spot.id);
  cards.value = cards.value.filter((c) => c !== card);
}

// Save edits. Returns true when saved (or nothing to save), false on a problem.
async function saveEdits(card) {
  const problem = checkValues(formToValues(card.form));
  if (problem) {
    card.error = problem;
    return false;
  }
  const changes = changedValues(card);
  if (Object.keys(changes).length === 0) return true;
  await updateSpot(card.spot.id, changes);
  // the database now holds these values, so remember them as the saved spot
  card.spot = { ...card.spot, ...changes };
  card.form = spotToForm(card.spot);
  return true;
}

async function onSave(card) {
  card.busy = true;
  card.error = '';
  card.confirming = false;
  try {
    await saveEdits(card);
  } catch (err) {
    card.error = 'Gagal menyimpan: ' + errorText(err);
  }
  card.busy = false;
}

async function onApprove(card) {
  card.busy = true;
  card.error = '';
  card.confirming = false;
  try {
    const saved = await saveEdits(card);
    if (!saved) {
      card.busy = false;
      return;
    }
    await approveSpot(card.spot.id);
    removeCard(card); // the card goes away only after the database said yes
  } catch (err) {
    card.error = 'Gagal menyetujui: ' + errorText(err);
    card.busy = false;
  }
}

async function onReject(card) {
  card.busy = true;
  card.error = '';
  try {
    await rejectSpot(card.spot.id);
    removeCard(card);
  } catch (err) {
    card.error = 'Gagal menolak: ' + errorText(err);
    card.busy = false;
  }
}
</script>

<template>
  <section aria-label="Spot baru">
    <!-- Loading -->
    <div v-if="loading" class="text-center text-body-secondary py-5" role="status">
      <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
      Memuat spot baru…
    </div>

    <!-- Error with retry -->
    <div v-else-if="loadError" class="alert alert-danger d-flex align-items-center gap-3" role="alert">
      <div class="flex-grow-1">Gagal memuat spot baru: {{ loadError }}</div>
      <button type="button" class="btn btn-outline-danger" @click="load">Coba lagi</button>
    </div>

    <!-- Empty -->
    <div v-else-if="cards.length === 0" class="text-center text-body-secondary py-5">
      Tidak ada spot baru yang menunggu.
    </div>

    <!-- Pending cards -->
    <div v-else class="row g-3">
      <div v-for="card in cards" :key="card.spot.id" class="col-12 col-lg-6">
        <div class="card h-100">
          <div
            :ref="(el) => setMapEl(card.spot.id, el)"
            class="rounded-top"
            style="height: 160px"
            role="img"
            :aria-label="'Peta kecil lokasi ' + (card.form.name || 'spot baru')"
          ></div>

          <div class="card-body">
            <div class="mb-2">
              <label class="form-label small mb-1" :for="'name-' + card.spot.id">Nama</label>
              <input
                :id="'name-' + card.spot.id"
                v-model="card.form.name"
                type="text"
                class="form-control"
                :disabled="card.busy"
              />
            </div>

            <div class="row g-2 mb-2">
              <div class="col-6">
                <label class="form-label small mb-1" :for="'type-' + card.spot.id">Jenis</label>
                <select
                  :id="'type-' + card.spot.id"
                  v-model="card.form.type"
                  class="form-select"
                  :disabled="card.busy"
                >
                  <option v-for="(t, key) in SPOT_TYPES" :key="key" :value="key">
                    {{ t.label }}
                  </option>
                </select>
              </div>
              <div class="col-6">
                <label class="form-label small mb-1" :for="'water-' + card.spot.id">Air</label>
                <select
                  :id="'water-' + card.spot.id"
                  v-model="card.form.water"
                  class="form-select"
                  :disabled="card.busy"
                >
                  <option value="">{{ UNKNOWN_LABEL }}</option>
                  <option v-for="(label, key) in WATER_LABELS" :key="key" :value="key">
                    {{ label }}
                  </option>
                </select>
              </div>
            </div>

            <div class="row g-2 mb-2">
              <div class="col-6">
                <label class="form-label small mb-1" :for="'lat-' + card.spot.id">Lintang (lat)</label>
                <input
                  :id="'lat-' + card.spot.id"
                  v-model="card.form.lat"
                  type="number"
                  step="any"
                  class="form-control"
                  :disabled="card.busy"
                  @input="onCoordInput(card)"
                />
              </div>
              <div class="col-6">
                <label class="form-label small mb-1" :for="'lng-' + card.spot.id">Bujur (lng)</label>
                <input
                  :id="'lng-' + card.spot.id"
                  v-model="card.form.lng"
                  type="number"
                  step="any"
                  class="form-control"
                  :disabled="card.busy"
                  @input="onCoordInput(card)"
                />
              </div>
            </div>

            <div class="mb-2">
              <label class="form-label small mb-1" :for="'hours-' + card.spot.id">Jam buka</label>
              <input
                :id="'hours-' + card.spot.id"
                v-model="card.form.hours"
                type="text"
                class="form-control"
                :placeholder="UNKNOWN_LABEL"
                :disabled="card.busy"
              />
            </div>

            <div class="row g-2 mb-2 align-items-end">
              <div class="col-6">
                <label class="form-label small mb-1" :for="'women-' + card.spot.id">
                  Ramah perempuan
                </label>
                <select
                  :id="'women-' + card.spot.id"
                  v-model="card.form.women_friendly"
                  class="form-select"
                  :disabled="card.busy"
                >
                  <option value="">{{ UNKNOWN_LABEL }}</option>
                  <option value="true">Ya</option>
                  <option value="false">Tidak</option>
                </select>
              </div>
              <div class="col-6">
                <div class="form-check form-switch mb-2">
                  <input
                    :id="'bike-' + card.spot.id"
                    v-model="card.form.bike_parking"
                    type="checkbox"
                    class="form-check-input"
                    role="switch"
                    :disabled="card.busy"
                  />
                  <label class="form-check-label" :for="'bike-' + card.spot.id">
                    Parkir sepeda
                  </label>
                </div>
              </div>
            </div>

            <div class="mb-2">
              <label class="form-label small mb-1" :for="'notes-' + card.spot.id">Catatan</label>
              <textarea
                :id="'notes-' + card.spot.id"
                v-model="card.form.notes"
                class="form-control"
                rows="2"
                :placeholder="UNKNOWN_LABEL"
                :disabled="card.busy"
              ></textarea>
            </div>

            <div v-if="card.error" class="alert alert-danger py-2 mb-2" role="alert">
              {{ card.error }}
            </div>

            <!-- Inline confirm step for Tolak -->
            <div v-if="card.confirming" class="alert alert-warning mb-0" role="alert">
              <div class="mb-2">Tolak dan hapus spot ini? Tindakan ini tidak bisa dibatalkan.</div>
              <div class="d-flex gap-2">
                <button
                  type="button"
                  class="btn btn-danger"
                  :disabled="card.busy"
                  @click="onReject(card)"
                >
                  <span
                    v-if="card.busy"
                    class="spinner-border spinner-border-sm me-1"
                    aria-hidden="true"
                  ></span>
                  Ya, tolak
                </button>
                <button
                  type="button"
                  class="btn btn-outline-secondary"
                  :disabled="card.busy"
                  @click="card.confirming = false"
                >
                  Batal
                </button>
              </div>
            </div>

            <div v-else class="d-flex flex-wrap gap-2">
              <button
                type="button"
                class="btn btn-primary"
                :disabled="card.busy"
                @click="onApprove(card)"
              >
                <span
                  v-if="card.busy"
                  class="spinner-border spinner-border-sm me-1"
                  aria-hidden="true"
                ></span>
                Setujui
              </button>
              <button
                type="button"
                class="btn btn-outline-secondary"
                :disabled="card.busy"
                @click="onSave(card)"
              >
                Simpan
              </button>
              <button
                type="button"
                class="btn btn-outline-danger ms-auto"
                :disabled="card.busy"
                @click="card.confirming = true"
              >
                Tolak
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
