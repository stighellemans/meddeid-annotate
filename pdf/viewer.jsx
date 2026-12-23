import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowRight, Check, ChevronLeft, ChevronRight, CircleCheck, Download, Eye, FilePlus2,
  FileText, FolderOpen, LockKeyhole, Minus, Plus, Redo2, ScanLine, Search, Settings, ShieldCheck,
  SquareDashed, TextCursor, Trash2, Undo2, X,
} from 'lucide-react';
import Page from './Page.jsx';
import RedactionSettings from './RedactionSettings.jsx';
import LabelPicker from './LabelPicker.jsx';
import { shortcutLabel } from './shortcuts.js';
import { createSession, renderPage, download, snapshot } from './session.js';
import { example } from './demo.js';
import { search } from './geometry.js';
import { proposals, sameOriginDetector } from './detection.js';
import { labels, names, color } from './labels.js';
import './viewer.css';

const defaultLabel = 'Name:Patient';
let counter = 0;
const identify = mark => ({ ...mark, id: String(++counter) });
function sampleMarks(page) {
  return [['Marit Proefveld', defaultLabel], ['DEMO-58429', 'ID:Patient'], ['14/08/1972', 'Age_Birthdate'],
    ['11/03/2026', 'Date'], ['Robin Testaert', 'Name:Caregiver'], ['Zorgcentrum Linden', 'Organization:Healthcare']]
    .flatMap(([term, label]) => search(page, term).map(rects =>
      identify({ page: 0, label, rects, source: 'Voorbeeld' })));
}

