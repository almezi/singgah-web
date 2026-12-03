// src/lib/deviceToken.js — token acak per perangkat untuk "Masih ada ✓" (v0.5.0, OQ-24).
// Bukan data pribadi dan bukan bukti identitas: hanya angka acak di localStorage.

const KEY = 'singgah-device';
let memoryToken = null; // dipakai bila localStorage tidak bisa dipakai (mis. mode privat)

// 32 karakter hex acak; cocok dengan aturan database ([A-Za-z0-9_-], 16–64 karakter)
export function makeToken(random = globalThis.crypto) {
  const bytes = new Uint8Array(16);
  if (random && typeof random.getRandomValues === 'function') random.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

const VALID = /^[A-Za-z0-9_-]{16,64}$/;

// getDeviceToken(storage?) → token yang sama setiap kali di perangkat ini
export function getDeviceToken(storage) {
  let store = storage;
  if (store === undefined) {
    try {
      store = globalThis.localStorage;
    } catch {
      store = null;
    }
  }
  try {
    const saved = store && store.getItem(KEY);
    if (saved && VALID.test(saved)) return saved; // nilai lokal bisa diubah orang: periksa bentuknya
    const fresh = makeToken();
    if (store) store.setItem(KEY, fresh);
    else memoryToken = memoryToken || fresh;
    return store ? fresh : memoryToken;
  } catch {
    memoryToken = memoryToken || makeToken();
    return memoryToken;
  }
}
