/** Default colors, most severe first. The order decides which color an effect with several statuses gets. */
export const DEFAULT_COLORS = {
  dead: "#5c5c5c", petrified: "#a39a8c", unconscious: "#5b4bdb", paralyzed: "#f2e205", stunned: "#ffb300",
  restrained: "#b5651d", grappled: "#d98a4e", frightened: "#8e44ad", charmed: "#ff6fb5", poisoned: "#3fbf3f",
  blinded: "#4a69bd", deafened: "#7f9bb3", prone: "#c2a878", burning: "#ff5a1f", bleeding: "#d0021b",
  suffocation: "#3a7ca5", cursed: "#6a1b5d", diseased: "#8a9a2b", silenced: "#9fa8da", surprised: "#ffd54f",
  exhaustion: "#8d6e63", dehydration: "#d9b36c", malnutrition: "#a1887f", falling: "#80cbc4",
  incapacitated: "#e57373", invisible: "#b3e5fc", ethereal: "#9be7e0", transformed: "#26a69a",
  concentrating: "#29b6f6", hiding: "#78909c", dodging: "#66d9a3", flying: "#90caf9", hovering: "#a5c8e8"
};

const ORDER = Object.keys(DEFAULT_COLORS);
const FIRST_ANGLE = -Math.PI / 4; // First icon sits top right, clear of the nameplate and elevation text.

/** The status an effect mainly stands for, or null. Stunned also carries incapacitated, for example. */
export function mainStatus(effect, statusEffects = {}) {
  const ids = [...(effect.statuses ?? [])];
  const own = ids.find(id => statusEffects[id]?._id && (statusEffects[id]._id === effect.id));
  if ( own ) return own;
  const rank = id => ORDER.includes(id) ? ORDER.indexOf(id) : ORDER.length;
  return ids.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

/** Condition color, then the effect's own tint, then the fallback. A white tint means "no tint". */
export function pickColor(status, tint, colors, fallback) {
  if ( status && colors[status] ) return colors[status];
  const t = tint ? String(tint).toLowerCase() : null;
  return /^#[0-9a-f]{6}$/.test(t) && (t !== "#ffffff") ? t : fallback;
}

/** Split a ring into equal segments. Each middle angle is where the icon goes. */
export function segments(count, radius, gap) {
  const sweep = (Math.PI * 2) / count;
  const pad = count > 1 ? Math.min(gap / radius, sweep * 0.4) / 2 : 0;
  return Array.from({ length: count }, (_, i) => {
    const mid = FIRST_ANGLE + (i * sweep);
    return { mid, start: mid - (sweep / 2) + pad, end: mid + (sweep / 2) - pad };
  });
}

/** Largest icon that doesn't touch its neighbors. */
export function iconSize(count, radius, wanted) {
  if ( count < 2 ) return wanted;
  return Math.min(wanted, 2 * radius * Math.sin(Math.PI / count) * 0.8);
}

/** Points along an elliptical arc, so 2x1 tokens work too. */
export function arcPoints(cx, cy, rx, ry, start, end) {
  const steps = Math.max(2, Math.ceil((Math.max(rx, ry) * (end - start)) / 4));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = start + ((end - start) * i / steps);
    return [cx + (rx * Math.cos(a)), cy + (ry * Math.sin(a))];
  });
}
