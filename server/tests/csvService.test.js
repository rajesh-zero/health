import assert from 'node:assert/strict';
import test from 'node:test';
import {
  neutralizeSpreadsheetFormula,
  parseCsvText,
  serializeLogsToCsv
} from '../src/services/csvService.js';

test('parseCsvText handles quoted fields and spreadsheet line endings', () => {
  const sample = 'Date,Weight,Reason\r\n19/9/26,68.35,"Good start, feeling light"\r\n20/9/26,68.55,""\r\n';
  const parsed = parseCsvText(sample);
  assert.deepEqual(parsed.headers, ['Date', 'Weight', 'Reason']);
  assert.equal(parsed.records.length, 2);
  assert.equal(parsed.records[0].Reason, 'Good start, feeling light');
});

test('neutralizeSpreadsheetFormula prefixes dangerous formula characters', () => {
  assert.equal(neutralizeSpreadsheetFormula('=SUM(A1:A2)'), "'=SUM(A1:A2)");
  assert.equal(neutralizeSpreadsheetFormula('+123'), "'+123");
  assert.equal(neutralizeSpreadsheetFormula('-5'), "'-5");
  assert.equal(neutralizeSpreadsheetFormula('@cmd'), "'@cmd");
  assert.equal(neutralizeSpreadsheetFormula('\tbad'), "'\tbad");
  assert.equal(neutralizeSpreadsheetFormula('\rbad'), "'\rbad");
  assert.equal(neutralizeSpreadsheetFormula('Normal note'), 'Normal note');
});

test('serializeLogsToCsv outputs formula-safe cells', () => {
  const fields = [
    { field_key: 'weight', label: 'Weight', field_type: 'number' },
    { field_key: 'workout', label: 'Workout', field_type: 'boolean' }
  ];
  const rows = [
    {
      log_date: '2026-10-01',
      day_status: 'normal',
      reason: '=HYPERLINK("http://bad")',
      values: { weight: 67.65, workout: true }
    }
  ];
  const csv = serializeLogsToCsv(fields, rows);
  assert.ok(csv.includes("'=HYPERLINK("));
  assert.ok(csv.includes(',Yes,'));
  assert.ok(csv.includes('67.65'));
});
