export type ThemeMode = 'system' | 'light' | 'dark';
export type FieldType = 'boolean' | 'number' | 'select' | 'scale' | 'duration' | 'text';
export type DayStatus = 'normal' | 'sick' | 'rest' | 'travel';
export type TargetDirection = 'lower' | 'higher' | 'exact' | 'none';

export interface User {
  id: number;
  name: string;
  email: string;
  timezone: string;
  default_weight: number | null;
  target_weight: number | null;
  weight_unit: 'kg' | 'lb';
  height_cm: number | null;
  default_reasons: string[];
  created_at?: string;
}

export interface ApiKeyRecord {
  id: number;
  name: string;
  token_prefix: string;
  last_used_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export interface Planner {
  id: number;
  user_id?: number;
  name: string;
  slug: string;
  description: string | null;
  icon: string;
  accent_color: string;
  is_default: boolean;
  sort_order: number;
  archived_at: string | null;
  field_count?: number;
  last_log_date?: string | null;
  total_logs?: number;
}

export interface ScaleOptions {
  min: number;
  max: number;
  labels?: string[];
}

export interface PlannerField {
  id: number;
  planner_id: number;
  field_key: string;
  label: string;
  field_type: FieldType;
  unit: string | null;
  default_value: string | null;
  use_profile_default: string | null;
  use_last_value: boolean;
  step_size: number | null;
  quick_deltas: number[] | null;
  target_value: number | null;
  target_direction: TargetDirection;
  target_band_min?: number | null;
  target_band_max?: number | null;
  weekly_target_days: number | null;
  options_json: string[] | ScaleOptions | null;
  group_name?: string | null;
  show_on_today: boolean;
  chart_enabled: boolean;
  sort_order: number;
  archived_at: string | null;
}

export interface WeeklyDayCell {
  date: string;
  value: boolean | null;
  status: DayStatus;
  isFuture: boolean;
}

export interface WeeklyCompletion {
  weekStart: string;
  doneCount: number;
  target: number;
  days: WeeklyDayCell[];
}

export type EntryValue = boolean | number | string | null;

export interface TodayField extends PlannerField {
  currentValue: EntryValue;
  previousValue: EntryValue;
  previousDate: string | null;
  suggestedValue: EntryValue;
  suggestionSource: 'last' | 'profile' | 'default' | null;
  deltaFromPrevious: number | null;
  currentStreak: number | null;
  bestStreak: number | null;
  weekly: WeeklyCompletion | null;
}

export interface DayStripItem {
  date: string;
  dayStatus: DayStatus;
  habitsDone: number;
  habitsTotal: number;
  hasEntries: boolean;
}

export interface DayLog {
  id?: number;
  log_date: string;
  day_status: DayStatus;
  reason: string | null;
  source?: string;
}

export interface TodayPayload {
  today: string;
  date: string;
  weekStart: string;
  planner: Planner;
  dayLog: DayLog;
  fields: TodayField[];
  dayStrip: DayStripItem[];
  defaultReasons: string[];
  message?: string;
  warnings?: string[];
}

export interface HistoryRow {
  id: number;
  log_date: string;
  day_status: DayStatus;
  reason: string | null;
  source: string;
  values: Record<string, EntryValue>;
}

export interface HistoryPayload {
  fields: PlannerField[];
  rows: HistoryRow[];
  total: number;
}

export interface NumericSeriesPoint {
  date: string;
  value: number | null;
  rollingAvg: number | null;
  status: DayStatus;
  reason: string | null;
}

export interface GoalProjection {
  status: 'reached' | 'on_track' | 'off_pace' | 'slow_pace' | 'tracking';
  pacePerWeek: number;
  remaining: number;
  estimatedDays: number | null;
  estimatedDate: string | null;
}

export interface NumericInsight {
  fieldId: number;
  fieldKey: string;
  label: string;
  fieldType: FieldType;
  unit: string;
  targetValue: number | null;
  targetDirection: TargetDirection;
  targetBandMin?: number | null;
  targetBandMax?: number | null;
  startValue?: number | null;
  goalProgressPct?: number | null;
  rollingAvg7d?: number | null;
  prevRollingAvg7d?: number | null;
  rollingDelta7d?: number | null;
  latestValue: number | null;
  latestDate: string | null;
  average: number | null;
  min: number | null;
  max: number | null;
  totalChange: number | null;
  loggedCount: number;
  projection: GoalProjection | null;
  series: NumericSeriesPoint[];
}

export interface HabitInsight {
  fieldId: number;
  fieldKey: string;
  label: string;
  weeklyTargetDays: number | null;
  doneCount: number;
  missedCount: number;
  pausedCount: number;
  completionRate: number | null;
  currentStreak: number;
  bestStreak: number;
  weekly: WeeklyCompletion;
}

export interface SelectInsight {
  fieldId: number;
  fieldKey: string;
  label: string;
  total: number;
  breakdown: { option: string; count: number }[];
}

export interface HeatmapCell {
  date: string;
  dayStatus: DayStatus;
  reason: string | null;
  done: number;
  total: number;
  loggedAny: boolean;
  ratio: number;
}

export interface CorrelationHint {
  habitFieldId: number;
  habitLabel: string;
  metricFieldId: number;
  metricLabel: string;
  unit: string;
  doneAvgDelta: number;
  missedAvgDelta: number;
  doneSamples: number;
  missedSamples: number;
  difference: number;
  aligned: boolean;
}

export interface InsightsPayload {
  planner: Planner;
  range: { days: number | 'all'; from: string; to: string };
  summary: {
    loggedDaysCount: number;
    loggedDaysDelta?: number | null;
    pausedDaysCount: number;
    weeklyPlanScore: number | null;
    weeklyPlanDelta?: number | null;
    weeklyDoneSum: number;
    weeklyTargetSum: number;
    bestActiveStreak: number;
  };
  numericInsights: NumericInsight[];
  habitInsights: HabitInsight[];
  selectInsights: SelectInsight[];
  heatmap: HeatmapCell[];
  correlations: CorrelationHint[];
}

export interface PlannerTemplate {
  key: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  accent_color: string;
  fields: {
    field_key: string;
    label: string;
    field_type: FieldType;
    unit?: string;
    weekly_target_days?: number;
  }[];
}

export interface CsvPreviewColumn {
  header: string;
  detectedType: 'date' | 'status' | 'reason' | 'boolean' | 'number' | 'text';
  matchedFieldId: number | null;
  matchedFieldLabel: string | null;
  suggestedKey: string;
  action: 'date' | 'status' | 'reason' | 'map' | 'create' | 'skip';
}

export interface CsvPreviewPayload {
  totalRows: number;
  validDateRows: number;
  columns: CsvPreviewColumn[];
  sampleRows: Record<string, string>[];
}
