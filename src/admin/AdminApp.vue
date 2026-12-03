<!--
  src/admin/AdminApp.vue — kerangka halaman peninjau: gerbang login, tiga tab, tombol Keluar.
  Hanya pemilik (terdaftar di tabel admins, dicek lewat isAdmin()) yang melihat tab.
  Pengguna yang masuk tapi bukan admin hanya melihat pesan penolakan + Keluar.
-->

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
  { id: 'baru', label: 'Spot baru' },
  { id: 'saran', label: 'Saran perubahan' },
  { id: 'semua', label: 'Semua spot' },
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
  <div class="container py-4" style="max-width: 860px">
    <header class="d-flex align-items-center justify-content-between mb-3">
      <h1 class="h4 m-0">Singgah · Tinjau</h1>
      <button v-if="view === 'ready' || view === 'denied'" type="button" class="btn btn-outline-secondary btn-sm" @click="onSignOut">
        Keluar
      </button>
    </header>

    <p v-if="view === 'loading'" class="text-secondary">Memeriksa akses…</p>

    <div v-else-if="view === 'error'" class="alert alert-danger" role="alert">
      {{ errorText }}
      <button type="button" class="btn btn-sm btn-outline-danger ms-2" @click="checkAccess">Coba lagi</button>
    </div>

    <LoginForm v-else-if="view === 'login'" @signed-in="checkAccess" />

    <div v-else-if="view === 'denied'" class="alert alert-warning" role="alert">
      Akun ini tidak punya akses peninjau.
    </div>

    <template v-else>
      <ul class="nav nav-tabs mb-3" role="tablist">
        <li v-for="tab in TABS" :key="tab.id" class="nav-item" role="presentation">
          <button
            type="button"
            class="nav-link"
            :class="{ active: activeTab === tab.id }"
            role="tab"
            :aria-selected="activeTab === tab.id"
            @click="activeTab = tab.id"
          >
            {{ tab.label }}
          </button>
        </li>
      </ul>
      <NewSpotsTab v-if="activeTab === 'baru'" />
      <SuggestionsTab v-else-if="activeTab === 'saran'" />
      <AllSpotsTab v-else />
    </template>
  </div>
</template>
