// src/admin/main.js — memulai halaman peninjau (tinjau.html): CSS yang sama + AdminApp.

import { createApp } from 'vue';
import '@fontsource/plus-jakarta-sans/latin-400.css'; // font self-hosted (tanpa Google)
import '@fontsource/plus-jakarta-sans/latin-500.css'; // font self-hosted (tanpa Google)
import '@fontsource/plus-jakarta-sans/latin-600.css'; // font self-hosted (tanpa Google)
import '@fontsource/plus-jakarta-sans/latin-700.css'; // font self-hosted (tanpa Google)
import '@fontsource/plus-jakarta-sans/latin-800.css'; // font self-hosted (tanpa Google)
import '../assets/bootstrap-custom.scss';
import '../assets/icons.css';
import '../assets/main.css';
import './admin.css';
import AdminApp from './AdminApp.vue';

// Tema awal dari pilihan yang sama dengan aplikasi publik (hindari kedipan)
const savedTheme = localStorage.getItem('singgah-theme');
if (savedTheme === 'dark' || savedTheme === 'light') {
  document.documentElement.setAttribute('data-bs-theme', savedTheme);
}

createApp(AdminApp).mount('#admin-app');
