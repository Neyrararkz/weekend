import { buildForecastUrl, normalizeResponse, placeKey } from '../lib/weekend';

const GEO = 'https://geocoding-api.open-meteo.com/v1/search';
const TTL = 30 * 60 * 1000;
const PREFIX = 'weekend:forecast:';

export async function searchPlaces(name) {
  let res;
  try {
    res = await fetch(`${GEO}?name=${encodeURIComponent(name)}&count=10&language=ru&countryCode=KZ`);
  } catch {
    throw new Error('Нет связи с сервисом поиска. Проверьте интернет.');
  }
  if (!res.ok) throw new Error(`Ошибка поиска: ${res.status}`);
  const data = await res.json();
  return (data.results ?? []).map((r) => ({
    name: r.name,
    region: r.admin1 ?? '',
    lat: r.latitude,
    lon: r.longitude,
  }));
}

function readCache(key) {
  try {
    const item = JSON.parse(localStorage.getItem(PREFIX + key));
    return item && Date.now() - item.savedAt < TTL ? item.data : null;
  } catch {
    return null;
  }
}

function writeCache(key, data) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // не страшно
  }
}

// один запрос на все места; dates — массив дат ['ГГГГ-ММ-ДД', ...]
export async function getForecast(places, dates) {
  const key = places.map(placeKey).join('|') + ':' + dates.join(',');
  const cached = readCache(key);
  if (cached) return cached;

  const url = buildForecastUrl(places, dates[0], dates[dates.length - 1]);
  let res;
  try {
    res = await fetch(url);
  } catch {
    throw new Error('Нет связи с сервисом погоды. Проверьте интернет.');
  }
  if (res.status === 400) {
    const body = await res.json().catch(() => ({}));
    throw new Error(`Сервис погоды отказал: ${body.reason ?? 'неверные параметры'}`);
  }
  if (!res.ok) throw new Error(`Ошибка сервиса погоды: ${res.status}`);

  const list = normalizeResponse(await res.json());
  writeCache(key, list);
  return list;
}