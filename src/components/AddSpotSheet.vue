<!--
  src/components/AddSpotSheet.vue — alur tambah spot: banner pin → form (offcanvas) → sukses.
  Lane C (langkah C1–C8). Kontrak beku (docs/api-contract.md §2):
  props { active (alur tambah dimulai), pin ({lat,lng} atau null) } · emits { cancel, submit(payload) }.
  Komponen ini TIDAK memanggil Supabase: payload dikirim lewat emit `submit`, parent (App.vue,
  Wave 4) yang menulis lewat useSpots.addPending → insertPendingSpot — jadi baris baru otomatis
  berstatus 'pending', source 'user', last_verified_at null (C5). Tombol FAB "+ Tambah" milik
  App.vue; perilaku pin-drop milik MapPane (lane A) — di sini hanya banner + form + sukses.
  Catatan OQ-8 (docs/decision-log.md): varian teks sukses mengikuti instruksi owner
  ('Terima kasih! 🙏' / 'Spot kamu menunggu persetujuan.') — keduanya terdaftar di
  docs/ui-copy.md §2; jangan campur varian lain di layar ini.
-->

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import Offcanvas from 'bootstrap/js/dist/offcanvas'; // hanya komponen Offcanvas (bukan seluruh bundle)
import TriStateField from './TriStateField.vue';

const props = defineProps({
  active: { type: Boolean, default: false },
  pin: { type: Object, default: null },
  submitState: { type: String, default: 'idle' }, // 'idle' | 'pending' | 'success' | 'error'
});
const emit = defineEmits(['cancel', 'submit']);

// Pilihan jenis: nilai = nilai kolom `type` yang diizinkan (docs/api-contract.md §5)
const TYPE_OPTIONS = [
  { value: 'masjid_besar', label: 'Masjid Besar' },
  { value: 'musala', label: 'Musala' },
  { value: 'terminal', label: 'Terminal' },
  { value: 'spbu', label: 'SPBU' },
  { value: 'rest_area', label: 'Rest Area' },
];

// Label pendek sesuai instruksi owner (= label detail di docs/ui-copy.md §3).
// Opsi kosong 'Belum tahu' = null → di kartu detail tampil sebagai 'Belum ada info'.
const WATER_OPTIONS = [
  { value: 'kran_mandi', label: 'Kran mandi' },
  { value: 'wudhu_only', label: 'Wudhu saja' },
  { value: 'air_isi', label: 'Air isi' },
  { value: 'tidak_ada', label: 'Tidak ada' },
];

// C3 + C8: state form. `type` mulai KOSONG (tidak pernah dikarang); `women` null =
// 'Belum ada info' (default); `bike` false (default kontrak).
const form = reactive({
  name: '',
  type: '',
  water: '',
  hours: '',
  bike: false,
  women: null,
  free_shower: null, // v0.3.0: true / false / null = 'Belum ada info'
  can_sleep: null,
  safe_at_night: null,
  notes: '',
});

const offcanvasEl = ref(null);
const formEl = ref(null);
const successBackBtn = ref(null);

const formOpen = ref(false); // offcanvas form sedang terbuka
// submitState (prop dari parent): 'idle' | 'pending' | 'success' | 'error'.
// Sumber kebenaran yang JUJUR (umpan balik owner): layar sukses hanya tampil setelah
// database benar-benar berkata ya — bukan segera setelah tombol ditekan.
const formShown = computed(() => props.submitState !== 'success');
const submitted = computed(() => props.submitState === 'success');

let offcanvas = null;

// C1/C2: banner memakai props apa adanya — pin belum ada → 'Lanjut' disabled (jujur),
// pin sudah ada → teks konfirmasi 'Pin di titik ini?' dan tombol aktif.

function resetForm() {
  form.name = '';
  form.type = '';
  form.water = '';
  form.hours = '';
  form.bike = false;
  form.women = null; // kembali ke 'Belum ada info'
  form.free_shower = null;
  form.can_sleep = null;
  form.safe_at_night = null;
  form.notes = '';
  formOpen.value = false;
  // form dirender ulang lewat v-if, tapi bersihkan kelas validasi bila elemennya masih ada
  if (formEl.value) formEl.value.classList.remove('was-validated');
}

