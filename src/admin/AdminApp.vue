<!-- src/admin/AdminApp.vue — kerangka aman untuk semua keadaan halaman peninjau pemilik. -->
<script setup>
import { onMounted, ref } from 'vue';
import { getSession, isAdmin, signOut } from './api';
import LoginForm from './LoginForm.vue';
import NewSpotsTab from './NewSpotsTab.vue';
import SuggestionsTab from './SuggestionsTab.vue';
import AllSpotsTab from './AllSpotsTab.vue';

// 'loading' | 'login' | 'denied' | 'ready' | 'error'
const view = ref('loading');
const activeTab = ref('baru');
const errorText = ref('');

const TABS = [
  { id: 'baru', label: 'Spot baru', icon: 'bi-pin-map' },
  { id: 'saran', label: 'Saran perubahan', icon: 'bi-arrow-left-right' },
  { id: 'semua', label: 'Semua spot', icon: 'bi-search' },
];

// Cek sesi, lalu cek apakah pengguna ini admin. Gagal dicek = tidak ada akses (aman).
async function checkAccess() {
  view.value = 'loading';
  errorText.value = '';
  try {
    const session = await getSession();
    if (!session) {
      view.value = 'login';
      return;
    }
    view.value = (await isAdmin()) ? 'ready' : 'denied';
  } catch (err) {
    console.error('Gagal memeriksa akses:', err);
    errorText.value = 'Tidak bisa memeriksa akses. Periksa koneksi lalu coba lagi.';
    view.value = 'error';
  }
}

async function onSignOut() {
  try {
    await signOut();
  } catch (err) {
    console.error('Gagal keluar:', err);
  }
  view.value = 'login';
}

onMounted(checkAccess);
</script>

<template>
  <div class="admin-shell">
    <header class="admin-header">
      <div class="admin-brand">
        <span class="admin-brand__mark" aria-hidden="true">
          <i class="bi bi-geo-alt-fill"></i>
        </span>
        <div>
          <p class="admin-brand__name">Singgah</p>
          <h1 class="admin-brand__context">Panel pemilik</h1>
        </div>
      </div>

      <button
        v-if="view === 'ready' || view === 'denied'"
        type="button"
        class="btn btn-outline-secondary admin-sign-out"
        @click="onSignOut"
      >
        <i class="bi bi-box-arrow-right me-2" aria-hidden="true"></i>
        Keluar
      </button>
    </header>

    <main class="admin-main">
      <div v-if="view === 'loading'" class="admin-surface admin-surface--state">
        <div class="admin-state" role="status">
          <div class="admin-state__body">
            <span class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
            Memeriksa akses…
          </div>
        </div>
      </div>

      <div v-else-if="view === 'error'" class="admin-surface admin-surface--state">
        <div class="alert alert-danger mb-0" role="alert">
          <div class="admin-alert-row">
            <span>{{ errorText }}</span>
            <button type="button" class="btn btn-outline-danger" @click="checkAccess">
              Coba lagi
            </button>
          </div>
        </div>
      </div>

      <div v-else-if="view === 'login'" class="admin-surface admin-surface--state">
        <LoginForm @signed-in="checkAccess" />
      </div>

      <div v-else-if="view === 'denied'" class="admin-surface admin-surface--state">
        <div class="alert alert-warning mb-0" role="alert">
          Akun ini tidak punya akses peninjau.
        </div>
      </div>

      <div v-else class="admin-surface admin-workspace">
        <ul class="admin-tabs" role="tablist" aria-label="Bagian peninjauan">
          <li v-for="tab in TABS" :key="tab.id" role="presentation">
            <button
              :id="'admin-tab-' + tab.id"
              type="button"
              class="admin-tab"
              :aria-controls="'admin-panel-' + tab.id"
              :aria-selected="activeTab === tab.id"
              role="tab"
              @click="activeTab = tab.id"
            >
              <i
                class="bi me-2"
                :class="[tab.icon, { 'admin-tab__active-icon': activeTab === tab.id }]"
                aria-hidden="true"
              ></i>
              {{ tab.label }}
            </button>
          </li>
        </ul>

        <div
          :id="'admin-panel-' + activeTab"
          class="admin-tab-panel"
          role="tabpanel"
          :aria-labelledby="'admin-tab-' + activeTab"
          tabindex="0"
        >
          <NewSpotsTab v-if="activeTab === 'baru'" />
          <SuggestionsTab v-else-if="activeTab === 'saran'" />
          <AllSpotsTab v-else />
        </div>
      </div>
    </main>
  </div>
</template>
