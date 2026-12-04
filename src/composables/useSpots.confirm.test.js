// src/composables/useSpots.confirm.test.js — jumlah perangkat yang konfirmasi digabung ke spot (v0.5.0).
import { describe, expect, it, vi } from 'vitest';

vi.mock('../lib/supabase', () => ({
  loadApprovedSpots: vi.fn(async () => [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]),
  loadConfirmationCounts: vi.fn(async () => ({ a: 3 })),
  bumpVerified: vi.fn(async () => true),
  insertPendingSpot: vi.fn(),
  insertSuggestion: vi.fn(),
}));
import { useSpots } from './useSpots';

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('confirm_count', () => {
  it('load mengisi jumlah; spot tanpa data = 0', async () => {
    const { spots, load } = useSpots();
    await load();
    await tick();
    expect(spots.value.find((s) => s.id === 'a').confirm_count).toBe(3);
    expect(spots.value.find((s) => s.id === 'b').confirm_count).toBe(0);
  });
});
