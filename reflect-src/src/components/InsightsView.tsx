import { useId, useState } from 'react';
import { addDays, firstOfMonth, formatLong, formatShort, isValidDate } from '../lib/dates';
import {
  MIN_GROUP,
  applyFilter,
  baseline,
  BASELINE_WORKDAYS,
  comparableFactors,
  compareFactor,
  coverage,
  factorStats,
  fmt1,
  fmtDiff,
  ratingStats,
  trend,
  type Filter,
} from '../lib/insights';
import type { Reflection } from '../lib/reflection';
import { CHOICES, CORE_RATINGS, DAY_TYPES, RATINGS, labelOf, type CoreRating } from '../lib/schema';
import type { Settings } from '../lib/settings';

const MIN_SUMMARY = 3;
type Preset = '7' | '28' | 'month' | 'custom';

interface Props {
  entries: Reflection[];
  today: string;
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
}

export function InsightsView({ entries, today, settings, onSettings }: Props) {
  const [preset, setPreset] = useState<Preset>('28');
  const [customFrom, setCustomFrom] = useState(addDays(today, -27));
  const [customTo, setCustomTo] = useState(today);
  const [workdayOnly, setWorkdayOnly] = useState(false);

  let from = addDays(today, -27);
  let to = today;
  if (preset === '7') from = addDays(today, -6);
  if (preset === 'month') from = firstOfMonth(today);
  if (preset === 'custom') {
    from = isValidDate(customFrom) ? customFrom : from;
    to = isValidDate(customTo) && customTo <= today ? customTo : today;
    if (from > to) from = to;
  }
  const filter: Filter = { from, to, workdayOnly };
  const rows = applyFilter(entries, filter);
  const cov = coverage(entries, filter);

  return (
    <section className="view">
      <h1 tabIndex={-1}>Insights</h1>
      <p className="muted small">Descriptive only: counts and averages of what you recorded. No scores, advice or diagnosis.</p>

      <div className="filters" role="group" aria-label="Date range">
        <div className="chips">
          {(
            [
              ['7', 'Last 7 days'],
              ['28', 'Last 28 days'],
              ['month', 'This month'],
              ['custom', 'Custom'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" className="chip" aria-pressed={preset === id} onClick={() => setPreset(id)}>
              {label}
            </button>
          ))}
        </div>
        {preset === 'custom' && (
          <div className="range-inputs">
            <label className="field">
              <span className="field-label">From</span>
              <input type="date" value={customFrom} max={today} onChange={(e) => setCustomFrom(e.target.value)} />
            </label>
            <label className="field">
              <span className="field-label">To</span>
              <input type="date" value={customTo} max={today} onChange={(e) => setCustomTo(e.target.value)} />
            </label>
          </div>
        )}
        <label className="check">
          <input type="checkbox" checked={workdayOnly} onChange={(e) => setWorkdayOnly(e.target.checked)} />
          <span>Only days you marked “Workday”</span>
        </label>
      </div>

      <div className="card">
        <h2>Coverage</h2>
        <p className="big">
          {cov.entries} {cov.entries === 1 ? 'reflection' : 'reflections'}
          <span className="muted"> · {formatShort(from)} to {formatShort(to)} ({cov.daysInRange} days)</span>
        </p>
        <p className="small">
          Day type: workday {cov.dayTypes.workday}, day off {cov.dayTypes.day_off}, leave {cov.dayTypes.leave}, mixed {cov.dayTypes.mixed}, not set{' '}
          {cov.dayTypes.unspecified}.
        </p>
        <p className="small muted">{cov.daysWithoutEntry} days have no reflection. They aren’t counted as anything.</p>
      </div>

      {rows.length === 0 ? (
        <div className="card">
          <p>Not enough reflections yet for this range.</p>
        </div>
      ) : (
        <>
          {CORE_RATINGS.map((k) => (
            <RatingCard key={k} field={k} rows={rows} from={from} to={to} />
          ))}
          <FactorCard field="helpful" rows={rows} />
          <FactorCard field="barriers" rows={rows} />
          <CompareCard rows={rows} />
        </>
      )}

      <BaselineCard entries={entries} today={today} settings={settings} onSettings={onSettings} />
    </section>
  );
}

function RatingCard({ field, rows, from, to }: { field: CoreRating; rows: Reflection[]; from: string; to: string }) {
  const s = ratingStats(rows, field);
  const def = RATINGS[field];
  const max = Math.max(1, ...s.counts);
  const points = trend(rows, field, from, to);
  return (
    <div className="card">
      <h2>{def.prompt}</h2>
      {s.answered < MIN_SUMMARY ? (
        <p className="muted">
          Not enough reflections yet: {s.answered} answered. An average appears after {MIN_SUMMARY}.
        </p>
      ) : (
        <>
          <p>
            <span className="big">{fmt1(s.mean)}</span> <span className="muted">average from {s.answered} answers</span>
            {s.unanswered > 0 && <span className="muted"> ({s.unanswered} left blank, not counted)</span>}
          </p>
          <ul className="bars" aria-label={`${def.prompt}: how often each rating was chosen`}>
            {s.counts.map((c, i) => (
              <li key={i}>
                <span className="bar-label">
                  {i + 1}
                  {i === 0 ? ` ${def.anchors[0]}` : i === 2 ? ` ${def.anchors[1]}` : i === 4 ? ` ${def.anchors[2]}` : ''}
                </span>
                <span className="bar-track" aria-hidden="true">
                  <span className="bar-fill" style={{ width: `${(c / max) * 100}%` }} />
                </span>
                <span className="bar-count">
                  {c}
                  <span className="sr-only"> of {s.answered}</span>
                </span>
              </li>
            ))}
          </ul>
          <Trend points={points} label={def.prompt} />
        </>
      )}
    </div>
  );
}

function Trend({ points, label }: { points: { date: string; value: number | null }[]; label: string }) {
  const id = useId();
  const W = 320;
  const H = 120;
  const padL = 18;
  const padR = 8;
  const padT = 8;
  const padB = 20;
  const n = points.length;
  const x = (i: number) => padL + (n <= 1 ? (W - padL - padR) / 2 : (i * (W - padL - padR)) / (n - 1));
  const y = (v: number) => padT + ((5 - v) * (H - padT - padB)) / 4;
  const segments: string[] = [];
  let cur = '';
  points.forEach((p, i) => {
    if (p.value === null) {
      if (cur) segments.push(cur);
      cur = '';
    } else cur += `${cur ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`;
  });
  if (cur) segments.push(cur);
  const answered = points.filter((p) => p.value !== null);
  return (
    <figure className="trend">
      <figcaption className="small muted">Day by day. Gaps are days with no answer.</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`${id}-t`}>
        <title id={`${id}-t`}>{`${label} by day, ${answered.length} answered days. Full values in the table below.`}</title>
        {[1, 3, 5].map((v) => (
          <g key={v}>
            <line x1={padL} x2={W - padR} y1={y(v)} y2={y(v)} className="grid" />
            <text x={2} y={y(v) + 4} className="axis">
              {v}
            </text>
          </g>
        ))}
        {segments.map((d, i) => (
          <path key={i} d={d} className="line" />
        ))}
        {points.map((p, i) =>
          p.value === null ? null : (
            <circle key={p.date} cx={x(i)} cy={y(p.value)} r={4} className="dot">
              <title>{`${formatShort(p.date)}: ${p.value}`}</title>
            </circle>
          ),
        )}
        <text x={padL} y={H - 4} className="axis">
          {formatShort(points[0]!.date)}
        </text>
        <text x={W - padR} y={H - 4} className="axis" textAnchor="end">
          {formatShort(points.at(-1)!.date)}
        </text>
      </svg>
      <details className="table-toggle">
        <summary>Show as a table</summary>
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">{label}</th>
            </tr>
          </thead>
          <tbody>
            {answered.map((p) => (
              <tr key={p.date}>
                <td>{formatShort(p.date)}</td>
                <td>{p.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function FactorCard({ field, rows }: { field: 'helpful' | 'barriers'; rows: Reflection[] }) {
  const s = factorStats(rows, field);
  const top = s.items.slice(0, 8);
  const max = Math.max(1, ...top.map((t) => t.count));
  return (
    <div className="card">
      <h2>{field === 'helpful' ? 'What helped' : 'What got in the way'}</h2>
      <p className="small muted">
        Answered on {s.answered} of {rows.length} reflections{s.unsure ? `; “Not sure” ${s.unsure}` : ''}
        {s.unanswered ? `; left blank ${s.unanswered}` : ''}
        {s.none ? `; “${CHOICES[field].noneLabel}” ${s.none}` : ''}.
      </p>
      {s.answered < MIN_SUMMARY ? (
        <p className="muted">Not enough reflections yet.</p>
      ) : top.length === 0 ? (
        <p className="muted">No specific factors chosen in this range.</p>
      ) : (
        <ul className="bars" aria-label={field === 'helpful' ? 'What helped, by count' : 'What got in the way, by count'}>
          {top.map((t) => (
            <li key={t.id}>
              <span className="bar-label">{t.label}</span>
              <span className="bar-track" aria-hidden="true">
                <span className="bar-fill" style={{ width: `${(t.count / max) * 100}%` }} />
              </span>
              <span className="bar-count">
                {t.count} of {s.answered}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CompareCard({ rows }: { rows: Reflection[] }) {
  const [choice, setChoice] = useState('helpful:quiet_time');
  const [field, factorId] = choice.split(':') as ['helpful' | 'barriers', string];
  const comparisons = compareFactor(rows, field, factorId);
  const label = labelOf([...CHOICES[field].core, ...CHOICES[field].extra], factorId);
  return (
    <div className="card">
      <h2>Compare days</h2>
      <p className="small muted">
        Days when you chose a factor vs days you answered that question without it. “Not sure” and blank days are left out. Each group needs at least{' '}
        {MIN_GROUP} days.
      </p>
      <label className="field">
        <span className="field-label">Factor</span>
        <select value={choice} onChange={(e) => setChoice(e.target.value)}>
          <optgroup label="Helped">
            {comparableFactors('helpful').map((o) => (
              <option key={o.id} value={`helpful:${o.id}`}>
                {o.label}
              </option>
            ))}
          </optgroup>
          <optgroup label="Got in the way">
            {comparableFactors('barriers').map((o) => (
              <option key={o.id} value={`barriers:${o.id}`}>
                {o.label}
              </option>
            ))}
          </optgroup>
        </select>
      </label>
      <div className="table-wrap">
        <table className="data">
          <caption className="sr-only">Average ratings on days with and without {label}</caption>
          <thead>
            <tr>
              <th scope="col">Rating</th>
              <th scope="col">With {label}</th>
              <th scope="col">Without</th>
              <th scope="col">Difference</th>
            </tr>
          </thead>
          <tbody>
            {comparisons.map((c) => (
              <tr key={c.outcome}>
                <th scope="row">{RATINGS[c.outcome].prompt}</th>
                <td>
                  {c.enough ? fmt1(c.withFactor.mean) : '–'} <span className="muted">n={c.withFactor.n}</span>
                </td>
                <td>
                  {c.enough ? fmt1(c.withoutFactor.mean) : '–'} <span className="muted">n={c.withoutFactor.n}</span>
                </td>
                <td>{c.enough ? fmtDiff(c.difference) : <span className="muted">Not enough yet</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted">
        {comparisons.some((c) => c.enough)
          ? 'Exploratory. Several factors often occur on the same day, and mixed days blur things, so a difference here is a possible association, not a cause.'
          : `Not enough reflections yet. Averages appear once both groups have ${MIN_GROUP} or more days.`}
      </p>
    </div>
  );
}

function BaselineCard({ entries, today, settings, onSettings }: { entries: Reflection[]; today: string; settings: Settings; onSettings: (p: Partial<Settings>) => void }) {
  const start = settings.baselineStartDate;
  if (!start) {
    return (
      <div className="card">
        <h2>10-workday baseline (optional)</h2>
        <p className="small">
          A plain view of which days you recorded during your first {BASELINE_WORKDAYS} workdays. No streaks, no advice. Questions stay the same throughout.
        </p>
        <button type="button" className="btn" onClick={() => onSettings({ baselineStartDate: today })}>
          Start baseline from today
        </button>
      </div>
    );
  }
  const b = baseline(entries, start, today);
  return (
    <div className="card">
      <h2>10-workday baseline</h2>
      <p>
        {b.workdayEntries} of {BASELINE_WORKDAYS} workday reflections recorded since {formatLong(start)}
        {b.complete ? ' (complete)' : ''}.
      </p>
      {b.unspecifiedEntries > 0 && <p className="small muted">{b.unspecifiedEntries} reflections have no day type, so they aren’t counted as workdays.</p>}
      <ul className="baseline">
        {b.days.map((d) => (
          <li key={d.date}>
            <span>{formatShort(d.date)}</span>
            <span className={d.entry ? '' : 'muted'}>{d.entry ? `Recorded · ${labelOf(DAY_TYPES, d.entry.dayType) || 'day type not set'}` : 'No reflection'}</span>
          </li>
        ))}
      </ul>
      <button type="button" className="link-btn small" onClick={() => onSettings({ baselineStartDate: null })}>
        Clear baseline start date
      </button>
    </div>
  );
}
