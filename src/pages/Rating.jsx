import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getForecast } from '../api/meteo';
import { todayLocal } from '../lib/date';
import {
  nextWeekend, toDays, weekendScore, haversineKm, verdict,
  rankPlaces, formatSun, placeKey,
} from '../lib/weekend';
import { DEFAULT_PROFILE } from '../data/variant';

const PROFILE_NAMES = { city: 'Город', mountains: 'Горы', beach: 'Пляж' };

function dayCell(d) {
  if (!d) return '—';
  return `${d.tmax ?? '—'}° · дождь ${d.rainProb ?? '—'}% · ${formatSun(d.sunSec)} · ветер ${d.windMax ?? '—'} км/ч`;
}

export default function Rating({ state }) {
  const dates = useMemo(() => nextWeekend(todayLocal()), []);
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [raw, setRaw] = useState(null);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const { places, home } = state;
  const placesKey = places.map(placeKey).join('|');

  useEffect(() => {
    let ignore = false;
    if (places.length === 0) {
      setRaw([]);
      setStatus('empty');
      return;
    }
    setStatus('loading');
    setError('');
    getForecast(places, dates)
      .then((list) => {
        if (!ignore) {
          setRaw(list);
          setStatus('success');
        }
      })
      .catch((e) => {
        if (!ignore) {
          setError(e.message);
          setStatus('error');
        }
      });
    return () => {
      ignore = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placesKey]);

  // смена профиля пересчитывает оценку без нового запроса
  const rows = useMemo(() => {
    if (!raw || status !== 'success') return [];
    return places.map((p, i) => {
      const days = toDays(raw[i], dates);
      return {
        key: placeKey(p),
        name: p.name,
        days,
        score: weekendScore(days, profile),
        km: haversineKm(home, p),
      };
    });
  }, [raw, status, places, home, dates, profile]);

  const ranked = rankPlaces(rows).map((r) =>
    rows.find((x) => x.name === r.name && x.km === r.km)
  );

  return (
    <>
      <h1>Куда поехать</h1>
      <p className="muted">
        Выходные: {dates[0]}{dates[1] ? ` и ${dates[1]}` : ''} · дом: {home.name}
      </p>

      <label className="profile">
        Тип отдыха
        <select value={profile} onChange={(e) => setProfile(e.target.value)}>
          {Object.entries(PROFILE_NAMES).map(([id, name]) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
      </label>

      {status === 'empty' && <p className="hint">Добавьте места на странице «Места».</p>}
      {status === 'loading' && <p className="hint">Загрузка прогноза…</p>}
      {status === 'error' && <p className="error">{error}</p>}

      {status === 'success' && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Место</th><th>Оценка</th><th>Км</th><th>Вердикт</th>
                {dates.map((d) => <th key={d}>{d.slice(5)}</th>)}
              </tr>
            </thead>
            <tbody>
              {ranked.map((r) => (
                <tr key={r.key}>
                  <td className="name">
                    <Link to={`/place/${r.key}`}>{r.name}</Link>
                  </td>
                  <td><b>{r.score}</b></td>
                  <td>{r.km}</td>
                  <td>{verdict(r.score, r.km)}</td>
                  {dates.map((date) => (
                    <td key={date} className="detail">
                      {dayCell(r.days.find((d) => d.date === date))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}