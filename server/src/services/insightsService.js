import {
  buildWeeklyCompletion,
  computeCorrelationHints,
  computeGoalProjection,
  computeHabitStreaks,
  computeRollingAverage,
  PAUSED_STATUSES
} from '../utils/analyticsMath.js';
import { addDays, enumerateDates, todayInTimezone } from '../utils/dateUtils.js';
import { HttpError } from '../utils/httpError.js';
import { extractEntryValue, roundDecimal } from '../utils/valueParser.js';

export function createInsightsService({ userRepository, plannerRepository, fieldRepository, logRepository }) {
  async function getInsights(userId, plannerId, rangeDays = 30) {
    const user = await userRepository.findById(userId);
    const planner = await plannerRepository.findById(userId, plannerId);
    if (!planner) throw new HttpError(404, 'Planner not found.');

    const todayIso = todayInTimezone(user?.timezone || 'UTC');
    const fields = await fieldRepository.listByPlanner(userId, plannerId);
    const allLogs = await logRepository.listDayLogs(userId, plannerId);
    const allEntries = await logRepository.listEntries(userId, plannerId);

    const earliestLog = allLogs[0]?.log_date || todayIso;
    let rangeStart = rangeDays === 'all' ? earliestLog : addDays(todayIso, -(Number(rangeDays) - 1));
    if (rangeStart > todayIso) rangeStart = todayIso;

    const fieldMap = new Map(fields.map((f) => [f.id, f]));
    const statusByDate = new Map(allLogs.map((l) => [l.log_date, l.day_status]));
    const reasonByDate = new Map(allLogs.map((l) => [l.log_date, l.reason]));

    const entriesByFieldId = new Map();
    const entriesByDate = new Map();
    for (const entry of allEntries) {
      const field = fieldMap.get(entry.field_id);
      if (!field) continue;
      const val = extractEntryValue(field, entry);
      if (!entriesByFieldId.has(field.id)) entriesByFieldId.set(field.id, new Map());
      entriesByFieldId.get(field.id).set(entry.log_date, val);
      if (!entriesByDate.has(entry.log_date)) entriesByDate.set(entry.log_date, new Map());
      entriesByDate.get(entry.log_date).set(field.id, val);
    }

    const chartDates = enumerateDates(rangeStart, todayIso);
    const heatmapStart = addDays(todayIso, -83);
    const heatmapDates = enumerateDates(heatmapStart, todayIso);
    const fullHistoryStart = earliestLog < heatmapStart ? earliestLog : heatmapStart;
    const fullDates = enumerateDates(fullHistoryStart, todayIso);

    const numericInsights = [];
    const habitInsights = [];
    const selectInsights = [];

    for (const field of fields.filter((f) => f.chart_enabled)) {
      const valueByDate = entriesByFieldId.get(field.id) || new Map();
      const effectiveUnit = field.use_profile_default === 'weight' ? user?.weight_unit || field.unit : field.unit;
      const effectiveTarget =
        field.target_value !== null && field.target_value !== undefined
          ? Number(field.target_value)
          : field.use_profile_default === 'weight' && user?.target_weight !== null && user?.target_weight !== undefined
            ? Number(user.target_weight)
            : null;

      if (field.field_type === 'number' || field.field_type === 'duration' || field.field_type === 'scale') {
        const rawPoints = chartDates.map((date) => ({
          date,
          value: typeof valueByDate.get(date) === 'number' ? valueByDate.get(date) : null,
          status: statusByDate.get(date) || 'normal',
          reason: reasonByDate.get(date) || null
        }));
        const series = computeRollingAverage(rawPoints, 7);
        const loggedPoints = series.filter((p) => p.value !== null);
        const valuesOnly = loggedPoints.map((p) => p.value);

        const latest = loggedPoints.length ? loggedPoints[loggedPoints.length - 1] : null;
        const first = loggedPoints.length ? loggedPoints[0] : null;
        const average = valuesOnly.length ? roundDecimal(valuesOnly.reduce((a, b) => a + b, 0) / valuesOnly.length, 2) : null;
        const min = valuesOnly.length ? roundDecimal(Math.min(...valuesOnly), 2) : null;
        const max = valuesOnly.length ? roundDecimal(Math.max(...valuesOnly), 2) : null;
        const totalChange = latest && first && loggedPoints.length > 1 ? roundDecimal(latest.value - first.value, 2) : null;

        const projection = computeGoalProjection(series, effectiveTarget, field.target_direction);

        const allLoggedVals = fullDates
          .map((d) => ({ date: d, value: valueByDate.get(d) }))
          .filter((p) => typeof p.value === 'number');
        const profileStart =
          field.use_profile_default === 'weight' && user?.default_weight !== null && user?.default_weight !== undefined
            ? Number(user.default_weight)
            : null;
        const startValue = profileStart ?? allLoggedVals[0]?.value ?? first?.value ?? null;

        let goalProgressPct = null;
        if (effectiveTarget !== null && startValue !== null && latest?.value !== null && latest?.value !== undefined) {
          const totalSpan = Math.abs(effectiveTarget - startValue);
          if (totalSpan > 0.001) {
            if (field.target_direction === 'lower') {
              goalProgressPct = Math.round(((startValue - latest.value) / (startValue - effectiveTarget)) * 100);
            } else if (field.target_direction === 'higher') {
              goalProgressPct = Math.round(((latest.value - startValue) / (effectiveTarget - startValue)) * 100);
            } else {
              const dist = Math.abs(latest.value - effectiveTarget);
              goalProgressPct = Math.round((1 - dist / Math.max(totalSpan, dist)) * 100);
            }
            goalProgressPct = Math.max(0, Math.min(100, goalProgressPct));
          } else if (Math.abs(latest.value - effectiveTarget) < 0.01) {
            goalProgressPct = 100;
          }
        }

        const last7From = addDays(todayIso, -6);
        const prev7From = addDays(todayIso, -13);
        const prev7To = addDays(todayIso, -7);
        const last7Vals = allLoggedVals.filter((p) => p.date >= last7From && p.date <= todayIso).map((p) => p.value);
        const prev7Vals = allLoggedVals.filter((p) => p.date >= prev7From && p.date <= prev7To).map((p) => p.value);
        const rollingAvg7d = last7Vals.length > 0 ? roundDecimal(last7Vals.reduce((a, b) => a + b, 0) / last7Vals.length, 2) : null;
        const prevRollingAvg7d = prev7Vals.length > 0 ? roundDecimal(prev7Vals.reduce((a, b) => a + b, 0) / prev7Vals.length, 2) : null;
        const rollingDelta7d =
          rollingAvg7d !== null && prevRollingAvg7d !== null ? roundDecimal(rollingAvg7d - prevRollingAvg7d, 2) : null;

        numericInsights.push({
          fieldId: field.id,
          fieldKey: field.field_key,
          label: field.label,
          fieldType: field.field_type,
          unit: effectiveUnit || '',
          targetValue: effectiveTarget,
          targetDirection: field.target_direction,
          targetBandMin: field.target_band_min ?? null,
          targetBandMax: field.target_band_max ?? null,
          startValue,
          goalProgressPct,
          rollingAvg7d,
          prevRollingAvg7d,
          rollingDelta7d,
          latestValue: latest?.value ?? null,
          latestDate: latest?.date ?? null,
          average,
          min,
          max,
          totalChange,
          loggedCount: loggedPoints.length,
          projection,
          series
        });
      } else if (field.field_type === 'boolean') {
        const { currentStreak, bestStreak } = computeHabitStreaks(fullDates, valueByDate, statusByDate, todayIso);
        let doneCount = 0;
        let missedCount = 0;
        let pausedCount = 0;
        for (const date of chartDates) {
          const status = statusByDate.get(date) || 'normal';
          const val = valueByDate.get(date);
          if (val === true) doneCount += 1;
          else if (PAUSED_STATUSES.has(status)) pausedCount += 1;
          else if (val === false) missedCount += 1;
        }
        const denom = doneCount + missedCount;
        const completionRate = denom > 0 ? Math.round((doneCount / denom) * 100) : null;
        const weekly = buildWeeklyCompletion(valueByDate, statusByDate, todayIso, field.weekly_target_days);

        habitInsights.push({
          fieldId: field.id,
          fieldKey: field.field_key,
          label: field.label,
          weeklyTargetDays: field.weekly_target_days,
          doneCount,
          missedCount,
          pausedCount,
          completionRate,
          currentStreak,
          bestStreak,
          weekly
        });
      } else if (field.field_type === 'select') {
        const counts = {};
        for (const date of chartDates) {
          const val = valueByDate.get(date);
          if (val) counts[val] = (counts[val] || 0) + 1;
        }
        const breakdown = Object.entries(counts)
          .map(([option, count]) => ({ option, count }))
          .sort((a, b) => b.count - a.count);
        selectInsights.push({
          fieldId: field.id,
          fieldKey: field.field_key,
          label: field.label,
          total: breakdown.reduce((s, item) => s + item.count, 0),
          breakdown
        });
      }
    }

    const activeBooleanFields = fields.filter((f) => f.field_type === 'boolean');
    const heatmap = heatmapDates.map((date) => {
      const status = statusByDate.get(date) || 'normal';
      const reason = reasonByDate.get(date) || null;
      let done = 0;
      let answered = 0;
      let loggedAny = false;
      for (const field of fields) {
        const val = entriesByFieldId.get(field.id)?.get(date);
        if (val !== null && val !== undefined) loggedAny = true;
      }
      for (const bf of activeBooleanFields) {
        const val = entriesByFieldId.get(bf.id)?.get(date);
        if (val === true) {
          done += 1;
          answered += 1;
        } else if (val === false) {
          answered += 1;
        }
      }
      const ratio = activeBooleanFields.length > 0 && answered > 0 ? done / activeBooleanFields.length : loggedAny ? 1 : 0;
      return {
        date,
        dayStatus: status,
        reason,
        done,
        total: activeBooleanFields.length,
        loggedAny,
        ratio: roundDecimal(ratio, 2)
      };
    });

    const correlations = computeCorrelationHints(
      fields.filter((f) => f.field_type === 'boolean'),
      fields.filter((f) => f.field_type === 'number'),
      entriesByDate,
      fullDates
    );

    const activeWeeklyHabits = habitInsights.filter((h) => h.weekly);
    const weeklyDoneSum = activeWeeklyHabits.reduce((s, h) => s + Math.min(h.weekly.doneCount, h.weekly.target), 0);
    const weeklyTargetSum = activeWeeklyHabits.reduce((s, h) => s + h.weekly.target, 0);
    const weeklyPlanScore = weeklyTargetSum > 0 ? Math.round((weeklyDoneSum / weeklyTargetSum) * 100) : null;

    const currentWeekDates = activeWeeklyHabits[0]?.weekly?.days.map((d) => d.date) || [];
    const prevWeekStart = currentWeekDates[0] ? addDays(currentWeekDates[0], -7) : addDays(todayIso, -13);
    const prevWeekDates = enumerateDates(prevWeekStart, addDays(prevWeekStart, 6));
    let prevWeeklyDoneSum = 0;
    let prevWeeklyLoggedAny = false;
    for (const habit of activeWeeklyHabits) {
      const valueByDate = entriesByFieldId.get(habit.fieldId) || new Map();
      const donePrev = prevWeekDates.filter((d) => {
        if (valueByDate.get(d) === true) {
          prevWeeklyLoggedAny = true;
          return true;
        }
        if (valueByDate.get(d) === false) prevWeeklyLoggedAny = true;
        return false;
      }).length;
      prevWeeklyDoneSum += Math.min(donePrev, habit.weekly.target);
    }
    const prevWeeklyPlanScore =
      weeklyTargetSum > 0 && prevWeeklyLoggedAny ? Math.round((prevWeeklyDoneSum / weeklyTargetSum) * 100) : null;
    const weeklyPlanDelta =
      weeklyPlanScore !== null && prevWeeklyPlanScore !== null ? weeklyPlanScore - prevWeeklyPlanScore : null;

    const pausedDaysCount = chartDates.filter((d) => PAUSED_STATUSES.has(statusByDate.get(d) || 'normal')).length;
    const loggedDaysCount = chartDates.filter((d) => statusByDate.has(d)).length;
    const prevPeriodLen = rangeDays === 'all' ? 0 : Number(rangeDays);
    const prevLoggedDaysCount =
      prevPeriodLen > 0
        ? enumerateDates(addDays(rangeStart, -prevPeriodLen), addDays(rangeStart, -1)).filter((d) => statusByDate.has(d)).length
        : null;
    const loggedDaysDelta = prevLoggedDaysCount !== null ? loggedDaysCount - prevLoggedDaysCount : null;

    return {
      planner,
      range: { days: rangeDays, from: rangeStart, to: todayIso },
      summary: {
        loggedDaysCount,
        loggedDaysDelta,
        pausedDaysCount,
        weeklyPlanScore,
        weeklyPlanDelta,
        weeklyDoneSum,
        weeklyTargetSum,
        bestActiveStreak: habitInsights.reduce((max, h) => Math.max(max, h.currentStreak), 0)
      },
      numericInsights,
      habitInsights,
      selectInsights,
      heatmap,
      correlations
    };
  }

  return { getInsights };
}
