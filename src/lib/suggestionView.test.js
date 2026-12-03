// src/lib/suggestionView.test.js — tes Vitest untuk changedFields (helper murni, lane L).

import { describe, expect, it } from 'vitest';
import { SUGGEST_FIELDS, changedFields } from './suggestionView';

const spot = {
  water: 'kran_mandi',
  hours: '24 jam',
  bike_parking: true,
  women_friendly: null,
  notes: null,
};

describe('changedFields', () => {
  it('mengembalikan {} bila tidak ada yang berubah', () => {
    expect(changedFields(spot, { ...spot })).toEqual({});
  });

  it('melaporkan satu field yang berubah saja', () => {
    expect(changedFields(spot, { ...spot, hours: '06.00–22.00' })).toEqual({ hours: '06.00–22.00' });
  });

  it('melaporkan true → false sebagai perubahan nyata', () => {
    expect(changedFields(spot, { ...spot, bike_parking: false })).toEqual({ bike_parking: false });
  });

  it('melaporkan nilai baru untuk current null', () => {
    expect(changedFields(spot, { ...spot, women_friendly: true })).toEqual({ women_friendly: true });
  });

  it('string kosong vs current null = tidak berubah', () => {
    expect(changedFields(spot, { ...spot, notes: '' })).toEqual({});
  });

  it('kunci yang tidak ada di form = tidak berubah', () => {
    expect(changedFields(spot, {})).toEqual({});
    expect(changedFields(spot, { hours: undefined })).toEqual({});
  });

  it('field baru v0.3.0: null → true adalah perubahan, null → null bukan', () => {
    expect(SUGGEST_FIELDS).toEqual(expect.arrayContaining(['free_shower', 'can_sleep', 'safe_at_night']));
    expect(changedFields(spot, { can_sleep: true })).toEqual({ can_sleep: true });
    expect(changedFields(spot, { can_sleep: null })).toEqual({});
    expect(changedFields({ ...spot, free_shower: true }, { free_shower: false })).toEqual({
      free_shower: false,
    });
  });
});