// C2: 'Lanjut' hanya membuka panel bila pin benar-benar ada
function openForm() {
  if (!props.pin || !offcanvas) return;
  formOpen.value = true;
  offcanvas.show();
}

// C4 + C5: validasi Bootstrap (required) lalu kirim payload — TANPA memanggil Supabase
function onSubmit() {
  const el = formEl.value;
  if (!el || !el.checkValidity()) {
    // nama kosong / hanya spasi (pattern) atau jenis belum dipilih memblokir submit;
    // Bootstrap menandai merah. Tanpa pattern, "   " lolos `required` lalu ditolak database.
    if (el) {
      el.classList.add('was-validated');
      nextTick(() => el.querySelector(':invalid')?.focus());
    }
    return;
  }
  emit('submit', {
    name: form.name.trim(),
    type: form.type,
    lat: props.pin.lat,
    lng: props.pin.lng,
    water: form.water || null, // 'Belum tahu' → null (tidak pernah nilai karangan)
    hours: form.hours.trim() || null,
    bike_parking: form.bike,
    women_friendly: form.women, // Ya / Tidak / Belum ada info → true / false / null
    free_shower: form.free_shower,
    can_sleep: form.can_sleep,
    safe_at_night: form.safe_at_night,
    notes: form.notes.trim() || null,
  });
  // C6 versi jujur: parent yang menulis ke database dan mengubah submitState —
  // 'success' baru menampilkan layar sukses; 'error' kembali ke form + spanduk merah.
}

// C7: 'Kembali ke peta' → tutup panel; event hidden di bawah yang emit cancel
function backToMap() {
  if (offcanvas) offcanvas.hide();
}

// Panel ditutup (tombol X, backdrop, atau Esc):
// - setelah sukses / error → akhiri alur (emit cancel; parent menutup + mereset, C7)
// - sebelum submit → kembali ke mode pin: banner tampil lagi, pin milik parent tetap ada
function onOffcanvasHidden() {
  formOpen.value = false;
  if (props.submitState === 'success' || props.submitState === 'error') {
    emit('cancel');
  }
}

// C6: fokus tombol kembali begitu layar sukses benar-benar tampil
watch(
  () => props.submitState,
  (state) => {
    if (state === 'success') {
      nextTick(() => {
        if (successBackBtn.value) successBackBtn.value.focus();
      });
    }
  },
);

// C1: X pada banner membatalkan seluruh alur tambah
function onCancel() {
  emit('cancel');
}

watch(
  () => props.active,
  (isActive) => {
    if (isActive) {
      if (formOpen.value && offcanvas) offcanvas.hide(); // alur diulang: tutup panel lama
      resetForm();
    } else if (formOpen.value && offcanvas) {
      offcanvas.hide(); // parent menutup alur
    }
  },
);

onMounted(() => {
  offcanvas = new Offcanvas(offcanvasEl.value);
  offcanvasEl.value.addEventListener('hidden.bs.offcanvas', onOffcanvasHidden);
});

onBeforeUnmount(() => {
  if (offcanvasEl.value) {
    offcanvasEl.value.removeEventListener('hidden.bs.offcanvas', onOffcanvasHidden);
  }
  if (offcanvas) {
    offcanvas.dispose();
    offcanvas = null;
  }
});
</script>

