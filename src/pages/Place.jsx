import { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getForecast } from '../api/meteo';
import TempChart from '../components/TempChart';
import { todayLocal } from '../lib/date';
import {
  nextWeekend, toDays, weekendScore, scoreBreakdown, formatSun, placeKey,
} from '../lib/weekend';
import { DEFAULT_PROFILE } from '../data/variant';

const PROFILE_NAMES = { city: 'Город', mountains: 'Горы', beach: 'Пляж' };
const fmt = (n) => Math.round(n);

export default function Place({ state }) {
  const { key } = useParams();
  const dates = useMemo(() => nextWeekend(todayLocal()), []);
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [raw, setRaw] = useState(null);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');

  const place = [state.home, ...state.places].find((p) => placeKey(p) === key);

  useEffect(() => {
    if (!place) return;
    let ignore = false;
    setStatus('loading');
    setError('');
    getForecast([place], dates)
      .then((list) => {
        if (!ignore) {
          setRaw(list[0]);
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
  }, [key]);

  if (!place) {
    return (
      <div className="center">
        <p>Место не найдено. Добавьте его на странице «Места».</p>
        <Link to="/places">К местам</Link>
      </div>
    );
  }

  const days = raw ? toDays(raw, dates) : [];

  return (
    <>
      <Link to="/">← Рейтинг</Link>
      <h1>{place.name}</h1>
      <p className="muted">{place.region || ''} · {place.lat}, {place.lon}</p>

      <label className="profile">
        Тип отдыха
        <select value={profile} onChange={(e) => setProfile(e.target.value)}>
          {Object.entries(PROFILE_NAMES).map(([id, name]) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
      </label>

      {status === 'loading' && <p className="hint">Загрузка прогноза…</p>}
      {status === 'error' && <p className="error">{error}</p>}

      {status === 'success' && (
        <>
          <section className="card">
            <h2>Температура по дням</h2>
            <TempChart days={days} />
          </section>

          <section className="card">
            <div>Оценка за выходные: <b>{weekendScore(days, profile)}</b></div>
          </section>

          {days.map((d) => {
            const b = scoreBreakdown(d, profile);
            return (
              <section key={d.date} className="card">
                <h2>{d.date}</h2>
                <div className="grid2">
                  <div>Температура max: <b>{d.tmax ?? '—'}°</b></div>
                  <div>Осадки: <b>{d.rainProb ?? '—'}%</b></div>
                  <div>Солнце: <b>{formatSun(d.sunSec)}</b></div>
                  <div>Ветер max: <b>{d.windMax ?? '—'} км/ч</b></div>
                </div>
                <div className="breakdown">
                  Разбор оценки: температура {fmt(b.temp)} из 40 · осадки {fmt(b.rain)} из 30 ·
                  солнце {fmt(b.sun)} из 20 · ветер {fmt(b.wind)} из 10 → <b>{b.total}</b>
                </div>
              </section>
            );
          })}
        </>
      )}
    </>
  );
}