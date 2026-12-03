// src/composables/useRoute.test.js — tes muat berkas GPX: sukses, terlalu besar, rusak, hapus.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../lib/toast', () => ({ showToast: vi.fn() }));
import { showToast } from '../lib/toast';
import { MAX_GPX_BYTES, useRoute } from './useRoute';

const { route, loadFile, clear } = useRoute();
const GPX = '<gpx><trkpt lat="1" lon="2"/><trkpt lat="3" lon="4"/></gpx>';
const fakeFile = (text, size = text.length) => ({ size, text: async () => text });

beforeEach(() => {
  clear();
  showToast.mockClear();
});

describe('useRoute', () => {
  it('memuat berkas yang benar', async () => {
    expect(await loadFile(fakeFile(GPX))).toBe(true);
    expect(route.value).toHaveLength(2);
  });

  it('menolak berkas terlalu besar tanpa membacanya', async () => {
    const file = { size: MAX_GPX_BYTES + 1, text: vi.fn() };
    expect(await loadFile(file)).toBe(false);
    expect(file.text).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith('Berkas terlalu besar (maksimal 5 MB).');
  });

  it('berkas rusak: toast, rute lama tetap', async () => {
    await loadFile(fakeFile(GPX));
    expect(await loadFile(fakeFile('<html/>'))).toBe(false);
    expect(showToast).toHaveBeenCalledWith('Berkas GPX tidak bisa dibaca.');
    expect(route.value).toHaveLength(2);
  });

  it('clear menghapus rute', async () => {
    await loadFile(fakeFile(GPX));
    clear();
    expect(route.value).toBeNull();
  });
});
