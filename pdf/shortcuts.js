import shortcuts from '../config/label-shortcuts.json' with { type: 'json' };
import taxonomy from '../contracts/taxonomy.json' with { type: 'json' };

const titles = {
  Name: 'Naam', Address_Location: 'Adres', Organization: 'Organisatie', ID: 'Nummer',
  Age_Birthdate: 'Leeftijd', Contactdetails: 'Contact', Date: 'Datum', Profession: 'Beroep',
  Anonymize_Other: 'Overig', Patient: 'Patiënt', Caregiver: 'Zorgverlener',
  Other: 'Andere', Healthcare: 'Zorginstelling',
};

function binding(value, keys) {
  return { value, key: keys[value]?.toUpperCase(), title: titles[value] };
}

export const categories = taxonomy.categories.map(c => binding(c, shortcuts.category_shortcuts));

export function subtypes(label) {
  const category = label.split(':')[0];
  return taxonomy.subtypes_by_category[category].map(s => binding(s, shortcuts.subtype_shortcuts));
}

export function shortcutLabel(label, key) {
  const token = key.toUpperCase();
  const [category, subtype] = label.split(':');
  const next = categories.find(c => c.key === token);
  if (next) {
    const allowed = taxonomy.subtypes_by_category[next.value];
    if (!allowed.length) return next.value;
    return next.value + ':' + (allowed.includes(subtype) ? subtype : allowed[0]);
  }
  const role = subtypes(label).find(s => s.key === token);
  return role ? category + ':' + role.value : null;
}

export function labelKeys(label) {
  const [category, subtype] = label.split(':');
  return [shortcuts.category_shortcuts[category], shortcuts.subtype_shortcuts[subtype]]
    .filter(Boolean).join(' ').toUpperCase();
}
