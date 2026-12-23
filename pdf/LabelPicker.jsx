import React from 'react';
import { Keyboard } from 'lucide-react';
import { names, color } from './labels.js';
import { categories, labelKeys, shortcutLabel, subtypes } from './shortcuts.js';

export default function LabelPicker({ label, onChange, selection, clear }) {
  const [category, subtype] = label.split(':');
  const title = selection ? 'Categorie wijzigen' : 'Categorie voor nieuwe markeringen';
  function keys(items, active) {
    return <div className="key-grid">
      {items.map(item => <button key={item.value} type="button" aria-pressed={item.value === active}
        aria-keyshortcuts={item.key} title={names[shortcutLabel(label, item.key)]}
        onClick={() => onChange(shortcutLabel(label, item.key))}>
        <kbd>{item.key}</kbd>{item.title}
      </button>)}
    </div>;
  }
  return <div className="label-controls">
    <div className="row">
      <strong>{selection ? 'Markering ' + selection : 'Nieuwe markering'}</strong>
      {selection > 0 && <button className="clear-selection" onClick={clear}>Deselecteer <kbd>Esc</kbd></button>}
    </div>
    <div className="picker" style={{ '--tone': color(label) }}>
      <i /><select value={label} aria-label={title} onChange={e => onChange(e.target.value)}>
        {Object.keys(names).map(key => <option key={key} value={key}>{names[key]} · {labelKeys(key)}</option>)}
      </select>
    </div>
    <details className="shortcuts">
      <summary><Keyboard /> Sneltoetsen</summary>
      {keys(categories, category)}
      {subtype && keys(subtypes(label), subtype)}
    </details>
  </div>;
}
