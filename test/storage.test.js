import test from 'node:test';
import assert from 'node:assert/strict';
import { makeBackup, readBackup } from '../src/storage.js';
import { sampleData } from '../src/sample.js';

test('a backup restores exactly what was saved', () => {
  const data = sampleData('2026-06-20');
  assert.deepEqual(readBackup(makeBackup(data)), data);
});

test('files that are not a valid backup are refused', () => {
  const file = (data) => JSON.stringify({ app: 'budget-tracker', version: 1, data });
  const bad = [
    'not json',
    'null',
    '{}',
    file({ months: [] }),
    file({ months: { '2026-01': { a: { d: '2026-02-01', c: 'x', a: 1 } } } }),
    file({ months: { '2026-01': { a: { d: '2026-01-01', c: 'x', a: '12' } } } }),
    file({ accounts: { a: { n: 'A', k: 'unknown', h: {} } } }),
  ];
  for (const text of bad) assert.throws(() => readBackup(text), /isn’t a backup/);
});

test('sample data never runs past today', () => {
  for (const today of ['2026-01-01', '2028-02-29', '2026-12-31']) {
    const dates = Object.values(sampleData(today).months).flatMap((m) => Object.values(m).map((e) => e.d));
    assert.ok(dates.length > 50);
    assert.ok(dates.every((d) => d <= today));
  }
});
