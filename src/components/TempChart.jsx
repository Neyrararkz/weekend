export default function TempChart({ days }) {
  const points = days.filter((d) => d.tmax != null);
  if (points.length === 0) return <p className="hint">Нет данных о температуре</p>;

  const W = 320;
  const H = 180;
  const P = 32;
  const vals = points.map((d) => d.tmax);
  const min = Math.min(...vals) - 2;
  const max = Math.max(...vals) + 2;
  const x = (i) => (points.length === 1 ? W / 2 : P + i * ((W - 2 * P) / (points.length - 1)));
  const y = (t) => H - P - ((t - min) / (max - min)) * (H - 2 * P);
  const path = points.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d.tmax)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="График максимальной температуры">
      <path d={path} fill="none" stroke="#3b82f6" strokeWidth="3" />
      {points.map((d, i) => (
        <g key={d.date}>
          <circle cx={x(i)} cy={y(d.tmax)} r="5" fill="#3b82f6" />
          <text x={x(i)} y={y(d.tmax) - 10} textAnchor="middle" fontSize="13">{d.tmax}°</text>
          <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="12">{d.date.slice(5)}</text>
        </g>
      ))}
    </svg>
  );
}