<template>
  <div>
    <!-- C1: selubung redup saat alur aktif — pointer-events none, peta tetap bisa diketuk (lane A) -->
    <div v-if="active" class="add-veil" aria-hidden="true"></div>

    <!-- C1 + C2: banner langkah 1 — teks status, 'Lanjut' (disabled sampai ada pin), X batal -->
    <div v-if="active && !formOpen" class="add-banner">
      <div class="d-flex align-items-start gap-2">
        <i class="bi bi-pin-map mt-1" aria-hidden="true"></i>
        <div class="pin-status flex-grow-1" role="status" aria-live="polite">
          <template v-if="pin">
            <div>Pin di titik ini?</div>
            <div class="add-coords">{{ pin.lat.toFixed(5) }}, {{ pin.lng.toFixed(5) }}</div>
          </template>
          <template v-else>Ketuk peta untuk menaruh pin</template>
        </div>
        <button type="button" class="add-close" aria-label="Batal" @click="onCancel">
          <i class="bi bi-x-lg" aria-hidden="true"></i>
        </button>
      </div>
      <!-- C2: disabled terlihat jelas sampai pin ada (juga terbaca oleh screen reader) -->
      <button type="button" class="btn btn-primary w-100 mt-2" :disabled="!pin" @click="openForm">
        Lanjut
      </button>
    </div>

    <!-- C2: offcanvas form — bottom di ponsel (<992px), panel kanan (end) di desktop (≥992px) -->
    <div
      ref="offcanvasEl"
      class="offcanvas offcanvas-bottom add-offcanvas"
      tabindex="-1"
      aria-labelledby="add-offcanvas-title"
    >
      <div class="offcanvas-header">
        <h2 class="offcanvas-title fs-5 fw-bold" id="add-offcanvas-title">Tambah spot</h2>
        <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Batal"></button>
      </div>
      <div class="offcanvas-body">
        <!-- Umpan balik owner: spanduk error yang jujur — form tetap terbuka agar bisa dicoba lagi -->
        <div v-if="submitState === 'error'" class="alert alert-danger py-2 mb-3" role="alert">
          Gagal mengirim. Periksa isian dan koneksi internet, lalu coba lagi.
        </div>
        <!-- C4: pola validasi Bootstrap — novalidate + was-validated saat submit -->
        <form
          v-if="formShown"
          ref="formEl"
          class="needs-validation"
          novalidate
          @submit.prevent="onSubmit"
        >
          <!-- C3: Nama spot — wajib -->
          <div class="mb-3">
            <label class="form-label" for="add-name">Nama spot</label>
            <input
              id="add-name"
              v-model="form.name"
              type="text"
              class="form-control"
              required
              pattern=".*\S.*"
              maxlength="120"
              placeholder="Nama masjid, musala, atau tempatnya"
            />
            <div class="invalid-feedback">Nama spot wajib diisi.</div>
          </div>

          <!-- C3: pilihan jenis — 5 radio chip, mulai kosong (tidak ada nilai bawaan) -->
          <fieldset class="mb-3">
            <legend class="form-label fs-6 mb-2">Jenis</legend>
            <div class="d-flex flex-wrap gap-2 type-row">
              <template v-for="opt in TYPE_OPTIONS" :key="opt.value">
                <input
                  type="radio"
                  class="btn-check"
                  name="add-type"
                  :id="'add-type-' + opt.value"
                  :value="opt.value"
                  v-model="form.type"
                  required
                />
                <label class="chip-btn" :for="'add-type-' + opt.value">{{ opt.label }}</label>
              </template>
              <div class="invalid-feedback">Pilih jenis spot.</div>
            </div>
          </fieldset>

          <!-- C3: Air — kosong 'Belum tahu' terkirim sebagai null -->
          <div class="mb-3">
            <label class="form-label" for="add-water">Air</label>
            <select id="add-water" v-model="form.water" class="form-select">
              <option value="">Belum tahu</option>
              <option v-for="opt in WATER_OPTIONS" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
          </div>

          <!-- C3: Jam buka — teks bebas, boleh kosong -->
          <div class="mb-3">
            <label class="form-label" for="add-hours">Jam buka</label>
            <input
              id="add-hours"
              v-model="form.hours"
              type="text"
              class="form-control"
              maxlength="60"
              placeholder="24 jam"
            />
          </div>

          <!-- C8: Parkir sepeda — switch, default false -->
          <div class="form-check form-switch mb-3 add-switch">
            <input class="form-check-input" type="checkbox" id="add-bike" v-model="form.bike" />
            <label class="form-check-label" for="add-bike">Parkir sepeda</label>
          </div>

          <!-- C8: Ramah perempuan — 3 status, default 'Belum ada info' (= null) -->
          <fieldset class="mb-3">
            <legend class="form-label fs-6 mb-2">Ramah perempuan</legend>
            <div class="d-flex flex-wrap gap-2">
              <input
                type="radio"
                class="btn-check"
                name="add-women"
                id="add-women-yes"
                :value="true"
                v-model="form.women"
              />
              <label class="chip-btn" for="add-women-yes">Ya</label>
              <input
                type="radio"
                class="btn-check"
                name="add-women"
                id="add-women-no"
                :value="false"
                v-model="form.women"
              />
              <label class="chip-btn" for="add-women-no">Tidak</label>
              <input
                type="radio"
                class="btn-check"
                name="add-women"
                id="add-women-unknown"
                :value="null"
                v-model="form.women"
              />
              <label class="chip-btn" for="add-women-unknown">Belum ada info</label>
            </div>
          </fieldset>

          <!-- v0.3.0: tiga status baru, default 'Belum ada info' (= null) -->
          <TriStateField v-model="form.free_shower" name="add-shower" label="Mandi gratis" />
          <TriStateField v-model="form.can_sleep" name="add-sleep" label="Boleh tidur" />
          <TriStateField v-model="form.safe_at_night" name="add-night" label="Aman malam" />

          <!-- C8: Catatan — teks etiket, boleh kosong -->
          <div class="mb-3">
            <label class="form-label" for="add-notes">Catatan</label>
            <textarea
              id="add-notes"
              v-model="form.notes"
              class="form-control"
              rows="2"
              maxlength="300"
              placeholder="Contoh: izin dulu ke marbot sebelum istirahat"
            ></textarea>
          </div>

          <div class="submit-row">
            <button
              type="submit"
              class="btn btn-primary add-submit"
              aria-describedby="add-reassurance"
              :disabled="submitState === 'pending'"
            >
              {{ submitState === 'pending' ? 'Mengirim…' : 'Kirim untuk ditinjau' }}
            </button>
            <p id="add-reassurance" class="add-reassurance mt-2 mb-0">
              Spot baru diperiksa dulu sebelum tampil di peta.
            </p>
          </div>
        </form>

        <!-- C6 + C7: layar sukses — HANYA setelah database mengonfirmasi (submitState) -->
        <div v-else class="text-center py-2">
          <div class="success-circle"><i class="bi bi-check2-circle" aria-hidden="true"></i></div>
          <h2 class="fw-bold fs-4">Terima kasih! 🙏</h2>
          <p class="mb-1">Spot kamu menunggu persetujuan.</p>
          <p class="add-reassurance mb-3">Spot baru diperiksa dulu sebelum tampil di peta.</p>
          <button
            ref="successBackBtn"
            type="button"
            class="btn btn-primary add-submit"
            @click="backToMap"
          >
            Kembali ke peta
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* C1: selubung redup — hanya menggelapkan UI di belakang banner; peta tetap bisa diketuk */
.add-veil {
  position: fixed;
  inset: 0;
  z-index: 1040;
  background: rgba(10, 25, 20, 0.3);
  pointer-events: none;
}