function IconButton({ icon: Icon, title, ...props }) {
  return <button type="button" className="icon" title={title} aria-label={title} {...props}><Icon /></button>;
}
export function PdfViewer({ detector }) {
  const session = useRef(null), file = useRef(), canvas = useRef(), scroller = useRef();
  const [page, setPage] = useState(null), [count, setCount] = useState(0);
  const [demo, setDemo] = useState(false), [zoom, setZoom] = useState(100);
  const [mode, setMode] = useState('box'), [label, setLabel] = useState(defaultLabel);
  const [marks, setMarks] = useState([]), [selected, select] = useState(null);
  const [enabled, setEnabled] = useState(() => new Set(labels));
  const [settings, setSettings] = useState(false);
  const [reviews, setReviews] = useState([]), [query, setQuery] = useState('');
  const [busy, setBusy] = useState(''), [message, setMessage] = useState('');
  const [past, setPast] = useState([]), [future, setFuture] = useState([]);
  const current = page?.index, preview = mode === 'preview';
  const visible = marks.filter(m => m.page === current);
  const selectedIndex = visible.findIndex(m => m.id === selected);
  const activeLabel = visible[selectedIndex]?.label ?? label;
  const masked = marks.some(m => enabled.has(m.label));
  const skipped = visible.filter(m => !enabled.has(m.label));
  const checked = reviews.filter(Boolean).length;
  const text = !!page?.glyphs.length;

  useEffect(() => {
    openFile(null);
    return () => session.current?.close();
  }, []);
  useEffect(() => () => page?.bitmap.close(), [page]);

  function close() {
    session.current?.close();
    session.current = null;
    setPage(null); setCount(0); setMarks([]); setPast([]); setFuture([]);
    setReviews([]); select(null); setMessage(''); setQuery(''); setBusy('');
    setMode('box'); setZoom(100); setLabel(defaultLabel); setDemo(false);
  }
  async function openFile(input) {
    if (busy || settings) return;
    if (page && !demo && !confirm('Huidige PDF sluiten? Alle tijdelijke markeringen verdwijnen.')) return;
    close();
    const next = createSession();
    session.current = next;
    setBusy('PDF openen…');
    try {
      const bytes = input ? new Uint8Array(await input.arrayBuffer()) : await example();
      const total = await next.run('open', bytes);
      const first = await renderPage(next, 0);
      if (next !== session.current) return;
      setDemo(!input); setMarks(input ? [] : sampleMarks(first));
      setPage(first); setCount(total); setReviews(Array(total).fill(null)); setBusy('');
    } catch {
      if (next !== session.current) return;
      close();
      setMessage('Openen mislukt. Kies een leesbare PDF zonder wachtwoord.');
    }
  }
  async function go(index) {
    if (busy || index === current) return;
    setBusy('Pagina laden…'); setMessage('');
    try {
      const next = await renderPage(session.current, index);
      setPage(next); select(null); setMode(mode === 'text' && next.glyphs.length ? 'text' : 'box');
      scroller.current.scrollTo(0, 0);
    } catch { setMessage('Pagina kon niet geladen worden. Export blijft geblokkeerd.'); }
    finally { setBusy(''); }
  }

  function applyTypes(next) {
    const affected = new Set(marks
      .filter(m => enabled.has(m.label) !== next.has(m.label))
      .map(m => m.page));
    setEnabled(next);
    setSettings(false);
    setReviews(old => old.map((review, i) => affected.has(i) ? null : review));
    setMessage(reviews.some((r, i) => r && affected.has(i))
      ? 'De afscherming is gewijzigd. Controleer de betrokken pagina’s opnieuw.' : '');
  }

  function apply(next) {
    const changed = new Set();
    const before = new Set(marks), after = new Set(next);
    for (const m of marks) if (!after.has(m)) changed.add(m.page);
    for (const m of next) if (!before.has(m)) changed.add(m.page);
    setReviews(old => old.map((review, i) => changed.has(i) ? null : review));
    setMarks(next); select(null); setMessage('');
  }
  function edit(next) {
    setPast([...past.slice(-39), marks]); setFuture([]); apply(next);
  }
  function undo() {
    setFuture([...future, marks]); setPast(past.slice(0, -1)); apply(past.at(-1));
  }
  function redo() {
    setPast([...past, marks]); setFuture(future.slice(0, -1)); apply(future.at(-1));
  }
  function update(id, change) {
    edit(marks.map(m => m.id === id ? { ...m, ...change } : m));
    select(id);
  }
  function chooseLabel(next) {
    if (!next || next === activeLabel) return;
    if (selected) update(selected, { label: next });
    else setLabel(next);
  }
  function remove(id) { edit(marks.filter(m => m.id !== id)); }
  function add(mark) {
    const next = identify({ ...mark, page: current, label, source: mark.box ? 'Vak' : 'Tekst' });
    edit([...marks, next]); select(next.id);
  }
  function merge(hits) {
    const key = m => JSON.stringify([m.page, m.label, m.rects]);
    const seen = new Set(marks.map(key));
    const extra = [];
    for (const hit of hits) {
      if (!seen.has(key(hit))) extra.push(identify(hit));
      seen.add(key(hit));
    }
    if (extra.length) edit([...marks, ...extra]);
    return extra.length;
  }
  async function find(e) {
    e.preventDefault();
    if (!query.trim() || busy) return;
    setBusy('Tekst doorzoeken…');
    try {
      const hits = await session.current.run('search', query);
      const added = merge(hits.map(hit => ({ ...hit, label: activeLabel, source: 'Zoeken' })));
      setMessage(hits.length ? hits.length + ' gevonden, ' + added +
        ' toegevoegd. Controleer ook scans.' : 'Geen treffers in de tekstlaag. Controleer ook afbeeldingen.');
      setQuery('');
    } catch { setMessage('Zoeken mislukt of meer dan 2.000 treffers. Probeer een langere zoekterm.'); }
    finally { setBusy(''); }
  }
  async function detect() {
    if (!confirm('De volledige originele tekst van pagina ' + (current+1) +
      ' wordt voor detectie naar ' + detector.destination +
      ' gestuurd, ook wat je al markeerde. Alleen doorgaan als deze server is goedgekeurd.')) return;
    setBusy('MedDeID analyseert deze pagina…');
    try {
      const { spans, warnings } = await detector.detect(page.text);
      const added = merge(proposals(page, spans, labels));
      setMessage(added + ' nieuwe voorstellen. Controleer alle vakken en gemiste gegevens.' +
        (warnings ? ' MedDeID gaf waarschuwingen bij deze analyse.' : ''));
    } catch { setMessage('Analyse mislukt. Er zijn geen voorstellen toegevoegd. Controleer de pagina handmatig.'); }
    finally { setBusy(''); }
  }
  async function approve() {
    setBusy('Pagina verwerken…');
    try {
      const blob = await snapshot(canvas.current);
      const next = reviews.slice();
      next[current] = { w: page.w, h: page.h, blob };
      setReviews(next);
      setMessage(next.every(Boolean) ? (masked ? 'Alle pagina’s zijn gecontroleerd. Je kunt de PDF downloaden.' : '') :
        'Pagina gecontroleerd. Ga door naar de volgende openstaande pagina.');
    } catch { setMessage('Pagina kon niet worden vastgelegd. Probeer opnieuw.'); }
    finally { setBusy(''); }
  }
  async function save() {
    if (!masked || !reviews.every(Boolean)) return;
    setBusy('PDF samenstellen…');
    try {
      download(await session.current.run('export', reviews));
      setMessage('Download gestart. Controleer de nieuwe PDF voor je die deelt.');
    } catch { setMessage('Export mislukt. Er is geen PDF aangemaakt.'); }
    finally { setBusy(''); }
  }

  useEffect(() => {
    function key(e) {
      if (busy || settings || preview || !page || e.defaultPrevented || e.isComposing ||
          e.target.isContentEditable || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey && future.length) redo();
        if (!e.shiftKey && past.length) undo();
      }
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.key === 'Escape') select(null);
      if (selected && ['Backspace','Delete'].includes(e.key)) {
        e.preventDefault();
        remove(selected);
      }
      const next = shortcutLabel(activeLabel, e.key);
      if (next) {
        e.preventDefault();
        chooseLabel(next);
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  function focus(m) {
    select(m.id);
    scroller.current.querySelector('[data-mark="' + m.id + '"]')?.scrollIntoView({ block: 'center', inline: 'nearest' });
  }
  const nextOpen = reviews.findIndex(r => !r);
  return <main className="viewer" onDragOver={e => e.preventDefault()} onDrop={e => {
    e.preventDefault();
    if (e.dataTransfer.files.length === 1) openFile(e.dataTransfer.files[0]);
  }}>
    <div className="workspace" inert={busy ? '' : undefined}>
      <input hidden ref={file} type="file" accept=".pdf,application/pdf" onChange={e => {
        const input = e.target.files[0]; e.target.value = ''; if (input) openFile(input);
      }} />
      <header>
        <span className="brand"><b>m<span>·</span></b> MedDeID</span>
        <span className="product">PDF-viewer</span>
        <span className="spacer" />
        <small className="local"><LockKeyhole /> Tijdelijke sessie</small>
        <button className={'settings-button' + (enabled.size < labels.length ? ' limited' : '')}
          aria-label="Instellingen voor afscherming" title="Instellingen voor afscherming"
          aria-haspopup="dialog" onClick={() => setSettings(true)}>
          <Settings /> <span>Afschermen</span> {enabled.size}/{labels.length}
        </button>
        <button onClick={() => file.current.click()}><FolderOpen /> PDF openen</button>
        {page && <button className="primary" onClick={save} disabled={!masked || checked !== count}
          title="Controleer alle pagina’s en scherm minstens één markering af"><Download /> Download PDF</button>}
      </header>
      {!page ? <div className="empty">
        <FilePlus2 /><h1>Open een PDF voor controle</h1>
        <p>Sleep hier één PDF naartoe. Het bestand blijft in je browser.</p>
        <button className="primary" onClick={() => file.current.click()}>PDF kiezen</button>
        <button onClick={() => openFile(null)}>Voorbeeld bekijken</button>
        {message && <p role="alert">{message}</p>}
      </div> : <div className="layout">
        <section className="reader" aria-label="PDF">
          <div className="tools">
            <div className="group">
              <IconButton title="Vorige pagina" icon={ChevronLeft} disabled={!current} onClick={() => go(current-1)} />
              <select aria-label="Pagina" value={current} onChange={e => go(Number(e.target.value))}>
                {reviews.map((r,i) => <option key={i} value={i}>{i+1}{r ? ' ✓' : ''}</option>)}
              </select>
              <span> / {count}</span>
              <IconButton title="Volgende pagina" icon={ChevronRight} disabled={current === count-1} onClick={() => go(current+1)} />
            </div>
            <div className="group">
              <IconButton title="Uitzoomen" icon={Minus} disabled={zoom <= 50} onClick={() => setZoom(zoom-25)} />
              <button className="percent" title="Aanpassen aan breedte" onClick={() => setZoom(100)}>{zoom}%</button>
              <IconButton title="Inzoomen" icon={Plus} disabled={zoom >= 300} onClick={() => setZoom(zoom+25)} />
            </div>
            <div className="group modes">
              {[['box', SquareDashed, 'Vak'], ['text', TextCursor, 'Tekst'], ['preview', Eye, 'Resultaat']].map(([key, Icon, title]) =>
                <button key={key} aria-pressed={mode === key} disabled={!text && key === 'text'}
                  onClick={() => {setMode(key); select(null); setMessage('');}}><Icon />{title}</button>)}
            </div>
            <div className="group">
              <IconButton title="Ongedaan maken" icon={Undo2} disabled={!past.length || preview} onClick={undo} />
              <IconButton title="Opnieuw" icon={Redo2} disabled={!future.length || preview} onClick={redo} />
            </div>
          </div>
          <div className="scroll" ref={scroller}>
            <div className="width">
              <Page key={current + mode} {...{page, mode, zoom, selected, select, update, add, canvas}}
                marks={visible} enabled={enabled} colors={color} />
            </div>
          </div>
        </section>
        <aside>
          <div className="summary">
            <div className="row"><FileText /><strong>{demo ? 'Fictief voorbeeld' : 'Geopende PDF'}</strong>
              <span className="spacer" />
              <IconButton title="PDF sluiten" icon={X} onClick={() => {
                if (demo || confirm('Sluiten en alle tijdelijke markeringen wissen?')) close();
              }} />
            </div>
            <div className="progress"><span style={{ width: checked/count*100 + '%' }} /></div>
            <small>{checked} van {count} pagina’s gecontroleerd</small>
          </div>
          <div className="panel">
            {!text && <p className="warning">Geen tekstlaag gevonden. Controleer deze pagina visueel en teken vakken op de scan.</p>}
            {preview && skipped.length > 0 && <p className="warning">
              Overgeslagen op deze pagina · {[...new Set(skipped.map(m => names[m.label]))].join(', ')}.
              Controleer of dit zichtbaar mag blijven.
            </p>}
            {preview ? <div className="check">
              <ShieldCheck /><h2>Controleer het resultaat</h2>
              <p>Bekijk de hele pagina, ook kop- en voetteksten, codes, handtekeningen en afbeeldingen.</p>
              <p>Alles buiten de zwarte vakken blijft zichtbaar. De nieuwe PDF bevat alleen paginabeelden.</p>
              <button onClick={() => setMode('box')}>Markeringen aanpassen</button>
            </div> : <>
              <h2>Annoteren</h2>
              <p>{mode === 'box' ? 'Sleep een vak over wat je wilt afschermen. Versleep het vak of een hoek om het aan te passen.' :
                'Klik op een woord of sleep over meerdere woorden om ze te markeren.'}</p>
              <LabelPicker label={activeLabel} onChange={chooseLabel}
                selection={selectedIndex+1} clear={() => select(null)} />
              {!enabled.has(activeLabel) && <small className="excluded-type">Dit type wordt niet afgeschermd.</small>}
              <form onSubmit={find}>
                <Search /><input aria-label="Zoekterm" type="text" autoComplete="off" spellCheck={false} value={query}
                  onChange={e => setQuery(e.target.value)} placeholder="Zoek op alle pagina’s" />
                <button disabled={!query.trim()} title="Alle treffers markeren">Markeer alle</button>
              </form>
              {detector && <button className="detect" disabled={!text} onClick={detect}><ScanLine /> Voorstellen via MedDeID</button>}
              <div className="listTitle"><strong>Op deze pagina</strong><span>{visible.length}</span></div>
              {!visible.length && <p>Nog geen markeringen.</p>}
              {visible.map((m,i) => <div key={m.id} className={'item' + (selected === m.id ? ' active' : '')}>
                <div className="row">
                  <button className="jump" onClick={() => focus(m)} style={{'--tone': color(m.label)}}>
                    <i /><span>{names[m.label]}<small>{m.source} · {i+1}{!enabled.has(m.label) && <b className="excluded-type"> · Overgeslagen</b>}</small></span>
                  </button>
                  <IconButton title={'Markering ' + (i+1) + ' verwijderen'} icon={Trash2} onClick={() => remove(m.id)} />
                </div>
              </div>)}
            </>}
          </div>
          <footer>
            {message && <p role="status">{message}</p>}
            {reviews[current] && <small className="done"><CircleCheck /> Pagina {current+1} gecontroleerd</small>}
            {!preview && <button className="primary" onClick={() => { setMode('preview'); select(null); setMessage(''); }}>
              <Eye /> Resultaat bekijken</button>}
            {preview && !reviews[current] && <button className="primary" onClick={approve}><Check /> Pagina {current+1} gecontroleerd</button>}
            {preview && reviews[current] && nextOpen >= 0 && <button className="primary"
              onClick={() => { setMode('box'); go(nextOpen); }}>Naar pagina {nextOpen+1} <ArrowRight /></button>}
            {checked === count && !masked && <p>Scherm minstens één markering af voor export.</p>}
          </footer>
        </aside>
      </div>}
    </div>
    {settings && <RedactionSettings enabled={enabled} marks={marks} apply={applyTypes} close={() => setSettings(false)} />}
    {busy && <div className="busy" role="status">{busy}</div>}
  </main>;
}

export function mount(container, detector) {
  const root = createRoot(container);
  root.render(<PdfViewer detector={detector} />);
  return () => root.unmount();
}

const standalone = document.getElementById('pdf-viewer');
if (standalone) {
  const route = standalone.dataset.meddeid;
  mount(standalone, route ? sameOriginDetector(route) : null);
}
