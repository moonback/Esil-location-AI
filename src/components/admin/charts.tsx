type Point = { label: string; value: number };

/** Small line chart, server-rendered SVG, with a screen-reader table of the same data. */
export function LineChart({ points, caption }: { points: Point[]; caption: string }) {
  const W = 520;
  const H = 200;
  const pad = { l: 32, r: 12, t: 12, b: 28 };
  const max = Math.max(1, ...points.map((p) => p.value));
  const step = (W - pad.l - pad.r) / Math.max(1, points.length - 1);
  const x = (i: number) => pad.l + i * step;
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.value)}`).join(" ");
  const ticks = [...new Set([0, Math.ceil(max / 2), max])];

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={caption}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--border)" />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="10" fill="var(--taupe)">{t}</text>
          </g>
        ))}
        <path d={`${path} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`} fill="var(--brass)" opacity="0.12" />
        <path d={path} fill="none" stroke="var(--brass)" strokeWidth="2.5" strokeLinejoin="round" />
        {points.map((p, i) => (
          <g key={p.label}>
            <circle cx={x(i)} cy={y(p.value)} r="3.5" fill="var(--ink)" stroke="var(--brass)" strokeWidth="2" />
            <text x={x(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--taupe)">{p.label}</text>
          </g>
        ))}
      </svg>
      <table className="sr-only">
        <caption>{caption}</caption>
        <tbody>{points.map((p) => <tr key={p.label}><th>{p.label}</th><td>{p.value}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}

/** Donut chart with a visible legend (values are always readable, not only by colour). */
export function DonutChart({ slices, caption }: { slices: (Point & { color: string })[]; caption: string }) {
  const total = slices.reduce((n, s) => n + s.value, 0);
  const R = 60;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <figure className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 160 160" className="size-40 shrink-0 -rotate-90" role="img" aria-label={caption}>
        <circle cx="80" cy="80" r={R} fill="none" stroke="var(--muted)" strokeWidth="22" />
        {total > 0 &&
          slices.map((s) => {
            const length = (s.value / total) * C;
            const el = (
              <circle key={s.label} cx="80" cy="80" r={R} fill="none" stroke={s.color} strokeWidth="22" strokeDasharray={`${length} ${C - length}`} strokeDashoffset={-offset} />
            );
            offset += length;
            return el;
          })}
      </svg>
      <figcaption className="sr-only">{caption}</figcaption>
      <ul className="space-y-1.5 text-sm">
        {slices.map((s) => (
          <li key={s.label} className="flex items-center gap-2">
            <span className="size-3 rounded-sm" style={{ background: s.color }} aria-hidden />
            <span>{s.label}</span>
            <span className="text-muted-foreground">{s.value}{total ? ` (${Math.round((s.value / total) * 100)} %)` : ""}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
