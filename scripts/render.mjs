import { segments, iconSize, arcPoints } from "./logic.mjs";

function strokeArc(g, points, width, color, alpha, closed) {
  g.lineStyle({ width, color, alpha, cap: "butt", join: "round" });
  if ( closed ) return g.drawPolygon(points.slice(0, -1).flat());
  g.moveTo(...points[0]);
  for ( const p of points.slice(1) ) g.lineTo(...p);
}

/**
 * Draw the ring into a Graphics and move the icons onto it.
 * @param {PIXI.Graphics} g
 * @param {{icon: PIXI.Sprite, color: string}[]} entries
 * @param {{width: number, height: number, scale: number, thickness: number, offset: number, iconSize: number}} o
 * @returns {number} How far the drawing reaches past the token's edge.
 */
export function drawRing(g, entries, o) {
  g.clear();
  if ( !entries.length ) return 0;
  const s = o.scale;
  const thick = o.thickness * s;
  const reach = (o.offset * s) + (thick / 2);
  const [cx, cy] = [o.width / 2, o.height / 2];
  const rx = Math.max(cx + reach, thick);
  const ry = Math.max(cy + reach, thick);
  const r = Math.min(rx, ry);
  const n = entries.length;
  const arcs = segments(n, r, 4 * s);
  const size = o.iconSize ? iconSize(n, r, o.iconSize * s) : 0;

  for ( const [i, { start, end }] of arcs.entries() ) {
    const points = arcPoints(cx, cy, rx, ry, start, end);
    strokeArc(g, points, thick + (2 * s), 0x000000, 0.65, n === 1);
    strokeArc(g, points, thick, entries[i].color, 1, n === 1);
  }

  for ( const [i, { mid }] of arcs.entries() ) {
    const { icon, color } = entries[i];
    icon.visible = size > 0;
    if ( !size ) continue;
    const x = cx + (rx * Math.cos(mid));
    const y = cy + (ry * Math.sin(mid));
    g.lineStyle({ width: 1.5 * s, color, alpha: 1 }).beginFill(0x111111, 0.95).drawCircle(x, y, size * 0.62).endFill();
    icon.anchor.set(0.5, 0.5);
    icon.width = icon.height = size * 0.85;
    icon.position.set(x, y);
  }
  return reach + Math.max(thick / 2, size * 0.62);
}
