import assert from 'node:assert/strict';
import test from 'node:test';
import { loadConfig } from '../src/config/env.js';
import { parseFlexibleDate } from '../src/utils/dateUtils.js';
import { toFieldKey, toSlug } from '../src/utils/slugUtils.js';
import {
  inferDayStatusFromReason,
  parseBoolInput,
  parseFieldInput,
  parseNumberInput
} from '../src/utils/valueParser.js';

test('parseFlexibleDate handles DD/M/YY spreadsheet dates and ISO dates', () => {
  assert.equal(parseFlexibleDate('19/9/26', 'dmy'), '2026-09-19');
  assert.equal(parseFlexibleDate('1/10/26', 'dmy'), '2026-10-01');
  assert.equal(parseFlexibleDate('2026-12-20', 'dmy'), '2026-12-20');
  assert.equal(parseFlexibleDate('10/18/26', 'mdy'), '2026-10-18');
  assert.equal(parseFlexibleDate('not-a-date', 'dmy'), null);
});

test('parseBoolInput and parseNumberInput coerce friendly shortcut inputs', () => {
  assert.equal(parseBoolInput('Yes'), 1);
  assert.equal(parseBoolInput('true'), 1);
  assert.equal(parseBoolInput('No'), 0);
  assert.equal(parseBoolInput(''), null);
  assert.equal(parseBoolInput('maybe'), undefined);
  assert.equal(parseNumberInput('68.35 kg'), 68.35);
  assert.equal(parseNumberInput('-0.2'), -0.2);
});

test('parseFieldInput enforces scale bounds and select options', () => {
  const scaleField = { field_type: 'scale', label: 'Mood', options_json: { min: 1, max: 5 } };
  assert.equal(parseFieldInput(scaleField, 4).value_num, 4);
  assert.ok(parseFieldInput(scaleField, 9).error);

  const selectField = { field_type: 'select', label: 'Split', options_json: ['Push', 'Pull'] };
  assert.equal(parseFieldInput(selectField, 'push').value_text, 'Push');
  assert.ok(parseFieldInput(selectField, 'Yoga').error);
});

test('inferDayStatusFromReason tags sick, travel, and rest notes', () => {
  assert.equal(inferDayStatusFromReason('Very sick'), 'sick');
  assert.equal(inferDayStatusFromReason('Sick with fever and headache'), 'sick');
  assert.equal(inferDayStatusFromReason('Flight to conference'), 'travel');
  assert.equal(inferDayStatusFromReason('Planned rest day'), 'rest');
  assert.equal(inferDayStatusFromReason('Good start'), 'normal');
});

test('slug and field key helpers generate clean API names', () => {
  assert.equal(toSlug('Daily Health & Cut'), 'daily-health-cut');
  assert.equal(toFieldKey('Weight (before workout)'), 'weight');
  assert.equal(toFieldKey('No Fried/No Sugar'), 'no_fried_no_sugar');
});

test('loadConfig fails fast in production when JWT_SECRET is missing or weak', () => {
  assert.throws(() => loadConfig({ NODE_ENV: 'production', JWT_SECRET: '' }), /JWT_SECRET/);
  assert.throws(() => loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'too-short' }), /JWT_SECRET/);
  assert.throws(
    () => loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'replace-with-a-random-string-at-least-32-characters-long' }),
    /JWT_SECRET/
  );
  const valid = loadConfig({ NODE_ENV: 'production', JWT_SECRET: 'a'.repeat(40) });
  assert.equal(valid.cookieSecure, true);
});
