// src/composables/useRoute.js — rute GPX milik pengguna (v0.4.0, OQ-23). Hanya di memori:
// muat ulang halaman = rute hilang. Berkas dibaca di browser, tidak pernah diunggah.

import { ref } from 'vue';
import { parseGpx } from '../lib/geo';
import { showToast } from '../lib/toast';

export const MAX_GPX_BYTES = 5 * 1024 * 1024; // 5 MB

const route = ref(null); // [{ lat, lng }] atau null

// loadFile(file) → true bila rute terpasang; gagal → toast + false (rute lama tetap)
async function loadFile(file) {
  if (!file) return false;
  if (file.size > MAX_GPX_BYTES) {
    showToast('Berkas terlalu besar (maksimal 5 MB).');
    return false;
  }
  try {
    route.value = parseGpx(await file.text());
    return true;
  } catch {
    showToast('Berkas GPX tidak bisa dibaca.');
    return false;
  }
}

function clear() {
  route.value = null;
}

export function useRoute() {
  return { route, loadFile, clear };
}
