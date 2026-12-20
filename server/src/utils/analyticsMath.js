import { addDays, daysBetween, enumerateDates, startOfWeekMonday } from './dateUtils.js';
import { roundDecimal } from './valueParser.js';

export const PAUSED_STATUSES = new Set(['sick', 'rest', 'travel']);

export function computeRollingAverage(points, windowDays = 7) {
  return points.map((point, index) => {
    const windowValues = [];
    for (let i = index; i >= 0; i -= 1) {
      const candidate = points[i];
      const gap = daysBetween(candidate.date, point.date);
      if (gap >= windowDays) break;
      if (candidate.value !== null && candidate.value !== undefined) {
        windowValues.push(candidate.value);
      }
    }
    if (windowValues.length === 0) return { ...point, rollingAvg: null };
    const avg = windowValues.reduce((sum, val) => sum + val, 0) / windowValues.length;
    return { ...point, rollingAvg: roundDecimal(avg, 2) };
  });
}

export function computeHabitStreaks(dateList, valueByDate, statusByDate, todayIso) {
  let currentStreak = 0;
  let bestStreak = 0;
  let running = 0;

  for (const date of dateList) {
    const status = statusByDate.get(date) || 'normal';
    const val = valueByDate.get(date);
    if (val === true) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else if (PAUSED_STATUSES.has(status)) {
      continue;
    } else if (val === false) {
      running = 0;
    } else if (date !== todayIso) {
      running = 0;
    }
  }

  for (let i = dateList.length - 1; i >= 0; i -= 1) {
    const date = dateList[i];
    if (date > todayIso) continue;
    const status = statusByDate.get(date) || 'normal';
    const val = valueByDate.get(date);
    if (val === true) {
      currentStreak += 1;
    } else if (PAUSED_STATUSES.has(status)) {
      continue;
    } else if (date === todayIso && (val === null || val === undefined)) {
      continue;
    } else {
      break;
    }
  }

  return { currentStreak, bestStreak };
}

export function computeGoalProjection(seriesPoints, targetValue, targetDirection) {
  if (targetValue === null || targetValue === undefined || targetDirection === 'none') {
    return null;
  }
  const numericPoints = seriesPoints.filter((p) => p.value !== null && p.value !== undefined);
  if (numericPoints.length < 3) return null;

  const latest = numericPoints[numericPoints.length - 1];
  const recentWindow = numericPoints.slice(-21);
  const first = recentWindow[0];
  const spanDays = Math.max(1, daysBetween(first.date, latest.date));
  if (spanDays < 3) return null;

  const slopePerDay = (latest.value - first.value) / spanDays;
  const pacePerWeek = roundDecimal(slopePerDay * 7, 2);
  const remaining = roundDecimal(targetValue - latest.value, 2);

  if (targetDirection === 'lower' && latest.value <= targetValue) {
    return { status: 'reached', pacePerWeek, remaining: 0, estimatedDays: 0, estimatedDate: latest.date };
  }
  if (targetDirection === 'higher' && latest.value >= targetValue) {
    return { status: 'reached', pacePerWeek, remaining: 0, estimatedDays: 0, estimatedDate: latest.date };
  }

  if (targetDirection === 'lower' && slopePerDay >= -0.0005) {
    return { status: 'off_pace', pacePerWeek, remaining, estimatedDays: null, estimatedDate: null };
  }
  if (targetDirection === 'higher' && slopePerDay <= 0.0005) {
    return { status: 'off_pace', pacePerWeek, remaining, estimatedDays: null, estimatedDate: null };
  }
  if (targetDirection === 'exact' && Math.abs(remaining) < 0.01) {
    return { status: 'reached', pacePerWeek, remaining: 0, estimatedDays: 0, estimatedDate: latest.date };
  }
  if (targetDirection === 'exact') {
    return { status: 'tracking', pacePerWeek, remaining, estimatedDays: null, estimatedDate: null };
  }

  const estimatedDays = Math.ceil(Math.abs(remaining / slopePerDay));
  if (estimatedDays > 730) {
    return { status: 'slow_pace', pacePerWeek, remaining, estimatedDays: null, estimatedDate: null };
  }

  return {
    status: 'on_track',
    pacePerWeek,
    remaining,
    estimatedDays,
    estimatedDate: addDays(latest.date, estimatedDays)
  };
}

export function computeCorrelationHints(booleanFields, numericFields, entriesByDate, dateList) {
  const hints = [];

  for (const numField of numericFields.slice(0, 2)) {
    for (const boolField of booleanFields) {
      const doneDeltas = [];
      const missedDeltas = [];

      for (let i = 1; i < dateList.length; i += 1) {
        const prevDate = dateList[i - 1];
        const currDate = dateList[i];
        const prevVal = entriesByDate.get(prevDate)?.get(numField.id);
        const currVal = entriesByDate.get(currDate)?.get(numField.id);
        const habitVal = entriesByDate.get(prevDate)?.get(boolField.id);
        if (typeof prevVal !== 'number' || typeof currVal !== 'number') continue;
        if (typeof habitVal !== 'boolean') continue;
        const delta = currVal - prevVal;
        if (habitVal) {
          doneDeltas.push(delta);
        } else {
          missedDeltas.push(delta);
        }
      }

      if (doneDeltas.length < 3 || missedDeltas.length < 2) continue;
      const doneAvg = doneDeltas.reduce((a, b) => a + b, 0) / doneDeltas.length;
      const missedAvg = missedDeltas.reduce((a, b) => a + b, 0) / missedDeltas.length;
      const gap = roundDecimal(doneAvg - missedAvg, 2);
      if (Math.abs(gap) < 0.03) continue;

      const isAligned =
        numField.target_direction === 'lower' ? gap < 0 : numField.target_direction === 'higher' ? gap > 0 : true;

      hints.push({
        habitFieldId: boolField.id,
        habitLabel: boolField.label,
        metricFieldId: numField.id,
        metricLabel: numField.label,
        unit: numField.unit || '',
        doneAvgDelta: roundDecimal(doneAvg, 2),
        missedAvgDelta: roundDecimal(missedAvg, 2),
        doneSamples: doneDeltas.length,
        missedSamples: missedDeltas.length,
        difference: gap,
        aligned: isAligned
      });
    }
  }

  return hints.sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference)).slice(0, 4);
}

export function buildWeeklyCompletion(valueByDate, statusByDate, todayIso, weeklyTargetDays) {
  const weekStart = startOfWeekMonday(todayIso);
  const weekDates = enumerateDates(weekStart, addDays(weekStart, 6));
  const days = weekDates.map((date) => ({
    date,
    value: valueByDate.get(date) ?? null,
    status: statusByDate.get(date) || 'normal',
    isFuture: date > todayIso
  }));
  const doneCount = days.filter((d) => d.value === true).length;
  const target = weeklyTargetDays ? Number(weeklyTargetDays) : 7;
  return {
    weekStart,
    doneCount,
    target,
    days
  };
}
