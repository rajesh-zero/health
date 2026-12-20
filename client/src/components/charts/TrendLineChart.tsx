import { useState } from 'react';
import { Target, TrendingDown, TrendingUp } from 'lucide-react';
import type { NumericInsight } from '../../types/healthy';
import { formatNumber, formatShortDate, formatSigned, statusLabel } from '../../utils/formatters';

export function TrendLineChart({ insight }: { insight: NumericInsight }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const logged = insight.series.filter((p) => p.value !== null);

  if (logged.length === 0) {
    return (
      <div className="surface-card p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
            {insight.label}
          </h3>
        </div>
        <p className="mt-6 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          Log a couple of entries to see your trend chart and 7-day rolling average.
        </p>
      </div>
    );
  }

  const width = 680;
  const height = 220;
  const pad = { top: 18, right: 16, bottom: 28, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const allVals = logged.map((p) => p.value as number);
  if (insight.targetValue !== null) allVals.push(insight.targetValue);
  if (insight.targetBandMin !== null && insight.targetBandMin !== undefined) allVals.push(insight.targetBandMin);
  if (insight.targetBandMax !== null && insight.targetBandMax !== undefined) allVals.push(insight.targetBandMax);
  let minVal = Math.min(...allVals);
  let maxVal = Math.max(...allVals);
  if (minVal === maxVal) {
    minVal -= 1;
    maxVal += 1;
  } else {
    const buffer = (maxVal - minVal) * 0.14;
    minVal -= buffer;
    maxVal += buffer;
  }

  const hasTargetBand =
    insight.targetBandMin !== null &&
    insight.targetBandMin !== undefined &&
    insight.targetBandMax !== null &&
    insight.targetBandMax !== undefined &&
    insight.targetBandMax > insight.targetBandMin;

  const xAt = (idx: number) =>
    insight.series.length <= 1 ? pad.left + plotW / 2 : pad.left + (idx / (insight.series.length - 1)) * plotW;
  const yAt = (val: number) => pad.top + plotH - ((val - minVal) / (maxVal - minVal)) * plotH;

  const lineCoords = insight.series
    .map((p, idx) => (p.value !== null ? { idx, x: xAt(idx), y: yAt(p.value), point: p } : null))
    .filter((c): c is NonNullable<typeof c> => c !== null);

  const pathD = lineCoords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
  const areaD =
    lineCoords.length > 1
      ? `${pathD} L ${lineCoords[lineCoords.length - 1].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${lineCoords[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`
      : '';

  const avgCoords = insight.series
    .map((p, idx) => (p.rollingAvg !== null ? { x: xAt(idx), y: yAt(p.rollingAvg) } : null))
    .filter((c): c is NonNullable<typeof c> => c !== null);
  const avgD = avgCoords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');

  const yTicks = [minVal, (minVal + maxVal) / 2, maxVal];
  const xTickIndices = [0, Math.floor((insight.series.length - 1) / 2), insight.series.length - 1].filter(
    (v, i, arr) => arr.indexOf(v) === i
  );

  const activePoint = hoverIdx !== null ? insight.series[hoverIdx] : null;
  const statusColor = (status: string) => {
    if (status === 'sick') return 'var(--amber)';
    if (status === 'rest') return 'var(--indigo)';
    if (status === 'travel') return 'var(--sky)';
    return 'var(--accent)';
  };

  return (
    <div className="surface-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
            {insight.label}
          </h3>
          <div className="tabular-nums mt-1 flex flex-wrap items-baseline gap-2.5">
            <span className="text-2xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
              {formatNumber(insight.latestValue, 2)}
              {insight.unit ? <span className="ml-1 text-sm font-semibold opacity-60">{insight.unit}</span> : null}
            </span>
            {insight.totalChange !== null && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold"
                style={{
                  backgroundColor:
                    insight.targetDirection === 'lower'
                      ? insight.totalChange <= 0
                        ? 'var(--accent-soft)'
                        : 'var(--amber-soft)'
                      : insight.targetDirection === 'higher'
                        ? insight.totalChange >= 0
                          ? 'var(--accent-soft)'
                          : 'var(--amber-soft)'
                        : 'var(--bg-subtle)',
                  color:
                    insight.targetDirection === 'lower'
                      ? insight.totalChange <= 0
                        ? 'var(--accent-ink)'
                        : 'var(--amber)'
                      : insight.targetDirection === 'higher'
                        ? insight.totalChange >= 0
                          ? 'var(--accent-ink)'
                          : 'var(--amber)'
                        : 'var(--text-secondary)'
                }}
              >
                {insight.totalChange < 0 ? <TrendingDown className="h-3 w-3" /> : <TrendingUp className="h-3 w-3" />}
                {formatSigned(insight.totalChange, 2)} {insight.unit}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          {insight.rollingAvg7d !== null && insight.rollingAvg7d !== undefined && (
            <div className="surface-subtle px-2.5 py-1.5">
              <span style={{ color: 'var(--text-muted)' }}>7d avg </span>
              <span className="tabular-nums font-bold" style={{ color: 'var(--text-primary)' }}>
                {formatNumber(insight.rollingAvg7d, 2)}
              </span>
              {insight.rollingDelta7d !== null && insight.rollingDelta7d !== undefined && insight.rollingDelta7d !== 0 && (
                <span
                  className="tabular-nums ml-1 font-bold"
                  style={{
                    color:
                      insight.targetDirection === 'lower'
                        ? insight.rollingDelta7d < 0
                          ? 'var(--accent-ink)'
                          : 'var(--amber)'
                        : insight.targetDirection === 'higher'
                          ? insight.rollingDelta7d > 0
                            ? 'var(--accent-ink)'
                            : 'var(--amber)'
                          : 'var(--text-secondary)'
                  }}
                >
                  ({formatSigned(insight.rollingDelta7d, 2)})
                </span>
              )}
            </div>
          )}
          {insight.average !== null && (
            <div className="surface-subtle px-2.5 py-1.5">
              <span style={{ color: 'var(--text-muted)' }}>Avg </span>
              <span className="tabular-nums font-bold" style={{ color: 'var(--text-primary)' }}>
                {formatNumber(insight.average, 2)}
              </span>
            </div>
          )}
          {insight.targetValue !== null && (
            <div className="surface-subtle inline-flex items-center gap-1 px-2.5 py-1.5">
              <Target className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              <span className="tabular-nums font-bold" style={{ color: 'var(--text-primary)' }}>
                {formatNumber(insight.targetValue, 2)} {insight.unit}
              </span>
            </div>
          )}
        </div>
      </div>

      {insight.goalProgressPct !== null &&
        insight.goalProgressPct !== undefined &&
        insight.startValue !== null &&
        insight.startValue !== undefined &&
        insight.targetValue !== null && (
          <div className="mt-3 rounded-xl px-3 py-2.5" style={{ backgroundColor: 'var(--bg-subtle)' }}>
            <div className="tabular-nums flex items-center justify-between text-[11px] font-bold">
              <span style={{ color: 'var(--text-secondary)' }}>
                Start {formatNumber(insight.startValue, 2)} → Now {formatNumber(insight.latestValue, 2)} → Goal{' '}
                {formatNumber(insight.targetValue, 2)} {insight.unit}
              </span>
              <span style={{ color: 'var(--accent-ink)' }}>{insight.goalProgressPct}%</span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full" style={{ backgroundColor: 'var(--bg-surface)' }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${insight.goalProgressPct}%`, backgroundColor: 'var(--accent)' }}
              />
            </div>
          </div>
        )}

      <div className="mt-3 h-7 text-xs">
        {activePoint ? (
          <div className="flex flex-wrap items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
            <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
              {formatShortDate(activePoint.date)}
            </span>
            <span className="tabular-nums font-semibold" style={{ color: 'var(--accent-ink)' }}>
              {activePoint.value !== null ? `${formatNumber(activePoint.value, 2)} ${insight.unit}` : 'No entry'}
            </span>
            {activePoint.rollingAvg !== null && (
              <span className="tabular-nums">· 7d avg {formatNumber(activePoint.rollingAvg, 2)}</span>
            )}
            {activePoint.status !== 'normal' && (
              <span
                className="rounded-full px-1.5 py-0.5 text-[10px] font-bold uppercase"
                style={{ backgroundColor: 'var(--amber-soft)', color: statusColor(activePoint.status) }}
              >
                {statusLabel(activePoint.status)}
              </span>
            )}
            {activePoint.reason && <span className="truncate italic">"{activePoint.reason}"</span>}
          </div>
        ) : (
          <div className="flex items-center gap-4 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--accent)' }} />
              Logged
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-3.5 border-t-2 border-dashed" style={{ borderColor: 'var(--indigo)' }} />
              7d avg
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--amber)' }} />
              Sick/paused
            </span>
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full overflow-hidden select-none"
        role="img"
        aria-label={`${insight.label} trend chart`}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={`grad-${insight.fieldId}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {yTicks.map((tick) => {
          const y = yAt(tick);
          return (
            <g key={tick}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="var(--border-hairline)" strokeWidth="1" />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--text-muted)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatNumber(tick, 1)}
              </text>
            </g>
          );
        })}

        {hasTargetBand && (
          <rect
            x={pad.left}
            y={yAt(insight.targetBandMax as number)}
            width={plotW}
            height={Math.max(2, yAt(insight.targetBandMin as number) - yAt(insight.targetBandMax as number))}
            fill="var(--accent)"
            opacity="0.10"
          />
        )}

        {insight.targetValue !== null && (
          <line
            x1={pad.left}
            x2={width - pad.right}
            y1={yAt(insight.targetValue)}
            y2={yAt(insight.targetValue)}
            stroke="var(--accent)"
            strokeOpacity="0.55"
            strokeDasharray="4 4"
            strokeWidth="1.5"
          />
        )}

        {areaD && <path d={areaD} fill={`url(#grad-${insight.fieldId})`} />}
        {pathD && <path d={pathD} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
        {avgD && (
          <path
            d={avgD}
            fill="none"
            stroke="var(--indigo)"
            strokeWidth="1.75"
            strokeDasharray="5 4"
            strokeLinecap="round"
            opacity="0.85"
          />
        )}

        {lineCoords.map(({ idx, x, y, point }) => {
          const paused = point.status !== 'normal';
          const isHovered = hoverIdx === idx;
          return (
            <circle
              key={point.date}
              cx={x}
              cy={y}
              r={isHovered ? 6 : paused ? 4.5 : lineCoords.length > 45 ? 2.4 : 3.4}
              fill={paused ? statusColor(point.status) : 'var(--accent)'}
              stroke="var(--bg-surface)"
              strokeWidth="1.5"
            />
          );
        })}

        {xTickIndices.map((idx) => (
          <text
            key={idx}
            x={xAt(idx)}
            y={height - 6}
            textAnchor={idx === 0 ? 'start' : idx === insight.series.length - 1 ? 'end' : 'middle'}
            fontSize="11"
            fill="var(--text-muted)"
          >
            {formatShortDate(insight.series[idx].date)}
          </text>
        ))}

        {insight.series.map((point, idx) => {
          const slotW = plotW / Math.max(1, insight.series.length - 1);
          const x = xAt(idx) - slotW / 2;
          return (
            <rect
              key={point.date}
              x={Math.max(pad.left, x)}
              y={pad.top}
              width={Math.max(8, slotW)}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(idx)}
              onClick={() => setHoverIdx(idx)}
            />
          );
        })}
      </svg>

      {insight.projection && (
        <div
          className="mt-3 rounded-xl px-3 py-2 text-xs font-medium"
          style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
        >
          {insight.projection.status === 'reached' && (
            <span style={{ color: 'var(--accent-ink)' }}>
              Goal reached! Keep maintaining your pace ({formatSigned(insight.projection.pacePerWeek, 2)} {insight.unit}/wk).
            </span>
          )}
          {insight.projection.status === 'on_track' && insight.projection.estimatedDate && (
            <span>
              Pace: <strong style={{ color: 'var(--text-primary)' }}>{formatSigned(insight.projection.pacePerWeek, 2)} {insight.unit}/wk</strong>
              {' · '}At this rate, you'll hit <strong style={{ color: 'var(--text-primary)' }}>{formatNumber(insight.targetValue, 2)} {insight.unit}</strong> around{' '}
              <strong style={{ color: 'var(--accent-ink)' }}>{formatShortDate(insight.projection.estimatedDate)}</strong> (~{insight.projection.estimatedDays} days).
            </span>
          )}
          {insight.projection.status === 'off_pace' && (
            <span>
              Recent pace: <strong style={{ color: 'var(--text-primary)' }}>{formatSigned(insight.projection.pacePerWeek, 2)} {insight.unit}/wk</strong>
              {' · '}{formatNumber(Math.abs(insight.projection.remaining), 2)} {insight.unit} remaining to goal.
            </span>
          )}
          {(insight.projection.status === 'slow_pace' || insight.projection.status === 'tracking') && (
            <span>
              {formatNumber(Math.abs(insight.projection.remaining), 2)} {insight.unit} away from target · Pace {formatSigned(insight.projection.pacePerWeek, 2)} {insight.unit}/wk.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