/* C1/C2: banner langkah 1 (gaya kartu banner board disetujui) */
.add-banner {
  position: fixed;
  top: var(--singgah-map-inset);
  left: 50%;
  transform: translateX(-50%);
  z-index: 1041;
  width: min(92vw, 440px);
  background: var(--bs-body-bg);
  border: 1px solid var(--bs-border-color);
  border-radius: var(--singgah-overlay-radius);
  box-shadow: 0 10px 30px rgba(18, 51, 44, 0.14);
  padding: 12px 14px;
  color: var(--bs-body-color);
  font-weight: 600;
  font-size: 0.9rem;
}
/* Desktop: kartu peta turun 14px dari tepi (bingkai halaman) — banner mengikutinya */
@media (min-width: 992px) {
  .add-banner {
    top: calc(var(--singgah-page-pad) + var(--singgah-map-inset));
  }
}
.add-banner .bi-pin-map {
  color: var(--bs-secondary-color);
}
.add-coords {
  font-size: 0.78rem;
  font-weight: 400;
  color: var(--bs-secondary-color);
  margin-top: 2px;
}
.add-close {
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  margin: -10px -10px -10px 0;
  border: 0;
  background: transparent;
  border-radius: 10px;
  color: var(--bs-secondary-color);
  display: flex;
  align-items: center;
  justify-content: center;
}
.add-close:hover {
  background: var(--bs-tertiary-bg);
  color: var(--bs-body-color);
}
.add-banner .btn {
  min-height: 44px;
  font-weight: 600;
}

