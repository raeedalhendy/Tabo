// utils/geo.js
// Helpers لاستخراج وتطبيع الإحداثيات من مصادر مختلفة

export const toNumberOrNull = (v) => {
  if (v === undefined || v === null) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') {
    const t = v.trim();
    if (t === '') return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }
  return null;
};

export const isLatLngString = (s) => {
  if (!s || typeof s !== 'string') return false;
  return /^\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*$/.test(s);
};

/**
 * parseCoordsFromString
 * يحاول قراءة إحداثيات من سلاسل متعددة: JSON arrays/objects, POINT(lng lat), "lat,lng", "lat lng"
 * يعيد { latitude, longitude } أو null
 */
export const parseCoordsFromString = (s) => {
  if (!s || typeof s !== 'string') return null;

  // 1) JSON decode (array أو object)
  try {
    const maybe = JSON.parse(s);
    if (Array.isArray(maybe) && maybe.length >= 2) {
      const a = Number(maybe[0]), b = Number(maybe[1]);
      if (Number.isFinite(a) && Number.isFinite(b)) {
        // GeoJSON عادة [lng, lat]
        return { latitude: Number(b), longitude: Number(a) };
      }
    } else if (typeof maybe === 'object' && maybe !== null) {
      if (Array.isArray(maybe.coordinates) && maybe.coordinates.length >= 2) {
        const a = Number(maybe.coordinates[0]), b = Number(maybe.coordinates[1]);
        if (Number.isFinite(a) && Number.isFinite(b)) return { latitude: Number(b), longitude: Number(a) };
      }
      if (maybe.lat !== undefined && maybe.lng !== undefined) {
        const la = toNumberOrNull(maybe.lat), lo = toNumberOrNull(maybe.lng);
        if (la !== null && lo !== null) return { latitude: la, longitude: lo };
      }
    }
  } catch (e) {
    // ليس JSON — تابع
  }

  // 2) POINT(lng lat)
  const pointMatch = s.match(/POINT\s*\(\s*([-\d\.]+)\s+([-\d\.]+)\s*\)/i);
  if (pointMatch) {
    const lng = Number(pointMatch[1]), lat = Number(pointMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng)) return { latitude: lat, longitude: lng };
  }

  // 3) "lat,lng" or "lng,lat"
  const csvMatch = s.match(/(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)/);
  if (csvMatch) {
    const a = Number(csvMatch[1]), b = Number(csvMatch[2]);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      // لو a بين -90..90 نعتبره lat أولاً
      if (Math.abs(a) <= 90 && Math.abs(b) <= 180) return { latitude: a, longitude: b };
      return { latitude: b, longitude: a };
    }
  }

  // 4) "lat lng" (space separated)
  const spaceMatch = s.match(/(-?\d+\.?\d*)\s+(-?\d+\.?\d*)/);
  if (spaceMatch) {
    const a = Number(spaceMatch[1]), b = Number(spaceMatch[2]);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      if (Math.abs(a) <= 90 && Math.abs(b) <= 180) return { latitude: a, longitude: b };
      return { latitude: b, longitude: a };
    }
  }

  return null;
};

/**
 * normalizeCoords
 * يأخذ مدخلات latitude/longitude أو address (string) ويرجع { latitude, longitude, source }
 * source: 'props' | 'address' | null
 */
export const normalizeCoords = (latitude, longitude, address) => {
  const pLat = toNumberOrNull(latitude);
  const pLng = toNumberOrNull(longitude);
  if (pLat !== null && pLng !== null) return { latitude: pLat, longitude: pLng, source: 'props' };

  const fromAddr = parseCoordsFromString(address);
  if (fromAddr) return { latitude: fromAddr.latitude, longitude: fromAddr.longitude, source: 'address' };

  return { latitude: null, longitude: null, source: null };
};
