<!-- src/admin/SuggestionsTab.vue — tab "Saran perubahan": bandingkan nilai sekarang vs saran, terapkan, abaikan, atau sembunyikan spot. -->
<script setup>
import { ref, onMounted } from 'vue';
import {
  listPendingSuggestions,
  applySuggestion,
  dismissSuggestion,
  hideSpot,
} from './api.js';
import { SUGGEST_FIELDS } from '../lib/suggestionView.js';
import { WATER_LABELS, isUnknown } from '../lib/spotView.js';

// Label field (docs/ui-copy.md)
const FIELD_LABELS = {
  water: 'Air',
  hours: 'Jam buka',
  bike_parking: 'Parkir sepeda',
  women_friendly: 'Ramah perempuan',
  notes: 'Catatan',
};

const items = ref([]); // tiap item: { s: suggestion, ticked: {field: bool}, busy, error, confirmHide }
const loading = ref(true);
const loadError = ref('');

// Ubah nilai mentah jadi teks tampilan; kosong = 'Belum ada info'
function show(field, value) {
  if (value === null || value === undefined || value === '') return isUnknown(value);
  if (field === 'water') return WATER_LABELS[value] || String(value);
  if (field === 'bike_parking' || field === 'women_friendly') return value ? 'Ya' : 'Tidak';
  return String(value);
}

// Field yang benar-benar disarankan (tidak null)
function suggestedFields(s) {
  return SUGGEST_FIELDS.filter((f) => s[f] !== null && s[f] !== undefined);
}

function tickedList(item) {
  return Object.keys(item.ticked).filter((f) => item.ticked[f]);
}

async function load() {
  loading.value = true;
  loadError.value = '';
  try {
    const list = await listPendingSuggestions();
    items.value = list.map((s) => {
      const ticked = {};
      for (const f of suggestedFields(s)) ticked[f] = true; // default tercentang
      return { s, ticked, busy: false, error: '', confirmHide: false };
    });
  } catch (err) {
    loadError.value = 'Gagal memuat saran. Periksa koneksi lalu coba lagi.';
  } finally {
    loading.value = false;
  }
}

function removeCard(item) {
  items.value = items.value.filter((x) => x !== item);
}

async function onApply(item) {
  if (item.busy || tickedList(item).length === 0) return;
  item.busy = true;
  item.error = '';
  try {
    await applySuggestion(item.s.id, tickedList(item));
    removeCard(item);
  } catch (err) {
    item.error = 'Gagal menerapkan saran. Coba lagi.';
    item.busy = false;
  }
}

async function onDismiss(item) {
  if (item.busy) return;
  item.busy = true;
  item.error = '';
  try {
    await dismissSuggestion(item.s.id);
    removeCard(item);
  } catch (err) {
    item.error = 'Gagal mengabaikan saran. Coba lagi.';
    item.busy = false;
  }
}

// Sembunyikan spot hanya setelah konfirmasi eksplisit; tidak pernah otomatis
async function onHide(item) {
  if (item.busy) return;
  item.busy = true;
  item.error = '';
  try {
    await hideSpot(item.s.spot.id);
  } catch (err) {
    item.error = 'Gagal menyembunyikan spot. Coba lagi.';
    item.busy = false;
    return;
  }
  try {
    await dismissSuggestion(item.s.id);
    removeCard(item);
  } catch (err) {
    // Spot sudah tersembunyi; hanya penutupan saran yang gagal
    item.confirmHide = false;
    item.error = 'Spot sudah disembunyikan, tetapi saran belum ditutup. Tekan Abaikan.';
    item.busy = false;
  }
}

onMounted(load);
</script>

<template>
  <section>
    <h2 class="h5 mb-3">Saran perubahan</h2>

    <div v-if="loading" class="text-muted">
      <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>Memuat…
    </div>

    <div v-else-if="loadError" class="alert alert-danger" role="alert">
      {{ loadError }}
      <button type="button" class="btn btn-sm btn-outline-danger ms-2" @click="load">Coba lagi</button>
    </div>

    <p v-else-if="items.length === 0" class="text-muted">Tidak ada saran baru.</p>

    <div v-else class="d-flex flex-column gap-3">
      <article v-for="item in items" :key="item.s.id" class="card">
        <div class="card-body">
          <h3 class="h6 mb-2">{{ item.s.spot ? item.s.spot.name : 'Spot' }}</h3>

          <!-- Peringatan: ada yang melapor spot sudah tidak ada -->
          <div v-if="item.s.gone" class="alert alert-warning py-2" role="alert">
            <div class="fw-semibold">
              <i class="bi bi-exclamation-triangle-fill me-1" aria-hidden="true"></i>
              Ada yang melaporkan spot ini sudah tidak ada
            </div>
            <div v-if="!item.confirmHide" class="mt-2">
              <button
                type="button"
                class="btn btn-sm btn-outline-danger"
                :disabled="item.busy"
                @click="item.confirmHide = true"
              >
                Sembunyikan spot
              </button>
            </div>
            <div v-else class="mt-2">
              <div class="mb-2">Yakin sembunyikan spot ini dari peta?</div>
              <button
                type="button"
                class="btn btn-sm btn-danger me-2"
                :disabled="item.busy"
                @click="onHide(item)"
              >
                Ya, sembunyikan
              </button>
              <button
                type="button"
                class="btn btn-sm btn-outline-secondary"
                :disabled="item.busy"
                @click="item.confirmHide = false"
              >
                Batal
              </button>
            </div>
          </div>

          <!-- Komentar pengunjung: teks biasa, tidak pernah v-html -->
          <p v-if="item.s.comment" class="fst-italic mb-3">“{{ item.s.comment }}”</p>

          <!-- Nilai sekarang vs saran, satu baris per field yang disarankan -->
          <div v-for="f in suggestedFields(item.s)" :key="f" class="form-check mb-2">
            <input
              :id="'sg-' + item.s.id + '-' + f"
              v-model="item.ticked[f]"
              type="checkbox"
              class="form-check-input"
              :disabled="item.busy"
            />
            <label :for="'sg-' + item.s.id + '-' + f" class="form-check-label">
              <span class="fw-semibold">{{ FIELD_LABELS[f] }}:</span>
              <span class="text-muted">
                {{ show(f, item.s.spot ? item.s.spot[f] : null) }}
              </span>
              <i class="bi bi-arrow-right mx-1" aria-hidden="true"></i>
              <span class="fw-semibold">{{ show(f, item.s[f]) }}</span>
            </label>
          </div>

          <div v-if="item.error" class="alert alert-danger py-2 mt-2" role="alert">
            {{ item.error }}
          </div>

          <div class="d-flex gap-2 mt-3">
            <button
              type="button"
              class="btn btn-primary"
              :disabled="item.busy || tickedList(item).length === 0"
              @click="onApply(item)"
            >
              <span
                v-if="item.busy"
                class="spinner-border spinner-border-sm me-1"
                aria-hidden="true"
              ></span>
              Terapkan
            </button>
            <button
              type="button"
              class="btn btn-outline-secondary"
              :disabled="item.busy"
              @click="onDismiss(item)"
            >
              Abaikan
            </button>
          </div>
        </div>
      </article>
    </div>
  </section>
</template>
