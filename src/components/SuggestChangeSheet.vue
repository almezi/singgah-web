<!--
  src/components/SuggestChangeSheet.vue — panel "Sarankan perubahan": form terisi dari spot → sukses.
  Lane U (U1–U4). Kontrak beku (docs/api-contract.md §8.3):
  props { active, spot, submitState } · emits { cancel, submit(changes) }.
  Komponen ini TIDAK mengimpor supabase.js atau useSpots: App.vue yang menulis lewat
  useSpots.suggestChange, mengatur submitState, dan menampilkan toast. `changes` hanya berisi
  kolom yang berubah (+ gone: true bila dicentang, + comment bila diisi).
-->

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import Offcanvas from 'bootstrap/js/dist/offcanvas'; // hanya komponen Offcanvas
import TriStateField from './TriStateField.vue';
import { UNKNOWN_LABEL, WARNING_LABELS, WATER_LABELS } from '../lib/spotView';
import { changedFields } from '../lib/suggestionView';

const props = defineProps({
  active: { type: Boolean, default: false },
  spot: { type: Object, default: null },
  submitState: { type: String, default: 'idle' }, // 'idle' | 'pending' | 'success' | 'error'
});
const emit = defineEmits(['cancel', 'submit']);

const COMMENT_MAX = 300;

// Opsi Air: kosong = 'Belum ada info' (tidak bisa disarankan; lihat toChanges)
const WATER_OPTIONS = Object.entries(WATER_LABELS).map(([value, label]) => ({ value, label }));
// v0.3.0: opsi Peringatan; kosong = 'Tidak ada peringatan'
const WARNING_OPTIONS = Object.entries(WARNING_LABELS).map(([value, label]) => ({ value, label }));

// State form — diisi dari prop spot oleh fillFromSpot()
const form = reactive({
  water: '',
  hours: '',
  bike_parking: false,
  women_friendly: null, // true / false / null = 'Belum ada info'
  free_shower: null, // v0.3.0, sama: null = tidak ada saran
  can_sleep: null,
  safe_at_night: null,
  warning: '', // '' = tidak ada peringatan
  notes: '',
  gone: false,
  comment: '',
});

const offcanvasEl = ref(null);
const closeBtn = ref(null);
let offcanvas = null;

const submitted = computed(() => props.submitState === 'success');
const remaining = computed(() => COMMENT_MAX - form.comment.length);

function fillFromSpot() {
  const s = props.spot || {};
  form.water = s.water ?? '';
  form.hours = s.hours ?? '';
  form.bike_parking = s.bike_parking === true;
  form.women_friendly = s.women_friendly ?? null;
  form.free_shower = s.free_shower ?? null;
  form.can_sleep = s.can_sleep ?? null;
  form.safe_at_night = s.safe_at_night ?? null;
  form.warning = '';
  form.notes = s.notes ?? '';
  form.gone = false;
  form.comment = '';
}

// Nilai form → bentuk yang sama dengan SPOT (kosong = null) untuk dibandingkan changedFields
function formAsSpotValues() {
  return {
    water: form.water || null,
    hours: form.hours.trim() || null,
    bike_parking: form.bike_parking,
    women_friendly: form.women_friendly,
    free_shower: form.free_shower,
    can_sleep: form.can_sleep,
    safe_at_night: form.safe_at_night,
    notes: form.notes.trim() || null,
  };
}

// Hanya kolom yang berubah. Null = 'tidak ada saran' (kontrak §8.2): pengunjung tidak bisa
// menyarankan kembali ke 'Belum ada info', jadi nilai kosong dibuang dari saran.
const fieldChanges = computed(() => {
  if (!props.spot) return {};
  const diff = changedFields(props.spot, formAsSpotValues());
  const out = {};
  for (const key of Object.keys(diff)) {
    if (diff[key] !== null && diff[key] !== undefined) out[key] = diff[key];
  }
  return out;
});

// U3: tombol aktif hanya bila ada yang berbeda atau kotak 'sudah tidak ada' dicentang
const canSubmit = computed(
  () => Object.keys(fieldChanges.value).length > 0 || form.gone === true || form.warning !== '',
);

function onSubmit() {
  if (!canSubmit.value || props.submitState === 'pending') return;
  const changes = { ...fieldChanges.value };
  if (form.gone) changes.gone = true;
  if (form.warning) changes.warning = form.warning; // hanya ke halaman tinjau, tidak publik
  const comment = form.comment.trim();
  if (comment) changes.comment = comment;
  emit('submit', changes);
}

function close() {
  if (offcanvas) offcanvas.hide();
}

// Panel ditutup (X, backdrop, Esc, tombol Tutup): beri tahu parent bila alur masih aktif
function onHidden() {
  if (props.active) emit('cancel');
}

