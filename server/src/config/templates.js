export const DEFAULT_REASONS = [
  'Sick',
  'Rest day',
  'Traveling',
  'No water',
  'Busy day',
  'Ate out'
];

export const PLANNER_TEMPLATES = [
  {
    key: 'health-cut',
    name: 'Daily Health',
    slug: 'daily-health',
    description: 'Track weight, workouts, protein, diet habits, and notes with smart nudges and streaks.',
    icon: 'heart-pulse',
    accent_color: 'emerald',
    fields: [
      {
        field_key: 'weight',
        label: 'Weight (before workout)',
        field_type: 'number',
        unit: 'kg',
        use_profile_default: 'weight',
        use_last_value: 1,
        step_size: 0.05,
        quick_deltas: [-0.5, -0.2, -0.1, 0.1, 0.2, 0.5],
        target_direction: 'lower',
        chart_enabled: 1
      },
      {
        field_key: 'workout',
        label: 'Workout (Exercise / Cardio)',
        field_type: 'boolean',
        weekly_target_days: 6,
        chart_enabled: 1
      },
      {
        field_key: 'protein',
        label: 'Protein Shake / Target',
        field_type: 'boolean',
        weekly_target_days: 6,
        chart_enabled: 1
      },
      {
        field_key: 'morning_tonic',
        label: 'Morning Drink / Tonic',
        field_type: 'boolean',
        weekly_target_days: 7,
        chart_enabled: 1
      },
      {
        field_key: 'clean_diet',
        label: 'No Fried / No Sugar',
        field_type: 'boolean',
        weekly_target_days: 6,
        chart_enabled: 1
      },
      {
        field_key: 'water',
        label: 'Water Intake',
        field_type: 'number',
        unit: 'L',
        default_value: '2.5',
        use_last_value: 1,
        step_size: 0.25,
        quick_deltas: [-0.5, -0.25, 0.25, 0.5, 1],
        target_value: 3,
        target_direction: 'higher',
        chart_enabled: 1
      }
    ]
  },
  {
    key: 'daily-habits',
    name: 'Core Habits',
    slug: 'core-habits',
    description: 'Simple daily routine with sleep, movement, reading, mindfulness, and mood.',
    icon: 'check-circle',
    accent_color: 'teal',
    fields: [
      {
        field_key: 'exercise',
        label: 'Move 30 mins',
        field_type: 'boolean',
        weekly_target_days: 5,
        chart_enabled: 1
      },
      {
        field_key: 'read',
        label: 'Read',
        field_type: 'duration',
        unit: 'min',
        default_value: '20',
        use_last_value: 1,
        step_size: 5,
        quick_deltas: [-10, -5, 5, 15, 30],
        target_value: 20,
        target_direction: 'higher',
        chart_enabled: 1
      },
      {
        field_key: 'meditate',
        label: 'Meditate',
        field_type: 'boolean',
        weekly_target_days: 6,
        chart_enabled: 1
      },
      {
        field_key: 'sleep_hours',
        label: 'Sleep',
        field_type: 'number',
        unit: 'hrs',
        default_value: '7.5',
        use_last_value: 1,
        step_size: 0.25,
        quick_deltas: [-1, -0.5, -0.25, 0.25, 0.5, 1],
        target_value: 7.5,
        target_direction: 'higher',
        chart_enabled: 1
      },
      {
        field_key: 'mood',
        label: 'Mood',
        field_type: 'scale',
        options_json: { min: 1, max: 5, labels: ['Low', 'Meh', 'Okay', 'Good', 'Great'] },
        chart_enabled: 1
      },
      {
        field_key: 'no_late_screen',
        label: 'Screen-free before bed',
        field_type: 'boolean',
        weekly_target_days: 5,
        chart_enabled: 1
      }
    ]
  },
  {
    key: 'study-focus',
    name: 'Study & Focus',
    slug: 'study-focus',
    description: 'Deep work sessions, pages covered, practice reps, focus score, and topic notes.',
    icon: 'book-open',
    accent_color: 'indigo',
    fields: [
      {
        field_key: 'deep_work',
        label: 'Deep Work',
        field_type: 'duration',
        unit: 'min',
        default_value: '90',
        use_last_value: 1,
        step_size: 15,
        quick_deltas: [-30, -15, 15, 30, 60],
        target_value: 120,
        target_direction: 'higher',
        chart_enabled: 1
      },
      {
        field_key: 'pages_read',
        label: 'Pages Read',
        field_type: 'number',
        unit: 'pages',
        default_value: '15',
        use_last_value: 1,
        step_size: 1,
        quick_deltas: [-5, -1, 5, 10, 20],
        target_value: 20,
        target_direction: 'higher',
        chart_enabled: 1
      },
      {
        field_key: 'practice_done',
        label: 'Practice / Review Done',
        field_type: 'boolean',
        weekly_target_days: 6,
        chart_enabled: 1
      },
      {
        field_key: 'focus_rating',
        label: 'Focus Score',
        field_type: 'scale',
        options_json: { min: 1, max: 5, labels: ['Scattered', 'Low', 'Steady', 'Sharp', 'Flow'] },
        chart_enabled: 1
      },
      {
        field_key: 'topic',
        label: 'Main Topic',
        field_type: 'text',
        chart_enabled: 0
      }
    ]
  },
  {
    key: 'fitness-strength',
    name: 'Strength & Cardio',
    slug: 'strength-cardio',
    description: 'Log split type, session length, steps, energy level, and protein hit.',
    icon: 'dumbbell',
    accent_color: 'amber',
    fields: [
      {
        field_key: 'split',
        label: 'Session Type',
        field_type: 'select',
        options_json: ['Push', 'Pull', 'Legs', 'Cardio', 'Walk', 'Rest'],
        chart_enabled: 1
      },
      {
        field_key: 'duration',
        label: 'Workout Time',
        field_type: 'duration',
        unit: 'min',
        default_value: '45',
        use_last_value: 1,
        step_size: 5,
        quick_deltas: [-15, -5, 5, 15, 30],
        target_value: 45,
        target_direction: 'higher',
        chart_enabled: 1
      },
      {
        field_key: 'steps',
        label: 'Steps',
        field_type: 'number',
        unit: 'steps',
        default_value: '8000',
        use_last_value: 1,
        step_size: 500,
        quick_deltas: [-1000, -500, 500, 1000, 2000],
        target_value: 10000,
        target_direction: 'higher',
        chart_enabled: 1
      },
      {
        field_key: 'energy',
        label: 'Energy',
        field_type: 'scale',
        options_json: { min: 1, max: 5, labels: ['Drained', 'Tired', 'Normal', 'Good', 'Peak'] },
        chart_enabled: 1
      },
      {
        field_key: 'protein_hit',
        label: 'Hit Protein Goal',
        field_type: 'boolean',
        weekly_target_days: 6,
        chart_enabled: 1
      }
    ]
  },
  {
    key: 'blank',
    name: 'Blank Planner',
    slug: 'my-planner',
    description: 'Start with a clean slate and add only the habits and numbers you care about.',
    icon: 'sparkles',
    accent_color: 'slate',
    fields: []
  }
];

export function findTemplate(key) {
  return PLANNER_TEMPLATES.find((tpl) => tpl.key === key) || null;
}
