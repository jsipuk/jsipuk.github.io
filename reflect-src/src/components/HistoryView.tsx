import { useEffect, useRef, useState } from 'react';
import type { Store } from '../lib/db';
import { WEEKDAY_SHORT, addMonths, firstOfMonth, formatLong, formatMonth, formatShort, isBackfilled, monthGrid, monthKey } from '../lib/dates';
import type { Reflection } from '../lib/reflection';
import { DAY_TYPES, labelOf } from '../lib/schema';
import { useConfirm } from './Confirm';
import { Icon } from './Icon';
import { Summary } from './Summary';

interface Props {
  store: Store;
  entries: Reflection[];
  today: string;
  onOpen: (date: string, edit: boolean) => void;
  onChanged: () => void;
  announce: (msg: string) => void;
}

export function HistoryView({ store, entries, today, onOpen, onChanged, announce }: Props) {
  const confirm = useConfirm();
  const [month, setMonth] = useState(firstOfMonth(today));
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const byDate = new Map(entries.map((e) => [e.reflectionDate, e] as const));
  const monthEntries = entries.filter((e) => monthKey(e.reflectionDate) === monthKey(month)).reverse();
  const sel = selected ? (byDate.get(selected) ?? null) : null;
  const atCurrentMonth = monthKey(month) >= monthKey(today);

  useEffect(() => {
    if (selected) detailRef.current?.focus();
  }, [selected]);

  const remove = async (date: string) => {
    const ok = await confirm({
      title: 'Delete this reflection?',
      body: `The reflection for ${formatLong(date)} will be removed from this device. This can’t be undone unless you have a backup.`,
      confirmLabel: 'Delete',
      danger: true,
    });
    if (!ok) return;
    try {
      await store.deleteReflection(date);
      announce('Reflection deleted.');
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete.');
    }
  };

  return (
    <section className="view">
      <h1 tabIndex={-1}>History</h1>
      <div className="month-nav">
        <button type="button" className="icon-btn" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month">
          <Icon name="chev-left" />
        </button>
        <h2 aria-live="polite">{formatMonth(month)}</h2>
        <button type="button" className="icon-btn" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month" disabled={atCurrentMonth}>
          <Icon name="chev-right" />
        </button>
      </div>
      <p className="muted small">
        {monthEntries.length} {monthEntries.length === 1 ? 'reflection' : 'reflections'} this month. Days without one are simply blank.
      </p>
      <table className="cal">
        <thead>
          <tr>
            {WEEKDAY_SHORT.map((d) => (
              <th key={d} scope="col">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthGrid(month).map((week, i) => (
            <tr key={i}>
              {week.map((d, j) => {
                if (!d) return <td key={j} />;
                const e = byDate.get(d);
                const future = d > today;
                return (
                  <td key={d}>
                    <button
                      type="button"
                      className={`cal-day${e ? ' has-entry' : ''}${d === today ? ' is-today' : ''}`}
                      aria-pressed={selected === d}
                      disabled={future}
                      aria-label={`${formatLong(d)}${e ? ', reflection saved' : ''}${d === today ? ', today' : ''}`}
                      onClick={() => setSelected(d)}
                    >
                      <span>{Number(d.slice(8))}</span>
                      {e && <span className="cal-mark" aria-hidden="true" />}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="legend small muted">
        <span className="cal-mark inline" aria-hidden="true" /> reflection saved · outlined day is today
      </p>

      {selected && (
        <div className="detail" ref={detailRef} tabIndex={-1} aria-label={`Details for ${formatLong(selected)}`}>
          <h2>{formatLong(selected)}</h2>
          {sel ? (
            <>
              <Summary entry={sel} />
              <div className="row-actions">
                <button type="button" className="btn btn-primary" onClick={() => onOpen(selected, true)}>
                  Edit
                </button>
                <button type="button" className="btn btn-danger-outline" onClick={() => void remove(selected)}>
                  Delete
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="muted">No reflection for this day.</p>
              <button type="button" className="btn btn-primary" onClick={() => onOpen(selected, true)}>
                Add a reflection for this day
              </button>
            </>
          )}
        </div>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {monthEntries.length > 0 && (
        <>
          <h2 className="section-title">This month</h2>
          <ul className="entry-list">
            {monthEntries.map((e) => (
              <li key={e.reflectionDate}>
                <button type="button" className="entry-row" onClick={() => setSelected(e.reflectionDate)}>
                  <span className="entry-date">{formatShort(e.reflectionDate)}</span>
                  <span className="entry-vals">
                    <span>E {e.energy ?? '–'}</span>
                    <span>F {e.focus ?? '–'}</span>
                    <span>A {e.achievement ?? '–'}</span>
                  </span>
                  <span className="entry-type">
                    {labelOf(DAY_TYPES, e.dayType) || 'Day type not set'}
                    {isBackfilled(e.reflectionDate, e.createdAt, e.timezone) ? ' · written later' : ''}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="small muted">E energy, F focus, A sense of achievement, each 1 to 5. A dash means not answered.</p>
        </>
      )}
    </section>
  );
}
