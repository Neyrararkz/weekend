const KEY = 'weekend:state';

export function loadState(fallback) {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && d.home && typeof d.home.lat === 'number' && Array.isArray(d.places)) return d;
  } catch {
    // битые данные — берём значения по умолчанию
  }
  return fallback;
}

export function saveState(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // приватный режим или переполнение: не падаем
  }
}