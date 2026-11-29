// A diagram is an HTML file an agent drew: one SVG, everything in it (title and legend included), sized by its
// viewBox. Its shape (width over height) is read once, when it is attached, so the book can give its frame the same
// shape without reading the file again. Pure.

/** The default shape of a diagram that names no viewBox: a wide drawing. */
export const DIAGRAM_ASPECT = 1.6;
const MIN = 0.25;
const MAX = 6;

/** Width over height of the first <svg>'s viewBox, rounded, or undefined when it has none worth reading. */
export function aspectOf(html: string): number | undefined {
  const box = /<svg\b[^>]*\bviewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i.exec(html);
  if (!box) return undefined;
  const [w, h] = [Number(box[1]), Number(box[2])];
  if (!(w > 0 && h > 0)) return undefined;
  return Math.min(MAX, Math.max(MIN, Math.round((w / h) * 1000) / 1000));
}

export const ASPECT_LIMITS = { min: MIN, max: MAX } as const;
