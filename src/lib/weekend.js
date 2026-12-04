export const MAX_PLACES = 10;
const R_EARTH = 6371;

const PROFILES = {
  city: { lo: 18, hi: 26 },
  mountains: { lo: 12, hi: 22 },
  beach: { lo: 26, hi: 34 },
};

function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

// день недели считаем в UTC, чтобы часовой пояс компьютера не влиял
export function nextWeekend(todayISO) {
  const [y, m, d] = todayISO.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 вс … 6 сб
  if (dow === 6) return [todayISO, addDays(todayISO, 1)];
  if (dow === 0) return [todayISO];
  const sat = 6 - dow;
  return [addDays(todayISO, sat), addDays(todayISO, sat + 1)];
}

export function buildForecastUrl(places, startISO, endISO) {
  if (!places || places.length === 0) return null;
  const lat = places.map((p) => p.lat).join(',');
  const lon = places.map((p) => p.lon).join(',');
  const daily = 'temperature_2m_max,precipitation_probability_max,sunshine_duration,wind_speed_10m_max';
  return `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&daily=${daily}&timezone=Asia/Almaty&start_date=${startISO}&end_date=${endISO}`;
}

export function normalizeResponse(json) {
  if (json == null) return [];
  return Array.isArray(json) ? json : [json];
}

const pick = (arr, i) => (Array.isArray(arr) && arr[i] != null ? arr[i] : null);

export function toDays(location, dates) {
  const d = location?.daily;
  if (!d || !Array.isArray(d.time)) return [];
  const days = [];
  for (const date of dates) {
    const i = d.time.indexOf(date);
    if (i === -1) continue;
    days.push({
      date,
      tmax: pick(d.temperature_2m_max, i),
      rainProb: pick(d.precipitation_probability_max, i),
      sunSec: pick(d.sunshine_duration, i),
      windMax: pick(d.wind_speed_10m_max, i),
    });
  }
  return days;
}

function tempPoints(t, profile) {
  if (t == null) return 0;
  const { lo, hi } = PROFILES[profile];
  if (t >= lo && t <= hi) return 40;
  const off = t < lo ? lo - t : t - hi;
  return Math.max(0, 40 - 4 * off);
}

function windPoints(w) {
  if (w == null) return 0;
  if (w <= 20) return 10;
  if (w >= 50) return 0;
  return (10 * (50 - w)) / 30;
}

export function dayScore(day, profile) {
  const rain = day.rainProb == null ? 0 : 30 * (1 - day.rainProb / 100);
  const sun = day.sunSec == null ? 0 : Math.min(20, 2 * (day.sunSec / 3600));
  const total = tempPoints(day.tmax, profile) + rain + sun + windPoints(day.windMax);
  return Math.round(total);
}

export function weekendScore(days, profile) {
  if (days.length === 0) return 0;
  const sum = days.reduce((s, d) => s + dayScore(d, profile), 0);
  return Math.round(sum / days.length);
}

export function haversineKm(a, b) {
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R_EARTH * Math.asin(Math.sqrt(h)));
}

export function verdict(score, km) {
  if (km > 500 && score < 75) return 'Далеко ради такой погоды';
  if (score >= 75) return 'Едем!';
  if (score >= 50) return 'Можно';
  return 'Лучше дома';
}

export function rankPlaces(results) {
  return results
    .map((r) => ({ name: r.name, score: r.score, km: r.km }))
    .sort((a, b) =>
      (b.score - a.score) || (a.km - b.km) || a.name.localeCompare(b.name, 'ru')
    );
}

export function formatSun(seconds) {
  if (typeof seconds !== 'number' || Number.isNaN(seconds)) return '—';
  const total = Math.round(seconds / 60);
  return `${Math.floor(total / 60)} ч ${total % 60} мин`;
}

export function placeKey(p) {
  return `${p.lat.toFixed(2)},${p.lon.toFixed(2)}`;
}

export function initialPlaces(home = null) {
  return { home, places: [] };
}

export function placesReducer(state, action) {
  switch (action.type) {
    case 'ADD': {
      const key = placeKey(action.place);
      if (state.places.some((p) => placeKey(p) === key)) return state;
      if (state.places.length >= MAX_PLACES) return state;
      return { ...state, places: [...state.places, action.place] };
    }
    case 'REMOVE': {
      const places = state.places.filter((p) => placeKey(p) !== action.key);
      if (places.length === state.places.length) return state;
      return { ...state, places };
    }
    case 'SET_HOME':
      return { ...state, home: action.place };
    default:
      return state;
  }
}

export function scoreBreakdown(day, profile) {
  const temp = tempPoints(day.tmax, profile);
  const rain = day.rainProb == null ? 0 : 30 * (1 - day.rainProb / 100);
  const sun = day.sunSec == null ? 0 : Math.min(20, 2 * (day.sunSec / 3600));
  const wind = windPoints(day.windMax);
  return { temp, rain, sun, wind, total: Math.round(temp + rain + sun + wind) };
}