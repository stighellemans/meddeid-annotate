import React, { useEffect, useRef, useState } from 'react';
import { Settings, X } from 'lucide-react';
import { labels, names } from './labels.js';
import { labelKeys } from './shortcuts.js';

const groups = [
  ['Namen', 'Name'], ['Adressen en locaties', 'Address_Location'],
  ['Identificatienummers', 'ID'], ['Organisaties', 'Organization'],
  ['Andere gegevens', null],
];

export default function RedactionSettings({ enabled, marks, apply, close }) {
  const dialog = useRef(null);
  const [draft, setDraft] = useState(enabled);
  const counts = new Map();
  for (const { label } of marks) counts.set(label, (counts.get(label) ?? 0) + 1);
  const skipped = marks.filter(m => !draft.has(m.label)).length;

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  function toggle(label) {
    const next = new Set(draft);
    if (next.has(label)) next.delete(label);
    else next.add(label);
    setDraft(next);
  }
  return <dialog className="settings" aria-labelledby="settings-title" ref={dialog} onCancel={close}>
    <div className="row">
      <Settings /><h2 id="settings-title">Wat wil je afschermen?</h2>
      <span className="spacer" />
      <button className="icon" aria-label="Instellingen sluiten" onClick={close}><X /></button>
    </div>
    <p>Alleen aangevinkte types krijgen een zwart vak. Dit geldt ook voor handmatige markeringen en volgende PDF’s in dit tabblad tot je herlaadt.</p>
    <div className="row choices">
      <strong>{draft.size} van {labels.length} types</strong>
      <span className="spacer" />
      <button onClick={() => setDraft(new Set(labels))}>Alles</button>
      <button onClick={() => setDraft(new Set())}>Geen</button>
    </div>
    <div className="types">
      {groups.map(([name, category]) => <fieldset key={name}>
        <legend>{name}</legend>
        {labels.filter(key => category ? key.startsWith(category + ':') : !key.includes(':')).map(key =>
          <label key={key}>
            <input type="checkbox" checked={draft.has(key)} onChange={() => toggle(key)} aria-label={names[key]} />
            {names[key]} <span className="spacer" />
            {counts.has(key) && <small title="Markeringen in dit document">{counts.get(key)}</small>}
            <kbd>{labelKeys(key)}</kbd>
          </label>)}
      </fieldset>)}
    </div>
    <p role="status" className={skipped ? 'warning' : ''}>
      {skipped ? (skipped === 1 ? '1 markering wordt overgeslagen.' : skipped + ' markeringen worden overgeslagen.') +
        ' Controleer wat zichtbaar blijft. Overlappende actieve vakken blijven zwart.' :
        'Deze keuze bepaalt de export. Ze start geen automatische detectie.'}
    </p>
    <div className="row actions">
      <button onClick={close}>Annuleren</button>
      <button className="primary" onClick={() => apply(draft)}>Toepassen</button>
    </div>
  </dialog>;
}
