// src/lib/spotView.test.js — tes untuk helper tampilan spot (nilai kosong, waktu relatif, label).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TRUST_FIELDS,
  TYPE_CHIPS,
  UNKNOWN_LABEL,
  confirmedText,
  isUnknown,
  matchesFlags,
  matchesNeed,
  relTime,
  triLabel,
  verifyText,
} from './spotView';

describe('isUnknown', () => {
  it('mengembalikan "Belum ada info" untuk null, undefined, dan string kosong', () => {
    expect(isUnknown(null)).toBe(UNKNOWN_LABEL);
    expect(isUnknown(undefined)).toBe(UNKNOWN_LABEL);
    expect(isUnknown('')).toBe(UNKNOWN_LABEL);
  });

  it('mempertahankan nilai yang ada, termasuk false dan 0', () => {
    expect(isUnknown('24 jam')).toBe('24 jam');
    expect(isUnknown(false)).toBe(false);
    expect(isUnknown(0)).toBe(0);
  });
});

describe('relTime / verifyText', () => {
  const NOW = new Date('2026-11-24T12:00:00Z');
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  const ago = (ms) => new Date(NOW.getTime() - ms).toISOString();
  const HOUR = 3600 * 1000;

  it('null untuk tanggal kosong', () => {
    expect(relTime(null)).toBeNull();
    expect(relTime('')).toBeNull();
  });

  it('"baru saja" di bawah satu jam', () => {
    expect(relTime(ago(5 * 60 * 1000))).toBe('baru saja');
  });

  it('jam dan hari', () => {
    expect(relTime(ago(2 * HOUR))).toBe('2 jam lalu');
    expect(relTime(ago(3 * 24 * HOUR))).toBe('3 hari lalu');
  });

  it('tanggal di masa depan tidak negatif', () => {
    expect(relTime(ago(-HOUR))).toBe('baru saja');
  });

  it('verifyText', () => {
    expect(verifyText(null)).toBe('Belum diverifikasi');
    expect(verifyText(ago(2 * HOUR))).toBe('Diverifikasi 2 jam lalu');
  });
});

describe('TYPE_CHIPS', () => {
  it('"Semua" dulu, lalu lima jenis', () => {
    expect(TYPE_CHIPS).toHaveLength(6);
    expect(TYPE_CHIPS[0]).toEqual({ value: '', label: 'Semua' });
  });
});

describe('confirmedText', () => {
  const NOW = new Date('2026-12-03T12:00:00Z').getTime();
  const DAY = 86400000;
  const ago = (ms) => new Date(NOW - ms).toISOString();

  it('kosong → Belum diverifikasi', () => {
    expect(confirmedText(null, NOW)).toBe('Belum diverifikasi');
    expect(confirmedText('', NOW)).toBe('Belum diverifikasi');
  });

  it('kurang dari sehari → hari ini', () => {
    expect(confirmedText(ago(5 * 3600 * 1000), NOW)).toBe('Dikonfirmasi hari ini');
    expect(confirmedText(ago(-3600 * 1000), NOW)).toBe('Dikonfirmasi hari ini');
  });

  it('N hari lalu', () => {
    expect(confirmedText(ago(DAY), NOW)).toBe('Dikonfirmasi 1 hari lalu');
    expect(confirmedText(ago(3 * DAY + 1000), NOW)).toBe('Dikonfirmasi 3 hari lalu');
  });
});

describe('triLabel', () => {
  it('true, false, dan kosong', () => {
    expect(triLabel(true)).toBe('Ya');
    expect(triLabel(false)).toBe('Tidak');
    expect(triLabel(null)).toBe(UNKNOWN_LABEL);
    expect(triLabel(undefined)).toBe(UNKNOWN_LABEL);
  });
});

describe('TRUST_FIELDS / matchesFlags', () => {
  it('tiga kolom baru', () => {
    expect(TRUST_FIELDS.map((f) => f.key)).toEqual(['free_shower', 'can_sleep', 'safe_at_night']);
  });

  it('tanpa chip: semua lolos', () => {
    expect(matchesFlags({}, [])).toBe(true);
  });

  it('hanya true yang lolos; false dan null tidak', () => {
    expect(matchesFlags({ can_sleep: true }, ['can_sleep'])).toBe(true);
    expect(matchesFlags({ can_sleep: false }, ['can_sleep'])).toBe(false);
    expect(matchesFlags({ can_sleep: null }, ['can_sleep'])).toBe(false);
    expect(matchesFlags({}, ['can_sleep'])).toBe(false);
  });

  it('beberapa chip harus terpenuhi semua', () => {
    const spot = { can_sleep: true, free_shower: false };
    expect(matchesFlags(spot, ['can_sleep', 'free_shower'])).toBe(false);
  });
});

describe('matchesNeed', () => {
  it('tanpa kebutuhan: semua lolos', () => {
    expect(matchesNeed({}, '')).toBe(true);
  });

  it('mandi: free_shower true atau kran mandi', () => {
    expect(matchesNeed({ free_shower: true }, 'mandi')).toBe(true);
    expect(matchesNeed({ water: 'kran_mandi' }, 'mandi')).toBe(true);
    expect(matchesNeed({ free_shower: false, water: 'wudhu_only' }, 'mandi')).toBe(false);
    expect(matchesNeed({ free_shower: null, water: null }, 'mandi')).toBe(false);
  });

  it('tidur: hanya can_sleep true', () => {
    expect(matchesNeed({ can_sleep: true }, 'tidur')).toBe(true);
    expect(matchesNeed({ can_sleep: false }, 'tidur')).toBe(false);
    expect(matchesNeed({ can_sleep: null }, 'tidur')).toBe(false);
  });

  it('salat: masjid besar dan musala saja', () => {
    expect(matchesNeed({ type: 'masjid_besar' }, 'salat')).toBe(true);
    expect(matchesNeed({ type: 'musala' }, 'salat')).toBe(true);
    expect(matchesNeed({ type: 'spbu' }, 'salat')).toBe(false);
  });

  it('air: nilai air yang diketahui selain "tidak ada"', () => {
    expect(matchesNeed({ water: 'wudhu_only' }, 'air')).toBe(true);
    expect(matchesNeed({ water: 'air_isi' }, 'air')).toBe(true);
    expect(matchesNeed({ water: 'tidak_ada' }, 'air')).toBe(false);
    expect(matchesNeed({ water: null }, 'air')).toBe(false);
  });
});
