import assert from 'node:assert/strict';
import test from 'node:test';
import { formatPersonName } from './formatPersonName.js';

test('formats lowercase, uppercase, and mixed-case names', () => {
  assert.equal(formatPersonName('satyam patel'), 'Satyam Patel');
  assert.equal(formatPersonName('SATYAM PATEL'), 'Satyam Patel');
  assert.equal(formatPersonName('sAtYaM pAtEl'), 'Satyam Patel');
  assert.equal(formatPersonName('amaresh maurya'), 'Amaresh Maurya');
  assert.equal(formatPersonName('krishna shrivashtav'), 'Krishna Shrivashtav');
});

test('formats multiple words and middle names', () => {
  assert.equal(formatPersonName('mary jane watson'), 'Mary Jane Watson');
  assert.equal(formatPersonName('  satyam   kumar   patel  '), 'Satyam Kumar Patel');
});

test('formats hyphenated and apostrophe-separated names', () => {
  assert.equal(formatPersonName('mary-jane'), 'Mary-Jane');
  assert.equal(formatPersonName("o'brien"), "O'Brien");
  assert.equal(formatPersonName("O'BRIEN"), "O'Brien");
  assert.equal(formatPersonName("jean-luc d'angelo"), "Jean-Luc D'Angelo");
  assert.equal(formatPersonName('anne-marie O’CONNOR'), 'Anne-Marie O’Connor');
});

test('formats initials after a period', () => {
  assert.equal(formatPersonName('dr. satyam patel'), 'Dr. Satyam Patel');
  assert.equal(formatPersonName('j.k. rowling'), 'J.K. Rowling');
});

test('handles null, undefined, and blank values', () => {
  assert.equal(formatPersonName(null), '');
  assert.equal(formatPersonName(undefined), '');
  assert.equal(formatPersonName(''), '');
  assert.equal(formatPersonName('   '), '');
});

test('does not rewrite email addresses', () => {
  assert.equal(formatPersonName('satyam.patel@hospital.com'), 'satyam.patel@hospital.com');
  assert.equal(formatPersonName('  SATYAM@Hospital.com  '), 'SATYAM@Hospital.com');
});

test('is idempotent', () => {
  const samples = ['Satyam Patel', 'Mary-Jane O\'Brien', 'Dr. Satyam Patel', '—'];
  for (const sample of samples) {
    assert.equal(formatPersonName(formatPersonName(sample)), formatPersonName(sample));
  }
});
