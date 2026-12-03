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
import { WARNING_LABELS, WATER_LABELS, isUnknown } from '../lib/spotView.js';

// Label field (docs/ui-copy.md)
const FIELD_LABELS = {
  water: 'Air',
  hours: 'Jam buka',
  bike_parking: 'Parkir sepeda',
  women_friendly: 'Ramah perempuan',
  notes: 'Catatan',
  free_shower: 'Mandi gratis', // v0.3.0
  can_sleep: 'Boleh tidur',
  safe_at_night: 'Aman malam',
};

const items = ref([]); // tiap item: { s: suggestion, ticked: {field: bool}, busy, error, confirmHide }
const loading = ref(true);
const loadError = ref('');

// Ubah nilai mentah jadi teks tampilan; kosong = 'Belum ada info'
function show(field, value) {
  if (value === null || value === undefined || value === '') return isUnknown(value);
  if (field === 'water') return WATER_LABELS[value] || String(value);
  if (typeof value === 'boolean') return value ? 'Ya' : 'Tidak'; // semua field boolean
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
  <section aria-labelledby="suggestions-heading">
    <div class="admin-section-heading">
      <h2 id="suggestions-heading">Saran perubahan</h2>
      <p>Bandingkan informasi saat ini dengan saran pengunjung sebelum menerapkannya.</p>
    </div>

    <div v-if="loading" class="admin-state" role="status">
      <div class="admin-state__body">
        <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
        Memuat saran…
      </div>
    </div>

    <div v-else-if="loadError" class="alert alert-danger" role="alert">
      <div class="admin-alert-row">
        <span>{{ loadError }}</span>
        <button type="button" class="btn btn-outline-danger" @click="load">Coba lagi</button>
      </div>
    </div>

    <div v-else-if="items.length === 0" class="admin-state">
      <div class="admin-state__body">
        <i class="bi bi-check-circle admin-state__icon" aria-hidden="true"></i>
        Tidak ada saran baru.
      </div>
    </div>

    <div v-else class="admin-suggestion-list">
      <article v-for="item in items" :key="item.s.id" class="admin-suggestion-card">
        <div class="admin-suggestion-card__body">
          <header class="admin-suggestion-card__header">
            <h3>{{ item.s.spot ? item.s.spot.name : 'Spot' }}</h3>
          </header>

          <div v-if="item.s.gone" class="alert alert-warning" role="alert">
            <div class="fw-semibold">
              <i class="bi bi-exclamation-triangle-fill me-1" aria-hidden="true"></i>
              Ada yang melaporkan spot ini sudah tidak ada
            </div>
            <div v-if="!item.confirmHide" class="admin-warning-actions">
              <button
                type="button"
                class="btn btn-outline-danger"
                :disabled="item.busy"
                @click="item.confirmHide = true"
              >
                Sembunyikan spot
              </button>
            </div>
            <div v-else class="mt-3">
              <p class="mb-2">Yakin sembunyikan spot ini dari peta?</p>
              <div class="admin-warning-actions">
                <button
                  type="button"
                  class="btn btn-danger"
                  :disabled="item.busy"
                  @click="onHide(item)"
                >
                  Ya, sembunyikan
                </button>
                <button
                  type="button"
                  class="btn btn-outline-secondary"
                  :disabled="item.busy"
                  @click="item.confirmHide = false"
                >
                  Batal
                </button>
              </div>
            </div>
          </div>

          <div v-if="item.s.warning" class="alert alert-warning" role="alert">
            <i class="bi bi-exclamation-triangle-fill me-1" aria-hidden="true"></i>
            <span class="fw-semibold">Peringatan:</span>
            {{ WARNING_LABELS[item.s.warning] || item.s.warning }}
          </div>

          <p v-if="item.s.comment" class="admin-visitor-comment">“{{ item.s.comment }}”</p>

          <div class="admin-comparison-list">
            <div
              v-for="f in suggestedFields(item.s)"
              :key="f"
              class="form-check admin-comparison"
            >
              <input
                :id="'sg-' + item.s.id + '-' + f"
                v-model="item.ticked[f]"
                type="checkbox"
                class="form-check-input"
                :disabled="item.busy"
              />
              <label :for="'sg-' + item.s.id + '-' + f" class="form-check-label admin-comparison__label">
                <span class="admin-comparison__field">{{ FIELD_LABELS[f] }}</span>
                <span class="admin-comparison__values">
                  <span class="admin-comparison__value">
                    <span class="admin-comparison__caption">Saat ini</span>
                    {{ show(f, item.s.spot ? item.s.spot[f] : null) }}
                  </span>
                  <i class="bi bi-arrow-right admin-comparison__arrow" aria-hidden="true"></i>
                  <span class="admin-comparison__value fw-semibold">
                    <span class="admin-comparison__caption">Saran</span>
                    {{ show(f, item.s[f]) }}
                  </span>
                </span>
              </label>
            </div>
          </div>

          <div v-if="item.error" class="alert alert-danger py-2 mt-3 mb-0" role="alert">
            {{ item.error }}
          </div>

          <div class="admin-actions">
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
