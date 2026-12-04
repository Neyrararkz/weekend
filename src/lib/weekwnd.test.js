import { describe, it, expect } from 'vitest';
import {
  nextWeekend, buildForecastUrl, normalizeResponse, toDays, dayScore,
  weekendScore, haversineKm, verdict, rankPlaces, formatSun,
  placeKey, initialPlaces, placesReducer, MAX_PLACES,
} from './weekend';

const ALMATY = { name: 'Алматы', lat: 43.25, lon: 76.92 };
const BISHKEK = { name: 'Бишкек', lat: 42.87, lon: 74.59 };
const nullDay = { tmax: null, rainProb: null, sunSec: null, windMax: null };

describe('nextWeekend', () => {
  it('среда -> суббота и воскресенье', () => {
    expect(nextWeekend('2026-12-02')).toEqual(['2026-12-05', '2026-12-06']);
  });
  it('пятница -> суббота и воскресенье', () => {
    expect(nextWeekend('2026-12-04')).toEqual(['2026-12-05', '2026-12-06']);
  });
  it('суббота -> сегодня и завтра', () => {
    expect(nextWeekend('2026-12-05')).toEqual(['2026-12-05', '2026-12-06']);
  });
  it('воскресенье -> только сегодня', () => {
    expect(nextWeekend('2026-12-06')).toEqual(['2026-12-06']);
  });
});

describe('forecast url and response', () => {
  it('buildForecastUrl: нет мест -> null', () => {
    expect(buildForecastUrl([], '2026-12-05', '2026-12-06')).toBeNull();
  });
  it('buildForecastUrl: координаты через запятую, в порядке мест', () => {
    const url = buildForecastUrl([ALMATY, BISHKEK], '2026-12-05', '2026-12-06');
    expect(url).toContain('latitude=43.25,42.87');
    expect(url).toContain('longitude=76.92,74.59');
    expect(url).toContain('timezone=Asia/Almaty');
  });
  it('normalizeResponse: объект, массив, null', () => {
    expect(normalizeResponse({ a: 1 })).toEqual([{ a: 1 }]);
    expect(normalizeResponse([{ a: 1 }, { a: 2 }])).toHaveLength(2);
    expect(normalizeResponse(null)).toEqual([]);
  });
});

describe('toDays', () => {
  const loc = {
    daily: {
      time: ['2026-12-05', '2026-12-06'],
      temperature_2m_max: [24, null],
      precipitation_probability_max: [20, 10],
      sunshine_duration: [27000, 3600],
      wind_speed_10m_max: [15, 30],
    },
  };
  it('пропускает даты, которых нет в ответе, null остаётся null', () => {
    const days = toDays(loc, ['2026-12-05', '2026-12-07', '2026-12-06']);
    expect(days).toHaveLength(2);
    expect(days[0]).toEqual({ date: '2026-12-05', tmax: 24, rainProb: 20, sunSec: 27000, windMax: 15 });
    expect(days[1].tmax).toBeNull();
  });
});

describe('dayScore и weekendScore', () => {
  it('пример из контракта: город, 24 °C, дождь 20%, 7.5 ч солнца, ветер 15 = 89', () => {
    expect(dayScore({ tmax: 24, rainProb: 20, sunSec: 27000, windMax: 15 }, 'city')).toBe(89);
  });
  it('все показатели null -> 0 баллов', () => {
    expect(dayScore(nullDay, 'city')).toBe(0);
  });
  it('температура за границей диапазона: 4 балла за градус', () => {
    // пляж 26–34, 30 °C внутри -> 40; 20 °C -> 6 градусов ниже -> 40 - 24 = 16
    expect(dayScore({ tmax: 30, rainProb: 100, sunSec: 0, windMax: 60 }, 'beach')).toBe(40);
    expect(dayScore({ tmax: 20, rainProb: 100, sunSec: 0, windMax: 60 }, 'beach')).toBe(16);
  });
  it('weekendScore: пустой список -> 0', () => {
    expect(weekendScore([], 'city')).toBe(0);
  });
  it('weekendScore: среднее по дням, округлённое', () => {
    const good = { tmax: 24, rainProb: 20, sunSec: 27000, windMax: 15 }; // 89
    expect(weekendScore([good, nullDay], 'city')).toBe(45); // (89 + 0) / 2 = 44.5 -> 45
  });
});

describe('haversineKm, verdict, rankPlaces, formatSun', () => {
  it('Алматы–Бишкек ≈ 194 км, целое число', () => {
    const km = haversineKm(ALMATY, BISHKEK);
    expect(Number.isInteger(km)).toBe(true);
    expect(km).toBeGreaterThan(190);
    expect(km).toBeLessThan(198);
  });
  it('verdict: пороги 75 и 50', () => {
    expect(verdict(75, 100)).toBe('Едем!');
    expect(verdict(50, 100)).toBe('Можно');
    expect(verdict(49, 100)).toBe('Лучше дома');
  });
  it('verdict: далеко при км > 500 и оценке ниже 75', () => {
    expect(verdict(74, 501)).toBe('Далеко ради такой погоды');
    expect(verdict(75, 501)).toBe('Едем!');
    expect(verdict(74, 500)).toBe('Можно');
  });
  it('rankPlaces: оценка, потом км, потом название', () => {
    const r = rankPlaces([
      { name: 'B', score: 80, km: 300 },
      { name: 'A', score: 80, km: 300 },
      { name: 'C', score: 80, km: 100 },
      { name: 'D', score: 90, km: 500 },
    ]);
    expect(r.map((x) => x.name)).toEqual(['D', 'C', 'A', 'B']);
  });
  it('formatSun', () => {
    expect(formatSun(27000)).toBe('7 ч 30 мин');
    expect(formatSun(null)).toBe('—');
    expect(formatSun('x')).toBe('—');
  });
});

describe('placesReducer', () => {
  it('ADD: повтор того же места возвращает тот же объект состояния', () => {
    const s0 = initialPlaces(ALMATY);
    const s1 = placesReducer(s0, { type: 'ADD', place: BISHKEK });
    expect(s1.places).toHaveLength(1);
    expect(placesReducer(s1, { type: 'ADD', place: BISHKEK })).toBe(s1);
  });
  it('ADD: не больше MAX_PLACES мест', () => {
    let s = initialPlaces(ALMATY);
    for (let i = 0; i < MAX_PLACES + 2; i++) {
      s = placesReducer(s, { type: 'ADD', place: { name: `P${i}`, lat: 40 + i, lon: 70 } });
    }
    expect(s.places).toHaveLength(MAX_PLACES);
  });
});