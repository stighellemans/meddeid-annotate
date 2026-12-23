import React, { useLayoutEffect, useRef, useState } from 'react';
import { boxRects, clamp, ordered, paint, selection } from './geometry.js';

function style([x,y,u,v], {width, height}) {
  return {
    left: x / width * 100 + '%', top: y / height * 100 + '%',
    width: (u-x) / width * 100 + '%', height: (v-y) / height * 100 + '%',
  };
}

function moved(box, [x, y], [u, v], page) {
  const dx = Math.max(-box[0], Math.min(page.width - box[2], u-x));
  const dy = Math.max(-box[1], Math.min(page.height - box[3], v-y));
  return box.map((n, i) => n + (i % 2 ? dy : dx));
}

export default function Page({ page, marks, enabled, mode, zoom, selected, select, update, add, canvas, colors }) {
  const drag = useRef(null);
  const [draft, setDraft] = useState(null);
  const preview = mode === 'preview';
  useLayoutEffect(() => {
    const ctx = canvas.current.getContext('2d', { alpha: false });
    ctx.drawImage(page.bitmap, 0, 0);
    if (preview) paint(ctx, marks.filter(m => enabled.has(m.label)));
  }, [page, marks, enabled, preview, canvas]);

  function point(e) {
    const r = e.currentTarget.getBoundingClientRect();
    return [clamp((e.clientX-r.left)*page.width/r.width, page.width),
      clamp((e.clientY-r.top)*page.height/r.height, page.height)];
  }
  function begin(e) {
    if (preview || e.button !== 0 || drag.current) return;
    const node = e.target.closest('[data-mark]');
    const mark = marks.find(m => m.id === node?.dataset.mark);
    select(mark?.id ?? null);
    if (mark && !mark.box) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, origin: point(e), mark, corner: e.target.dataset.corner };
  }
  function change(e, commit = false) {
    if (drag.current?.id !== e.pointerId) return;
    const { mark, origin, corner } = drag.current;
    const end = point(e);
    let box, rects;
    if (mark) {
      const [l,t,r,b] = mark.box;
      box = corner ? ordered([corner.includes('w') ? r : l, corner.includes('n') ? b : t], end)
        : moved(mark.box, origin, end, page);
    } else if (mode === 'text') rects = selection(page, origin, end);
    else box = ordered(origin, end);
    if (box) rects = box[2]-box[0] >= 3 && box[3]-box[1] >= 3 ? boxRects(page, box) : [];
    if (!commit) return setDraft({ rects, box, id: mark?.id });
    cancel();
    if (!rects.length) return;
    if (mark) {
      if (box.some((value, i) => value !== mark.box[i])) update(mark.id, { box, rects });
    } else add({ box, rects });
  }
  function cancel() {
    drag.current = null;
    setDraft(null);
  }
  return <div className="paper" style={{ width: zoom + '%', aspectRatio: page.width + '/' + page.height }}>
    <canvas ref={canvas} width={page.width} height={page.height} aria-label={'Pagina ' + (page.index+1)} />
    {!preview && <div className={'surface ' + mode}
      onPointerDown={begin} onPointerMove={e => change(e)} onPointerUp={e => change(e, true)}
      onPointerCancel={cancel} onLostPointerCapture={cancel}>
      {marks.filter(m => m.id !== draft?.id).map(m => m.rects.map((rect, i) =>
        <div key={m.id + '-' + i} data-mark={m.id}
          className={'mask' + (enabled.has(m.label) ? '' : ' excluded') + (m.id === selected ? ' selected' : '') + (m.box ? ' movable' : '')}
          style={{ ...style(rect, page), '--tone': colors(m.label) }}>
          {m.id === selected && i === 0 && m.box && ['nw','ne','se','sw'].map(corner =>
            <i key={corner} className={corner} data-corner={corner} />)}
        </div>))}
      {draft?.rects.map((rect, i) => <div key={i} className="draft" style={style(rect, page)} />)}
    </div>}
  </div>;
}