// Buka/tutup mengikuti prop; setiap dibuka form direset dari spot
watch(
  () => [props.active, props.spot],
  ([isActive, spot]) => {
    if (!offcanvas) return;
    if (isActive && spot) {
      fillFromSpot();
      offcanvas.show();
    } else {
      offcanvas.hide();
    }
  },
);

// Fokus ke tombol Tutup begitu layar sukses tampil
watch(
  () => props.submitState,
  (state) => {
    if (state === 'success') nextTick(() => closeBtn.value && closeBtn.value.focus());
  },
);

onMounted(() => {
  offcanvas = new Offcanvas(offcanvasEl.value);
  offcanvasEl.value.addEventListener('hidden.bs.offcanvas', onHidden);
  if (props.active && props.spot) {
    fillFromSpot();
    offcanvas.show();
  }
});

onBeforeUnmount(() => {
  if (offcanvasEl.value) offcanvasEl.value.removeEventListener('hidden.bs.offcanvas', onHidden);
  if (offcanvas) {
    offcanvas.dispose();
    offcanvas = null;
  }
});
</script>

<template>
  <div
    ref="offcanvasEl"
    class="offcanvas offcanvas-bottom suggest-offcanvas"
    tabindex="-1"
    aria-labelledby="suggest-title"
  >
    <div class="offcanvas-header">
      <h2 class="offcanvas-title fs-5 fw-bold" id="suggest-title">Sarankan perubahan</h2>
      <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Batal"></button>
    </div>
    <div class="offcanvas-body">
      <div v-if="submitState === 'error'" class="alert alert-danger py-2 mb-3" role="alert">
        Gagal mengirim saran. Periksa koneksi internet, lalu coba lagi.
      </div>

      <form v-if="!submitted" novalidate @submit.prevent="onSubmit">
        <p v-if="spot" class="fw-semibold mb-3">{{ spot.name }}</p>

        <div class="mb-3">
          <label class="form-label" for="suggest-water">Air</label>
          <select id="suggest-water" v-model="form.water" class="form-select">
            <option value="">{{ UNKNOWN_LABEL }}</option>
            <option v-for="opt in WATER_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
        </div>

        <div class="mb-3">
          <label class="form-label" for="suggest-hours">Jam buka</label>
          <input
            id="suggest-hours"
            v-model="form.hours"
            type="text"
            class="form-control"
            maxlength="60"
            placeholder="24 jam"
          />
        </div>

        <div class="form-check form-switch mb-3 suggest-switch">
          <input class="form-check-input" type="checkbox" id="suggest-bike" v-model="form.bike_parking" />
          <label class="form-check-label" for="suggest-bike">Parkir sepeda</label>
        </div>

        <fieldset class="mb-3">
          <legend class="form-label fs-6 mb-2">Ramah perempuan</legend>
          <div class="d-flex flex-wrap gap-2">
            <input type="radio" class="btn-check" name="suggest-women" id="suggest-women-yes"
              :value="true" v-model="form.women_friendly" />
            <label class="chip-btn" for="suggest-women-yes">Ya</label>
            <input type="radio" class="btn-check" name="suggest-women" id="suggest-women-no"
              :value="false" v-model="form.women_friendly" />
            <label class="chip-btn" for="suggest-women-no">Tidak</label>
            <input type="radio" class="btn-check" name="suggest-women" id="suggest-women-unknown"
              :value="null" v-model="form.women_friendly" />
            <label class="chip-btn" for="suggest-women-unknown">{{ UNKNOWN_LABEL }}</label>
          </div>
        </fieldset>

        <TriStateField v-model="form.free_shower" name="suggest-shower" label="Mandi gratis" />
        <TriStateField v-model="form.can_sleep" name="suggest-sleep" label="Boleh tidur" />
        <TriStateField v-model="form.safe_at_night" name="suggest-night" label="Aman malam" />

        <div class="mb-3">
          <label class="form-label" for="suggest-notes">Catatan</label>
          <textarea
            id="suggest-notes"
            v-model="form.notes"
            class="form-control"
            rows="2"
            maxlength="300"
            placeholder="Contoh: izin dulu ke marbot sebelum istirahat"
          ></textarea>
        </div>

        <div class="mb-3">
          <label class="form-label" for="suggest-warning">Peringatan</label>
          <select id="suggest-warning" v-model="form.warning" class="form-select">
            <option value="">Tidak ada peringatan</option>
            <option v-for="opt in WARNING_OPTIONS" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>
        </div>

        <div class="form-check mb-3 suggest-gone">
          <input class="form-check-input" type="checkbox" id="suggest-gone" v-model="form.gone" />
          <label class="form-check-label" for="suggest-gone">Spot ini sudah tidak ada</label>
        </div>

        <div class="mb-3">
          <label class="form-label" for="suggest-comment">Keterangan</label>
          <textarea
            id="suggest-comment"
            v-model="form.comment"
            class="form-control"
            rows="2"
            :maxlength="COMMENT_MAX"
            aria-describedby="suggest-counter"
            placeholder="Ceritakan apa yang berubah (boleh kosong)"
          ></textarea>
          <div id="suggest-counter" class="form-text">Sisa {{ remaining }} karakter</div>
        </div>

        <div class="submit-row">
          <button
            type="submit"
            class="btn btn-primary suggest-submit"
            :disabled="!canSubmit || submitState === 'pending'"
          >
            {{ submitState === 'pending' ? 'Mengirim…' : 'Kirim saran' }}
          </button>
          <p class="suggest-note mt-2 mb-0">Saran diperiksa dulu sebelum mengubah spot.</p>
        </div>
      </form>

      <div v-else class="text-center py-2">
        <div class="success-circle"><i class="bi bi-check2-circle" aria-hidden="true"></i></div>
        <h2 class="fw-bold fs-4">Terima kasih! Saranmu akan ditinjau dulu.</h2>
        <button ref="closeBtn" type="button" class="btn btn-primary suggest-submit mt-3" @click="close">
          Tutup
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Pola sama dengan AddSpotSheet (offcanvas bawah di ponsel, panel kanan di desktop) */
.suggest-offcanvas { color: var(--singgah-ink); background: var(--singgah-card); }
.suggest-offcanvas .offcanvas-header {
  min-height: 72px; padding: 14px 20px; border-bottom: 1px solid var(--singgah-line);
}
.suggest-offcanvas .offcanvas-body { padding: 20px; }
.suggest-offcanvas .form-label { font-weight: 750; font-size: 0.8rem; margin-bottom: 7px; }
.suggest-offcanvas .btn-close { min-width: 44px; min-height: 44px; }
.suggest-offcanvas .btn { min-height: 44px; font-weight: 600; }
.suggest-offcanvas .form-control,
.suggest-offcanvas .form-select {
  min-height: 50px; border-radius: 14px; border-color: var(--singgah-line);
  background-color: var(--singgah-surface-2); color: var(--singgah-ink);
}
.suggest-offcanvas textarea.form-control { min-height: 88px; line-height: 1.5; }

