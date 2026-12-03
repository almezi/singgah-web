<!-- src/admin/LoginForm.vue — form masuk pemilik; memberi tahu AdminApp setelah sesi berhasil dibuat. -->
<script setup>
import { ref } from 'vue';
import { signIn } from './api.js';

const emit = defineEmits(['signed-in']);

const email = ref('');
const password = ref('');
const loading = ref(false);
const errorText = ref('');

async function onSubmit() {
  if (loading.value) return;
  errorText.value = '';
  loading.value = true;
  try {
    await signIn(email.value.trim(), password.value);
    emit('signed-in');
  } catch (err) {
    // 400 = email/kata sandi salah; selain itu (jaringan, config) pesan umum agar jujur.
    const wrong = err && (err.status === 400 || /invalid login/i.test(err.message || ''));
    errorText.value = wrong
      ? 'Email atau kata sandi salah.'
      : 'Tidak bisa masuk sekarang. Periksa koneksi lalu coba lagi.';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <form class="admin-login" novalidate @submit.prevent="onSubmit">
    <div class="admin-login__intro">
      <h2>Masuk pemilik</h2>
      <p>Masuk untuk meninjau spot dan saran sebelum perubahan tampil di peta.</p>
    </div>

    <div class="mb-3">
      <label for="admin-email" class="form-label">Email</label>
      <input
        id="admin-email"
        v-model="email"
        type="email"
        class="form-control"
        autocomplete="username"
        required
        :disabled="loading"
      />
    </div>

    <div class="mb-3">
      <label for="admin-password" class="form-label">Kata sandi</label>
      <input
        id="admin-password"
        v-model="password"
        type="password"
        class="form-control"
        autocomplete="current-password"
        required
        :disabled="loading"
      />
    </div>

    <div v-if="errorText" class="alert alert-danger py-2" role="alert">{{ errorText }}</div>

    <button
      type="submit"
      class="btn btn-primary admin-login__submit"
      :disabled="loading || !email || !password"
    >
      <span v-if="loading" class="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
      {{ loading ? 'Memproses…' : 'Masuk' }}
    </button>
  </form>
</template>
