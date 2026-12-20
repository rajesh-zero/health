import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeCorrelationHints,
  computeGoalProjection,
  computeHabitStreaks,
  computeRollingAverage
} from '../src/utils/analyticsMath.js';

test('computeRollingAverage averages values within 7-day window', () => {
  const points = [
    { date: '2026-10-01', value: 68 },
    { date: '2026-10-02', value: 67 },
    { date: '2026-10-03', value: null },
    { date: '2026-10-04', value: 66 }
  ];
  const result = computeRollingAverage(points, 7);
  assert.equal(result[0].rollingAvg, 68);
  assert.equal(result[1].rollingAvg, 67.5);
  assert.equal(result[2].rollingAvg, 67.5);
  assert.equal(result[3].rollingAvg, 67);
});

test('computeHabitStreaks pauses streaks on sick/rest/travel days', () => {
  const dates = [
    '2026-10-14',
    '2026-10-15',
    '2026-10-16',
    '2026-10-17',
    '2026-10-18',
    '2026-10-19'
  ];
  const values = new Map([
    ['2026-10-14', true],
    ['2026-10-15', true],
    ['2026-10-16', null],
    ['2026-10-17', null],
    ['2026-10-18', true],
    ['2026-10-19', true]
  ]);
  const statuses = new Map([
    ['2026-10-16', 'sick'],
    ['2026-10-17', 'rest']
  ]);

  const { currentStreak, bestStreak } = computeHabitStreaks(dates, values, statuses, '2026-10-19');
  assert.equal(currentStreak, 4);
  assert.equal(bestStreak, 4);
});

test('computeHabitStreaks breaks on explicit No or unlogged normal past day', () => {
  const dates = ['2026-10-15', '2026-10-16', '2026-10-17', '2026-10-18'];
  const values = new Map([
    ['2026-10-15', true],
    ['2026-10-16', false],
    ['2026-10-17', true],
    ['2026-10-18', null]
  ]);
  const { currentStreak, bestStreak } = computeHabitStreaks(dates, values, new Map(), '2026-10-18');
  assert.equal(currentStreak, 1);
  assert.equal(bestStreak, 1);
});

test('computeGoalProjection estimates days when moving toward lower target', () => {
  const series = [
    { date: '2026-10-01', value: 68.0 },
    { date: '2026-10-08', value: 67.3 },
    { date: '2026-10-15', value: 66.6 }
  ];
  const proj = computeGoalProjection(series, 64.6, 'lower');
  assert.equal(proj.status, 'on_track');
  assert.equal(proj.pacePerWeek, -0.7);
  assert.equal(proj.estimatedDays, 20);
  assert.equal(proj.estimatedDate, '2026-11-04');
});

test('computeCorrelationHints finds next-day metric gap between Yes and No habit days', () => {
  const dates = [
    '2026-10-01',
    '2026-10-02',
    '2026-10-03',
    '2026-10-04',
    '2026-10-05',
    '2026-10-06',
    '2026-10-07'
  ];
  const entriesByDate = new Map([
    ['2026-10-01', new Map([[1, 68.0], [2, true]])],
    ['2026-10-02', new Map([[1, 67.8], [2, true]])],
    ['2026-10-03', new Map([[1, 67.6], [2, true]])],
    ['2026-10-04', new Map([[1, 67.4], [2, false]])],
    ['2026-10-05', new Map([[1, 67.7], [2, false]])],
    ['2026-10-06', new Map([[1, 68.0], [2, true]])],
    ['2026-10-07', new Map([[1, 67.8], [2, true]])]
  ]);
  const hints = computeCorrelationHints(
    [{ id: 2, label: 'No Fried / No Sugar' }],
    [{ id: 1, label: 'Weight', unit: 'kg', target_direction: 'lower' }],
    entriesByDate,
    dates
  );
  assert.equal(hints.length, 1);
  assert.equal(hints[0].doneAvgDelta, -0.2);
  assert.equal(hints[0].missedAvgDelta, 0.3);
  assert.equal(hints[0].aligned, true);
});
