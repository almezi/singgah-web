// src/lib/deviceToken.test.js — tes token perangkat: bentuk, stabil, tahan nilai rusak dan storage mati.
import { describe, expect, it } from 'vitest';
import { getDeviceToken, makeToken } from './deviceToken';

const fakeStorage = (initial = {}) => {
  const data = { ...initial };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => (data[k] = v), data };
};

describe('makeToken', () => {
  it('32 karakter hex, berbeda tiap kali', () => {
    const a = makeToken();
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(makeToken()).not.toBe(a);
  });
  it('tetap jalan tanpa crypto', () => {
    expect(makeToken(null)).toMatch(/^[0-9a-f]{32}$/);
  });
});

describe('getDeviceToken', () => {
  it('membuat lalu memakai ulang token yang sama', () => {
    const s = fakeStorage();
    const first = getDeviceToken(s);
    expect(getDeviceToken(s)).toBe(first);
    expect(s.data['singgah-device']).toBe(first);
  });
  it('mengganti nilai tersimpan yang bentuknya salah', () => {
    const s = fakeStorage({ 'singgah-device': 'x<script>' });
    const t = getDeviceToken(s);
    expect(t).toMatch(/^[0-9a-f]{32}$/);
    expect(s.data['singgah-device']).toBe(t);
  });
  it('storage yang melempar error: tetap memberi token yang stabil', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    const t = getDeviceToken(broken);
    expect(t).toMatch(/^[0-9a-f]{32}$/);
    expect(getDeviceToken(broken)).toBe(t);
  });
  it('tanpa storage sama sekali', () => {
    const t = getDeviceToken(null);
    expect(t).toMatch(/^[0-9a-f]{32}$/);
    expect(getDeviceToken(null)).toBe(t);
  });
});
