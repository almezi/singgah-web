// src/lib/geo.test.js — tes untuk jarak, parser GPX, dan hitungan koridor rute.
import { describe, expect, it } from 'vitest';
import {
  MAX_ROUTE_POINTS,
  alongRouteKm,
  distanceKm,
  distanceToRouteKm,
  parseGpx,
  sortByDistance,
  spotsAlongRoute,
} from './geo';

// Rute lurus ke timur di khatulistiwa: 0,1° bujur ≈ 11,13 km per ruas
const route = [
  { lat: 0, lng: 0 },
  { lat: 0, lng: 0.1 },
  { lat: 0, lng: 0.2 },
];
const KM_PER_DEG = 111.19; // 1° di khatulistiwa (R = 6371)

describe('distanceKm', () => {
  it('nol untuk titik yang sama', () => {
    expect(distanceKm({ lat: -7.8, lng: 110.4 }, { lat: -7.8, lng: 110.4 })).toBe(0);
  });
  it('1° lintang ≈ 111 km', () => {
    expect(distanceKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(KM_PER_DEG, 0);
  });
});

describe('sortByDistance', () => {
  it('terdekat dulu; koordinat rusak paling akhir', () => {
    const spots = [
      { id: 'jauh', lat: 1, lng: 0 },
      { id: 'rusak', lat: null, lng: 'x' },
      { id: 'dekat', lat: 0.01, lng: 0 },
    ];
    expect(sortByDistance(spots, { lat: 0, lng: 0 }).map((s) => s.id)).toEqual(['dekat', 'jauh', 'rusak']);
  });
});

describe('parseGpx', () => {
  const gpx = (pts, tag = 'trkpt') =>
    `<?xml version="1.0"?><gpx><trk><trkseg>${pts
      .map(([la, lo]) => `<${tag} lat="${la}" lon="${lo}"><ele>1</ele></${tag}>`)
      .join('')}</trkseg></trk></gpx>`;

  it('membaca titik trkpt', () => {
    expect(parseGpx(gpx([[-7.8, 110.3], [-7.9, 110.4]]))).toEqual([
      { lat: -7.8, lng: 110.3 },
      { lat: -7.9, lng: 110.4 },
    ]);
  });
  it('memakai rtept bila tidak ada trkpt, dan tanda kutip tunggal', () => {
    const text = "<gpx><rte><rtept lat='1' lon='2'/><rtept lat='3' lon='4'/></rte></gpx>";
    expect(parseGpx(text)).toHaveLength(2);
  });
  it('melewati titik tidak valid', () => {
    const text = gpx([[1, 2], [999, 2], [3, 4]]).replace('lat="3"', 'lat="abc"');
    expect(() => parseGpx(text)).toThrow('Berkas GPX tidak bisa dibaca.');
  });
  it('melempar bila kosong, bukan GPX, atau hanya satu titik', () => {
    expect(() => parseGpx('')).toThrow();
    expect(() => parseGpx('<html></html>')).toThrow();
    expect(() => parseGpx(gpx([[1, 2]]))).toThrow();
    expect(() => parseGpx(null)).toThrow();
  });
  it('mengurangi titik berlebih, titik pertama dan terakhir tetap', () => {
    const many = Array.from({ length: 12000 }, (_, i) => [i / 1000, 0]);
    const out = parseGpx(gpx(many));
    expect(out).toHaveLength(MAX_ROUTE_POINTS);
    expect(out[0].lat).toBe(0);
    expect(out[out.length - 1].lat).toBeCloseTo(11.999, 3);
  });
});

describe('jarak ke rute', () => {
  it('titik di atas rute berjarak 0 dan along sesuai posisi', () => {
    const p = { lat: 0, lng: 0.1 };
    expect(distanceToRouteKm(p, route)).toBeCloseTo(0, 3);
    expect(alongRouteKm(p, route)).toBeCloseTo(0.1 * KM_PER_DEG, 1);
  });
  it('titik di samping rute: jarak tegak lurus', () => {
    const p = { lat: 0.01, lng: 0.05 };
    expect(distanceToRouteKm(p, route)).toBeCloseTo(0.01 * KM_PER_DEG, 1);
    expect(alongRouteKm(p, route)).toBeCloseTo(0.05 * KM_PER_DEG, 1);
  });
  it('titik sebelum awal rute dijepit ke awal', () => {
    expect(alongRouteKm({ lat: 0, lng: -0.05 }, route)).toBeCloseTo(0, 3);
  });
});

describe('spotsAlongRoute', () => {
  const spots = [
    { id: 'c', lat: 0.001, lng: 0.19 }, // di koridor, jauh di depan
    { id: 'a', lat: 0.001, lng: 0.02 }, // di koridor, dekat awal
    { id: 'far', lat: 0.1, lng: 0.1 }, // ±11 km dari garis: di luar koridor
    { id: 'b', lat: -0.002, lng: 0.1 }, // di koridor, tengah
    { id: 'bad', lat: 'x', lng: null },
  ];

  it('urut mengikuti rute, hanya dalam koridor', () => {
    const out = spotsAlongRoute(spots, route, { maxKm: 100 });
    expect(out.map((i) => i.spot.id)).toEqual(['a', 'b', 'c']);
  });
  it('hanya yang di depan fromKm dan sampai maxKm', () => {
    const from = 0.05 * KM_PER_DEG;
    const out = spotsAlongRoute(spots, route, { fromKm: from, maxKm: 10 });
    expect(out.map((i) => i.spot.id)).toEqual(['b']);
    expect(out[0].aheadKm).toBeCloseTo(0.05 * KM_PER_DEG, 0);
  });
  it('rute kosong atau satu titik: tanpa hasil', () => {
    expect(spotsAlongRoute(spots, [])).toEqual([]);
    expect(spotsAlongRoute(spots, [{ lat: 0, lng: 0 }])).toEqual([]);
  });
});
