/** All angles are degrees clockwise from 12 o'clock. */

export interface Point {
  x: number;
  y: number;
}

const round = (n: number) => Math.round(n * 1_000) / 1_000;

export const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export function polar(cx: number, cy: number, radius: number, degrees: number): Point {
  const radians = ((degrees - 90) * Math.PI) / 180;
  return { x: round(cx + radius * Math.cos(radians)), y: round(cy + radius * Math.sin(radians)) };
}

export const normalizeAngle = (degrees: number) => ((degrees % 360) + 360) % 360;

/** Signed shortest rotation from one angle to another, in (-180, 180]. */
export function shortestDelta(from: number, to: number): number {
  const delta = normalizeAngle(to - from);
  return delta > 180 ? delta - 360 : delta;
}

/** Angle of a pointer position around the centre of a box. */
export function angleFromCenter(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): number {
  const dx = clientX - (rect.left + rect.width / 2);
  const dy = clientY - (rect.top + rect.height / 2);
  return normalizeAngle((Math.atan2(dy, dx) * 180) / Math.PI + 90);
}

/** Distance from the centre of a box as a fraction of its radius (1 = edge). */
export function radiusFromCenter(
  clientX: number,
  clientY: number,
  rect: { left: number; top: number; width: number; height: number },
): number {
  const dx = clientX - (rect.left + rect.width / 2);
  const dy = clientY - (rect.top + rect.height / 2);
  return Math.hypot(dx, dy) / (rect.width / 2);
}

/** SVG path for a clockwise arc. Sweeps of a full turn or more draw a closed ring. */
export function arcPath(cx: number, cy: number, r: number, start: number, end: number): string {
  const sweep = end - start;
  if (sweep <= 0) return "";
  const a = polar(cx, cy, r, start);
  if (sweep >= 359.99) {
    const half = polar(cx, cy, r, start + 180);
    return `M ${a.x} ${a.y} A ${r} ${r} 0 1 1 ${half.x} ${half.y} A ${r} ${r} 0 1 1 ${a.x} ${a.y}`;
  }
  const b = polar(cx, cy, r, end);
  return `M ${a.x} ${a.y} A ${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${b.x} ${b.y}`;
}

/** One path holding many radial ticks, which is far cheaper than many elements. */
export function ticksPath(
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  count: number,
  skip?: (index: number) => boolean,
): string {
  let d = "";
  for (let i = 0; i < count; i += 1) {
    if (skip?.(i)) continue;
    const angle = (i * 360) / count;
    const a = polar(cx, cy, inner, angle);
    const b = polar(cx, cy, outer, angle);
    d += `M${a.x} ${a.y}L${b.x} ${b.y}`;
  }
  return d;
}