.suggest-switch {
  display: flex; align-items: center; gap: 10px; min-height: 54px; padding: 5px 12px !important;
  border: 1px solid var(--singgah-line); border-radius: 14px; background: var(--singgah-surface-2);
}
.suggest-switch .form-check-input { float: none; margin: 0; width: 2.6em; height: 1.4em; }
.suggest-switch .form-check-label { flex: 1 1 auto; min-height: 44px; display: flex; align-items: center; }
.suggest-gone { display: flex; align-items: center; gap: 10px; min-height: 44px; padding-left: 0; }
.suggest-gone .form-check-input { float: none; margin: 0; width: 1.4em; height: 1.4em; }
.suggest-gone .form-check-label { flex: 1 1 auto; min-height: 44px; display: flex; align-items: center; }

.chip-btn {
  display: inline-flex; align-items: center; min-height: 46px; padding: 9px 13px; cursor: pointer;
  border: 1px solid var(--singgah-line); border-radius: 13px; background: var(--singgah-card);
  color: var(--singgah-muted); font-size: 0.83rem; font-weight: 600;
}
.chip-btn:hover { background: var(--bs-tertiary-bg); color: var(--bs-body-color); }
.btn-check:checked + .chip-btn {
  background: var(--bs-primary-bg-subtle); border-color: var(--bs-primary);
  color: var(--bs-primary-text-emphasis); box-shadow: inset 0 0 0 1px var(--bs-primary);
}
.btn-check:focus-visible + .chip-btn { outline: 0; box-shadow: 0 0 0 0.25rem rgba(var(--bs-primary-rgb), 0.25); }

.submit-row { display: flex; flex-direction: column; align-items: center; text-align: center; }
.suggest-submit { width: min(100%, 240px); min-height: 48px !important; border-radius: 13px; }
.suggest-note { font-size: 0.82rem; color: var(--singgah-muted); }
.success-circle {
  width: 78px; height: 78px; border-radius: 50%; margin: 18px auto 16px; font-size: 38px;
  background: var(--bs-success-bg-subtle); color: var(--bs-success-text-emphasis);
  display: flex; align-items: center; justify-content: center;
}

@media (min-width: 992px) {
  .suggest-offcanvas.offcanvas-bottom {
    top: 0; right: 0; bottom: auto; left: auto; width: 460px; height: 100dvh; max-height: none;
    border-top: 0; border-left: 1px solid var(--bs-border-color); transform: translateX(100%);
  }
  .suggest-offcanvas.offcanvas-bottom.showing,
  .suggest-offcanvas.offcanvas-bottom.show,
  .suggest-offcanvas.offcanvas-bottom.show.hiding { transform: none; }
}
@media (max-width: 991.98px) {
  .suggest-offcanvas.offcanvas-bottom { height: auto; max-height: 92dvh; border-radius: 24px 24px 0 0; }
}
</style>
