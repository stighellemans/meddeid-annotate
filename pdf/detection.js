import { spanRects } from './geometry.js';

// The standalone app is disconnected unless the operator supplies this
// same-origin route via the embedding HTML. Never accept a URL from a PDF.
export function sameOriginDetector(path) {
  const url = new URL(path, location.origin);
  if (url.origin !== location.origin || url.username || url.password ||
      (!window.isSecureContext && location.protocol !== 'https:')) throw Error('Invalid endpoint');
  return {
    destination: url.host,
    async detect(text) {
      const response = await fetch(url, {
        method: 'POST', redirect: 'error', cache: 'no-store', mode: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, metadata: { language_profile: 'nl-BE' } }),
      });
      if (!response.ok) throw Error();
      const body = await response.json();
      return convertResponse(text, body);
    },
  };
}

export function convertResponse(text, body) {
  if (body.provenance?.language_profile?.profile_id !== 'nl-BE' || !Array.isArray(body.spans)) throw Error();
  const offsets = [0];
  for (const c of text) offsets.push(offsets.at(-1) + c.length);
  const spans = body.spans.map(({ begin, end, label, text: original }) => {
    const start = offsets[begin], stop = offsets[end];
    if (!Number.isInteger(begin) || !Number.isInteger(end) || !(stop > start) ||
        text.slice(start, stop) !== original) throw Error();
    return { start, length: stop-start, label };
  });
  return { spans, warnings: body.warnings?.length ?? 0 };
}

export function proposals(page, spans, labels) {
  return spans.map(span => {
    if (!labels.includes(span.label)) throw Error('Unknown label');
    return { page: page.index, label: span.label, source: 'MedDeID', rects: spanRects(page, span) };
  });
}
