import { FRANCE_PATH, frameView } from "@/lib/cms/france-map";

type Point = { label: string; x: number; y: number; hub?: boolean };

/**
 * Stylised map of France with a marker per delivery area and an optional radius around the first one.
 * Pure SVG rendered on the server: no script, no third-party tiles.
 */
export function DeliveryMap({ points, radius, zoom }: { points: Point[]; radius: number; zoom: "auto" | "france" }) {
  // The radius is drawn around the first area of the list, only if the map could place it.
  const hub = radius > 0 ? points.find((p) => p.hub) : undefined;
  const view = zoom === "france" ? frameView([]) : frameView([...points.map((p) => ({ ...p, r: 0 })), ...(hub ? [{ ...hub, r: radius }] : [])]);
  // Markers and labels keep the same size on screen whatever the zoom.
  const unit = view.width / 100;
  const labels = points.length <= 8;
  const names = points.map((p) => p.label).join(", ");
  return (
    // "meet": every area stays in view whatever the panel shape; the linen background fills the sides.
    <svg viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={names ? `Carte de nos secteurs de livraison : ${names}` : "Carte de France"} className="bg-linen absolute inset-0 size-full">
      <path d={FRANCE_PATH} className="fill-card stroke-brass/60" strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      {hub && <circle cx={hub.x} cy={hub.y} r={radius} className="fill-brass/15 stroke-brass" strokeWidth={1.5} strokeDasharray="6 5" vectorEffect="non-scaling-stroke" />}
      {points.map((p, i) => (
        <g key={i}>
          <title>{p.label}</title>
          {p === hub && <circle cx={p.x} cy={p.y} r={unit * 2.6} className="fill-brass/30" />}
          <circle cx={p.x} cy={p.y} r={unit * (p === hub ? 1.5 : 1.1)} className={p === hub ? "fill-brass stroke-ink" : "fill-ink stroke-paper"} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
          {labels && (
            <text x={p.x + unit * 2} y={p.y + unit * 0.9} fontSize={unit * 2.6} className="fill-ink stroke-paper font-sans font-semibold" strokeWidth={unit * 0.7} paintOrder="stroke" strokeLinejoin="round">{p.label}</text>
          )}
        </g>
      ))}
    </svg>
  );
}
