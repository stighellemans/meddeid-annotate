// Coordinates stay in the rendered raster, independent of CSS zoom or screen DPI.
export const clamp = (n, max) => Math.min(max, Math.max(0, n));
export const ordered = ([x, y], [u, v]) => [Math.min(x, u), Math.min(y, v), Math.max(x, u), Math.max(y, v)];

function padded([l, t, r, b], page, padding) {
  return [
    clamp(Math.floor(l - padding), page.width), clamp(Math.floor(t - padding), page.height),
    clamp(Math.ceil(r + padding), page.width), clamp(Math.ceil(b + padding), page.height),
  ];
}

const touches = ([l, t, r, b], [x, y, u, v]) => l < u && t < v && r > x && b > y;

// Keep separate lines separate. A single union across lines can hide unrelated data.
function glyphRects(page, glyphs) {
  const lines = new Map();
  for (const { line, rect: [l, t, r, b] } of glyphs) {
    const [x, y, u, v] = lines.get(line) ?? [l, t, r, b];
    lines.set(line, [Math.min(x, l), Math.min(y, t), Math.max(u, r), Math.max(v, b)]);
  }
  return Array.from(lines.values(), rect => padded(rect, page, 2));
}

export function boxRects(page, box) {
  const hit = page.glyphs.filter(g => touches(g.rect, box));
  return [padded(box, page, 0), ...glyphRects(page, hit)];
}

export function selection(page, origin, end) {
  const nearest = ([x, y]) => {
    let candidate = -1, distance = 24;
    for (const [i, { rect: [l, t, r, b] }] of page.glyphs.entries()) {
      const d = Math.hypot(Math.max(l - x, 0, x - r), Math.max(t - y, 0, y - b));
      if (d < distance) { distance = d; candidate = i; }
    }
    return candidate;
  };
  let a = nearest(origin), b = nearest(end);
  if (a < 0 || b < 0) return [];
  if (a > b) [a, b] = [b, a];
  const { glyphs, text } = page;
  if (a === b) {
    while (a > 0 && !/\s/u.test(text.slice(glyphs[a - 1].start, glyphs[a].start + 1))) a--;
    while (b + 1 < glyphs.length && !/\s/u.test(text.slice(glyphs[b].start, glyphs[b + 1].end))) b++;
  }
  return glyphRects(page, glyphs.slice(a, b + 1));
}

export function spanRects(page, { start, length }) {
  const end = start + length;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(length) ||
      start < 0 || length <= 0 || end > page.text.length) throw Error('Invalid span');
  const hits = page.glyphs.filter(g => g.start < end && g.end > start);
  if (!hits.length) throw Error('Unmappable span');
  return glyphRects(page, hits);
}

export function search(page, query) {
  const pattern = query.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/gu, '\\s+');
  if (!pattern) return [];
  const matches = [];
  for (const match of page.text.matchAll(new RegExp(pattern, 'giu'))) {
    matches.push(spanRects(page, { start: match.index, length: match[0].length }));
  }
  return matches;
}

export function paint(ctx, marks) {
  ctx.fillStyle = '#000';
  for (const { rects } of marks) {
    for (const [l, t, r, b] of rects) ctx.fillRect(l, t, r - l, b - t);
  }
}
