import { useEffect, useReducer } from 'react';
import { Routes, Route, NavLink } from 'react-router-dom';
import { placesReducer, initialPlaces } from './lib/weekend';
import { loadState, saveState } from './lib/storage';
import { HOME } from './data/variant';
import Rating from './pages/Rating';
import Places from './pages/Places';
import Place from './pages/Place';
import NotFound from './pages/NotFound';

export default function App() {
  const [state, dispatch] = useReducer(placesReducer, undefined, () =>
    loadState(initialPlaces(HOME))
  );

  useEffect(() => {
    saveState(state);
  }, [state]);

  return (
    <>
      <header className="header">
        <NavLink to="/" end>Рейтинг</NavLink>
        <NavLink to="/places">Места</NavLink>
      </header>
      <main className="page">
        <Routes>
          <Route path="/" element={<Rating state={state} />} />
          <Route path="/places" element={<Places state={state} dispatch={dispatch} />} />
          <Route path="/place/:key" element={<Place state={state} />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  );
}