/* C2: offcanvas form — bottom di ponsel (<992px, bawaan Bootstrap), end/kanan di desktop */
.add-offcanvas .form-label {
  font-weight: 600;
  font-size: 0.88rem;
}
.add-offcanvas .btn-close {
  min-width: 44px;
  min-height: 44px;
}
.add-offcanvas .btn {
  min-height: 44px;
  font-weight: 600;
}

/* Kolom isian (review estetika): selaras board — latar surface-2, radius 12, tinggi 46,
   fokus memakai warna merek (global main.css), placeholder redup */
.add-offcanvas .form-control,
.add-offcanvas .form-select {
  min-height: 46px;
  border-radius: 12px;
  border-color: var(--bs-border-color);
  background-color: var(--bs-tertiary-bg);
  color: var(--bs-body-color);
  padding-top: 0.55rem;
  padding-bottom: 0.55rem;
}
.add-offcanvas .form-control::placeholder {
  color: var(--bs-secondary-color);
}
.add-offcanvas .form-control:focus,
.add-offcanvas .form-select:focus {
  background-color: var(--bs-tertiary-bg);
}
.add-offcanvas textarea.form-control {
  min-height: 88px;
  resize: vertical;
}
.add-submit {
  min-width: 200px;
}
.add-reassurance {
  font-size: 0.82rem;
  color: var(--bs-secondary-color);
}

/* Baris switch: seluruh baris jadi target sentuh 44px (bukan hanya sakelarnya) */
.add-switch {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding-left: 0;
}
.add-switch .form-check-input {
  float: none;
  margin: 0;
  flex: 0 0 auto;
  width: 2.6em;
  height: 1.4em;
}
.add-switch .form-check-label {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  padding-left: 10px;
  min-height: 44px;
}

/* Chip pilihan (Jenis + Ramah perempuan): btn-check + label, gaya board disetujui */
.chip-btn {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--bs-border-color);
  background: var(--bs-body-bg);
  color: var(--bs-secondary-color);
  border-radius: 12px;
  padding: 9px 13px;
  font-size: 0.83rem;
  font-weight: 600;
  min-height: 44px;
  cursor: pointer;
}
.chip-btn:hover {
  background: var(--bs-tertiary-bg);
  color: var(--bs-body-color);
}
.btn-check:checked + .chip-btn {
  background: var(--bs-primary-bg-subtle);
  border-color: var(--bs-primary);
  color: var(--bs-primary-text-emphasis);
}
.btn-check:focus-visible + .chip-btn {
  outline: 0;
  box-shadow: 0 0 0 0.25rem rgba(var(--bs-primary-rgb), 0.25);
}
/* C3/C4: jenis wajib dipilih — chip + saran invalid muncul setelah form divalidasi */
.was-validated input.btn-check:invalid + .chip-btn {
  border-color: var(--bs-form-invalid-color);
}
.was-validated .type-row:has(input.btn-check:invalid) .invalid-feedback {
  display: block;
}

