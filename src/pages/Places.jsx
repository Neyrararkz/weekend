import { useState } from 'react';
import { searchPlaces } from '../api/meteo';
import { placeKey, MAX_PLACES } from '../lib/weekend';

export default function Places({ state, dispatch }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');

  async function handleSearch(e) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setStatus('loading');
    setError('');
    try {
      const list = await searchPlaces(q);
      setResults(list);
      setStatus(list.length ? 'success' : 'empty');
    } catch (err) {
      setError(err.message);
      setStatus('error');
    }
  }

  const added = new Set(state.places.map(placeKey));
  const full = state.places.length >= MAX_PLACES;
  const homeKey = placeKey(state.home);

  return (
    <>
      <h1>Места</h1>
      <p className="muted">Добавлено {state.places.length} из {MAX_PLACES} · дом: {state.home.name}</p>

      <form className="search-form" onSubmit={handleSearch}>
        <input value={query} placeholder="Медеу, Капчагай, Бурабай…" onChange={(e) => setQuery(e.target.value)} />
        <button type="submit">Найти</button>
      </form>

      {status === 'loading' && <p className="hint">Поиск…</p>}
      {status === 'empty' && <p className="hint">Ничего не найдено.</p>}
      {status === 'error' && <p className="error">{error}</p>}

      {status === 'success' && (
        <ul className="list">
          {results.map((r) => {
            const k = placeKey(r);
            const isAdded = added.has(k);
            return (
              <li key={k} className="card row">
                <div>
                  <b>{r.name}</b>
                  <div className="muted">{r.region || 'регион не указан'}</div>
                </div>
                <button
                  disabled={isAdded || full}
                  onClick={() => dispatch({ type: 'ADD', place: r })}
                >
                  {isAdded ? 'Уже добавлено' : 'Добавить'}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <h2>Мои места</h2>
      {state.places.length === 0 && <p className="hint">Пока пусто.</p>}
      <ul className="list">
        {state.places.map((p) => {
          const k = placeKey(p);
          return (
            <li key={k} className="card row">
              <div>
                <b>{p.name}</b>
                {k === homeKey && <span className="badge">дом</span>}
                <div className="muted">{p.region || ''}</div>
              </div>
              <div className="actions">
                <button className="ghost" onClick={() => dispatch({ type: 'SET_HOME', place: p })}>
                  Сделать домом
                </button>
                <button className="ghost" onClick={() => dispatch({ type: 'REMOVE', key: k })}>
                  Убрать
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}