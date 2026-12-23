import assert from 'node:assert/strict';
import test from 'node:test';
import taxonomy from '../contracts/taxonomy.json' with { type: 'json' };
import { categories, labelKeys, shortcutLabel } from '../pdf/shortcuts.js';

test('the Annotate key sequences reach every canonical PDF label from any previous type', () => {
  for (const from of taxonomy.entity_labels) {
    for (const to of taxonomy.entity_labels) {
      const result = labelKeys(to).toLowerCase().split(' ').reduce(shortcutLabel, from);
      assert.equal(result, to);
    }
    for (const { key } of categories) {
      assert.ok(taxonomy.entity_labels.includes(shortcutLabel(from, key)));
    }
  }
});

test('compatible subtypes survive category changes and invalid combinations are ignored', () => {
  assert.equal(shortcutLabel('Name:Caregiver', 'i'), 'ID:Caregiver');
  assert.equal(shortcutLabel('Date', 'o'), 'Organization:Healthcare');
  assert.equal(shortcutLabel('ID:Patient', 'f'), null);
  assert.equal(shortcutLabel('Contactdetails', 'z'), null);
  assert.equal(shortcutLabel('Name:Other', 'l'), 'Age_Birthdate');
});
