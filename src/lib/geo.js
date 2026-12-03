// src/lib/geo.js — hitungan jarak dan rute GPX (v0.4.0, OQ-23). Fungsi murni: tanpa Vue, tanpa Supabase.
// Jarak = garis lurus (bukan jalan). Rute = array titik { lat, lng }.

const EARTH_KM = 6371;
const RAD = Math.PI / 180;
export const MAX_ROUTE_POINTS = 5000;

// Jarak garis lurus antara dua titik, dalam km (haversine)
export function distanceKm(a, b) {
  const dLat = (b.lat - a.lat) * RAD;
  const dLng = (b.lng - a.lng) * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

// Spot terurut dari yang terdekat ke `pos`. Spot tanpa koordinat valid ditaruh paling akhir.
export function sortByDistance(spots, pos) {
  const keyed = spots.map((spot) => {
    const lat = Number(spot.lat);
    const lng = Number(spot.lng);
    const d = Number.isFinite(lat) && Number.isFinite(lng) ? distanceKm(pos, { lat, lng }) : Infinity;
    return { spot, d };
  });
  keyed.sort((x, y) => x.d - y.d);
  return keyed.map((k) => k.spot);
}

// Ambil atribut dari teks tag, mis. lat="-7.8" atau lat='-7.8'
function attr(tag, name) {
  const m = new RegExp('\\b' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')').exec(tag);
  return m ? Number(m[1] ?? m[2]) : NaN;
}

// Titik dari satu jenis tag (trkpt / rtept); titik tidak valid dilewati
function pointsOf(text, tagName) {
  const points = [];
  const re = new RegExp('<' + tagName + '\\b[^>]*>', 'g');
  for (const m of text.matchAll(re)) {
    const lat = attr(m[0], 'lat');
    const lng = attr(m[0], 'lon');
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
      points.push({ lat, lng });
    }
  }
  return points;
}

// Kurangi titik sampai paling banyak `max`, titik terakhir tetap ada
function thin(points, max) {
  if (points.length <= max) return points;
  const step = (points.length - 1) / (max - 1);
  const out = [];
  for (let i = 0; i < max; i++) out.push(points[Math.round(i * step)]);
  return out;
}

// parseGpx(text) → [{ lat, lng }]. Memakai <trkpt>, kalau tidak ada baru <rtept>.
// Hanya angka lat/lon yang dibaca; teks berkas tidak pernah ditampilkan sebagai HTML.
// Melempar Error bila tidak ada minimal 2 titik valid.
export function parseGpx(text) {
  const source = typeof text === 'string' ? text : '';
  let points = pointsOf(source, 'trkpt');
  if (points.length === 0) points = pointsOf(source, 'rtept');
  if (points.length < 2) throw new Error('Berkas GPX tidak bisa dibaca.');
  return thin(points, MAX_ROUTE_POINTS);
}

// Jarak kumulatif (km) tiap titik dari awal rute; disimpan per array rute
const cumCache = new WeakMap();
function cumulative(route) {
  let cum = cumCache.get(route);
  if (!cum) {
    cum = [0];
    for (let i = 1; i < route.length; i++) cum.push(cum[i - 1] + distanceKm(route[i - 1], route[i]));
    cumCache.set(route, cum);
  }
  return cum;
}

// Titik terdekat pada garis rute: { distKm (jarak ke garis), alongKm (jarak dari awal rute) }
// Per ruas dipakai proyeksi datar lokal (cukup akurat untuk puluhan km).
function nearestOnRoute(point, route) {
  const cum = cumulative(route);
  const kx = Math.cos(point.lat * RAD) * 111.32; // km per derajat bujur
  const ky = 110.57; // km per derajat lintang
  let best = { distKm: Infinity, alongKm: 0 };
  for (let i = 0; i < route.length - 1; i++) {
    const ax = (route[i].lng - point.lng) * kx;
    const ay = (route[i].lat - point.lat) * ky;
    const bx = (route[i + 1].lng - point.lng) * kx;
    const by = (route[i + 1].lat - point.lat) * ky;
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len2));
    const d = Math.hypot(ax + t * dx, ay + t * dy);
    if (d < best.distKm) best = { distKm: d, alongKm: cum[i] + t * (cum[i + 1] - cum[i]) };
  }
  return best;
}

export function distanceToRouteKm(point, route) {
  return nearestOnRoute(point, route).distKm;
}

export function alongRouteKm(point, route) {
  return nearestOnRoute(point, route).alongKm;
}

// Spot dalam koridor (≤ corridorKm dari garis), di depan fromKm, sampai maxKm ke depan,
// urut mengikuti rute. aheadKm = jarak di depan fromKm. Spot tanpa koordinat valid dilewati.
export function spotsAlongRoute(spots, route, { fromKm = 0, maxKm = 50, corridorKm = 3 } = {}) {
  if (!route || route.length < 2) return [];
  const items = [];
  for (const spot of spots) {
    const lat = Number(spot.lat);
    const lng = Number(spot.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const { distKm, alongKm } = nearestOnRoute({ lat, lng }, route);
    const aheadKm = alongKm - fromKm;
    if (distKm <= corridorKm && aheadKm >= 0 && aheadKm <= maxKm) items.push({ spot, alongKm, aheadKm });
  }
  items.sort((a, b) => a.alongKm - b.alongKm);
  return items;
}