/* C6: lingkaran sukses (gaya board disetujui) */
.success-circle {
  width: 88px;
  height: 88px;
  border-radius: 50%;
  background: var(--bs-success-bg-subtle);
  color: var(--bs-success-text-emphasis);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 44px;
  margin: 24px auto 16px;
}

/* Modern retouch: focused contribution flow without changing its fields or payload. */
.add-banner {
  width: min(calc(100vw - 28px), 460px);
  padding: 14px;
  border-radius: 18px;
  border-color: var(--singgah-line);
  background: var(--singgah-card);
  box-shadow: var(--singgah-shadow);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
}
.add-banner .bi-pin-map {
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-top: 0 !important;
  border-radius: 11px;
  color: var(--singgah-teal);
  background: var(--singgah-primary-soft);
}
.pin-status {
  min-height: 40px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.add-banner .btn-primary {
  min-height: 48px;
  border-radius: 13px;
}
.add-offcanvas {
  color: var(--singgah-ink);
  background: var(--singgah-card);
}
.add-offcanvas .offcanvas-header {
  position: sticky;
  top: 0;
  z-index: 2;
  min-height: 72px;
  padding: 14px 20px;
  border-bottom: 1px solid var(--singgah-line);
  background: var(--singgah-card);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
}
.add-offcanvas .offcanvas-title {
  color: var(--singgah-ink);
  letter-spacing: -0.03em;
}
.add-offcanvas .offcanvas-body {
  padding: 20px;
}
.add-offcanvas .mb-3 {
  margin-bottom: 1.15rem !important;
}
.add-offcanvas .form-label {
  margin-bottom: 7px;
  color: var(--singgah-ink);
  font-size: 0.8rem;
  font-weight: 750;
}
.add-offcanvas .form-control,
.add-offcanvas .form-select {
  min-height: 50px;
  border-color: var(--singgah-line);
  border-radius: 14px;
  background-color: var(--singgah-surface-2);
  color: var(--singgah-ink);
}
.add-offcanvas textarea.form-control {
  min-height: 104px;
  line-height: 1.5;
}
.add-switch {
  min-height: 54px;
  padding: 5px 12px !important;
  border: 1px solid var(--singgah-line);
  border-radius: 14px;
  background: var(--singgah-surface-2);
}
.chip-btn {
  min-height: 46px;
  border-color: var(--singgah-line);
  border-radius: 13px;
  background: var(--singgah-card);
  color: var(--singgah-muted);
}
.btn-check:checked + .chip-btn {
  box-shadow: inset 0 0 0 1px var(--bs-primary);
}
.submit-row {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 4px;
  text-align: center;
}
.add-submit {
  width: min(100%, 240px);
  min-width: 0;
  min-height: 48px !important;
  border-radius: 13px;
}
.add-reassurance {
  max-width: 320px;
  color: var(--singgah-muted);
  line-height: 1.5;
}
.success-circle {
  width: 78px;
  height: 78px;
  margin-top: 18px;
  font-size: 38px;
  box-shadow: 0 10px 24px rgba(21, 128, 61, 0.13);
}

/* Penempatan offcanvas: bottom di ponsel <992px (bawaan), panel kanan di desktop ≥992px */
@media (min-width: 992px) {
  .add-offcanvas.offcanvas-bottom {
    top: 0;
    right: 0;
    bottom: auto;
    left: auto;
    width: 460px;
    height: 100dvh;
    max-height: none;
    border-top: 0;
    border-left: 1px solid var(--bs-border-color);
    transform: translateX(100%);
  }
  .add-offcanvas .submit-row {
    align-items: flex-end;
    text-align: right;
  }
  .add-offcanvas .add-submit {
    width: 190px;
  }
  .add-offcanvas.offcanvas-bottom.showing,
  .add-offcanvas.offcanvas-bottom.show,
  .add-offcanvas.offcanvas-bottom.show.hiding {
    transform: none;
  }
}
@media (max-width: 991.98px) {
  .add-offcanvas.offcanvas-bottom {
    height: auto;
    max-height: 92dvh;
    border-radius: 24px 24px 0 0;
  }
}
</style>
