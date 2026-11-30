import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ConflictError, type Store } from '../lib/db';
import { addDays, formatInstant, formatLong, isFutureDate, isValidDate, isWeekend } from '../lib/dates';
import {
  answersEqual,
  buildReflection,
  emptyAnswers,
  hasMeaningfulAnswer,
  pickAnswers,
  type Answers,
  type Reflection,
} from '../lib/reflection';
import { DAY_TYPES, FOCUS_PERIODS, INTENDED_DELAY, MEETING_LOADS, NOTE_MAX, TEXT_SHORT_MAX } from '../lib/schema';
import type { Settings } from '../lib/settings';
import { isStandalone } from '../lib/sw-register';
import { useConfirm } from './Confirm';
import { ChoiceInput, RatingInput, SingleInput, TextInput } from './controls';
import { Summary } from './Summary';

export interface TodayTarget {
  date: string;
  edit: boolean;
  nonce: number;
}

interface Props {
  store: Store;
  settings: Settings;
  today: string;
  entries: Reflection[];
  target: TodayTarget | null;
  backupDue: boolean;
  onSaved: () => void;
  onDirty: (dirty: boolean) => void;
  onSettings: (patch: Partial<Settings>) => void;
  announce: (msg: string) => void;
  goToSettings: () => void;
}

type Mode = 'loading' | 'saved' | 'form';

function hasDetail(a: Answers): boolean {
  return (
    a.engagedTaskTypes !== null ||
    a.deferredTaskTypes !== null ||
    !!a.engagedText ||
    !!a.deferredText ||
    a.intendedDelay !== null ||
    a.initiationDifficulty !== null ||
    a.stoppingDifficulty !== null ||
    a.meetingLoad !== null ||
    a.bestFocusPeriod !== null ||
    !!a.note
  );
}

export function TodayView(p: Props) {
  const confirm = useConfirm();
  const [date, setDate] = useState(p.target?.date ?? p.today);
  const [mode, setMode] = useState<Mode>('loading');
  const [entry, setEntry] = useState<Reflection | null>(null);
  const [answers, setAnswers] = useState<Answers>(emptyAnswers);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [restored, setRestored] = useState<string | null>(null);
  const [draftState, setDraftState] = useState<'none' | 'kept' | 'error'>('none');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(p.settings.detailsOpen);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const latest = useRef({ answers, date, entry, mode, loadedFor });
  useLayoutEffect(() => {
    latest.current = { answers, date, entry, mode, loadedFor };
  });

  const baseline = entry ? pickAnswers(entry) : emptyAnswers();
  const dirty = mode === 'form' && !answersEqual(answers, baseline);
  const canSave = mode === 'form' && hasMeaningfulAnswer(answers) && !saving && (dirty || !entry);

  const { onDirty } = p;
  useEffect(() => onDirty(dirty), [dirty, onDirty]);

  // Open a date requested from History.
  const targetNonce = p.target?.nonce;
  useEffect(() => {
    if (p.target) setDate(p.target.date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetNonce]);

  // Follow the calendar to a new day if the person hasn't started anything.
  const prevToday = useRef(p.today);
  useEffect(() => {
    if (prevToday.current !== p.today) {
      if (latest.current.date === prevToday.current && !dirty) setDate(p.today);
      prevToday.current = p.today;
    }
  }, [p.today, dirty]);

  // Load the entry and any draft for the chosen date.
  const { store } = p;
  useEffect(() => {
    let cancelled = false;
    setMode('loading');
    setError(null);
    setRestored(null);
    (async () => {
      try {
        const [saved, draft] = await Promise.all([store.getReflection(date), store.getDraft(date)]);
        if (cancelled) return;
        setEntry(saved);
        if (draft) {
          setAnswers(draft.answers);
          setRestored(draft.draftUpdatedAt);
          setDraftState('kept');
          setMode('form');
          if (hasDetail(draft.answers)) setDetailsOpen(true);
        } else {
          setAnswers(saved ? pickAnswers(saved) : emptyAnswers());
          setDraftState('none');
          const wantEdit = p.target?.date === date && p.target.edit;
          setMode(saved && !wantEdit ? 'saved' : 'form');
        }
        setLoadedFor(date);
      } catch (e) {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : 'Could not read storage.');
        setAnswers(emptyAnswers());
        setEntry(null);
        setMode('form');
        setLoadedFor(date);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, store, targetNonce]);

  // Keep unsaved answers as a draft on this device.
  const writeDraft = useCallback(async () => {
    const { answers: a, date: d, entry: e, mode: m, loadedFor: lf } = latest.current;
    if (m !== 'form' || lf !== d) return;
    const base = e ? pickAnswers(e) : emptyAnswers();
    try {
      if (answersEqual(a, base)) {
        await store.deleteDraft(d);
        setDraftState('none');
      } else {
        await store.putDraft({ reflectionDate: d, answers: a, baseUpdatedAt: e?.updatedAt ?? null, draftUpdatedAt: new Date().toISOString() });
        setDraftState('kept');
      }
    } catch {
      setDraftState('error');
    }
  }, [store]);

  useEffect(() => {
    if (mode !== 'form' || loadedFor !== date) return;
    const t = setTimeout(writeDraft, 300);
    return () => clearTimeout(t);
  }, [answers, mode, loadedFor, date, writeDraft]);

  useEffect(() => {
    const flush = () => {
      if (document.visibilityState === 'hidden') void writeDraft();
    };
    document.addEventListener('visibilitychange', flush);
    window.addEventListener('pagehide', writeDraft);
    return () => {
      document.removeEventListener('visibilitychange', flush);
      window.removeEventListener('pagehide', writeDraft);
    };
  }, [writeDraft]);

  const set = <K extends keyof Answers>(k: K) => (v: Answers[K]) => setAnswers((prev) => ({ ...prev, [k]: v }));

  const changeDate = async (next: string) => {
    if (!isValidDate(next)) return;
    if (isFutureDate(next, p.settings.timezone)) {
      setError('That date is in the future. Choose today or an earlier day.');
      return;
    }
    await writeDraft();
    setDate(next);
  };

  const save = async () => {
    if (!canSave) return;
    setError(null);
    if (isFutureDate(date, p.settings.timezone)) {
      setError('That date is in the future. Choose today or an earlier day.');
      return;
    }
    setSaving(true);
    try {
      let saved: Reflection;
      try {
        saved = await store.saveReflection(buildReflection(answers, date, p.settings.timezone, entry), entry?.updatedAt ?? null);
      } catch (e) {
        if (!(e instanceof ConflictError)) throw e;
        const current = await store.getReflection(date);
        const ok = await confirm({
          title: 'Replace the saved reflection?',
          body: `There is already a saved reflection for ${formatLong(date)} that you haven’t seen here. Replace it with these answers?`,
          confirmLabel: 'Replace',
          cancelLabel: 'Keep the saved one',
        });
        if (!ok) {
          setSaving(false);
          return;
        }
        saved = await store.saveReflection(buildReflection(answers, date, p.settings.timezone, current), current?.updatedAt ?? null);
      }
      setEntry(saved);
      setAnswers(pickAnswers(saved));
      setRestored(null);
      setDraftState('none');
      setMode('saved');
      p.announce('Reflection saved on this device.');
      p.onSaved();
      requestAnimationFrame(() => headingRef.current?.focus());
    } catch (e) {
      setError(`Not saved. ${e instanceof Error ? e.message : ''} Your answers are still here; try again.`);
    } finally {
      setSaving(false);
    }
  };

  const discard = async () => {
    const ok = await confirm({
      title: entry ? 'Discard your changes?' : 'Discard this draft?',
      body: entry ? 'The saved reflection stays as it was.' : 'Your unsaved answers for this date will be cleared.',
      confirmLabel: 'Discard',
      danger: true,
    });
    if (!ok) return;
    try {
      await store.deleteDraft(date);
    } catch {
      /* the draft may linger; it will be offered again */
    }
    setAnswers(entry ? pickAnswers(entry) : emptyAnswers());
    setRestored(null);
    setDraftState('none');
    setMode(entry ? 'saved' : 'form');
  };

  const isToday = date === p.today;
  const yesterday = addDays(p.today, -1);
  const missedYesterday = isToday && mode === 'form' && !entry && !dirty && !isWeekend(yesterday) && !p.entries.some((e) => e.reflectionDate === yesterday);

  const dateControl = (label: string) => (
    <label className="date-pick">
      <span className="date-pick-label">{label}</span>
      <input type="date" value={date} max={p.today} onChange={(e) => void changeDate(e.target.value)} aria-label="Reflection date" />
    </label>
  );

  if (mode === 'loading') {
    return (
      <section className="view" aria-busy="true">
        <p className="muted">Opening…</p>
      </section>
    );
  }

  if (mode === 'saved' && entry) {
    return (
      <section className="view">
        <div className="saved-card">
          <h1 ref={headingRef} tabIndex={-1}>
            {isToday ? 'Today’s reflection saved' : 'Reflection saved'}
          </h1>
          <p className="date-long">{formatLong(date)}</p>
          <Summary entry={entry} />
          <div className="row-actions">
            <button type="button" className="btn btn-primary" onClick={() => setMode('form')}>
              Edit
            </button>
            {!isToday && (
              <button type="button" className="btn" onClick={() => void changeDate(p.today)}>
                Go to today
              </button>
            )}
          </div>
        </div>
        <div className="quiet-row">{dateControl('Add or view another day')}</div>
        {p.backupDue && (
          <p className="notice">
            You have a week or more of reflections since your last backup.{' '}
            <button type="button" className="link-btn" onClick={p.goToSettings}>
              Back up in Settings
            </button>
          </p>
        )}
      </section>
    );
  }

  return (
    <section className="view">
      <form
        className="checkin"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        noValidate
      >
        <header className="today-head">
          <div>
            <h1 ref={headingRef} tabIndex={-1}>
              {isToday ? 'Today' : entry ? 'Edit reflection' : 'Earlier day'}
            </h1>
            <p className="date-long">{formatLong(date)}</p>
          </div>
          {dateControl('Change date')}
        </header>

        {missedYesterday && (
          <p className="quiet">
            Missed yesterday?{' '}
            <button type="button" className="link-btn" onClick={() => void changeDate(yesterday)}>
              Fill in {formatLong(yesterday).replace(/ \d{4}$/, '')}
            </button>
          </p>
        )}
        {restored && (
          <p className="notice" role="status">
            Unsaved answers from {formatInstant(restored, p.settings.timezone)} restored. They are not saved yet.
          </p>
        )}
        {entry && !restored && <p className="notice">Editing the saved reflection for this date.</p>}

        <RatingInput field="energy" value={answers.energy} onChange={set('energy')} />
        <RatingInput field="focus" value={answers.focus} onChange={set('focus')} />
        <RatingInput field="achievement" value={answers.achievement} onChange={set('achievement')} />
        <ChoiceInput field="helpful" value={answers.helpful} onChange={set('helpful')} otherText={answers.helpfulOther} onOtherText={set('helpfulOther')} />
        <ChoiceInput field="barriers" value={answers.barriers} onChange={set('barriers')} otherText={answers.barriersOther} onOtherText={set('barriersOther')} />
        <SingleInput label="Day type" options={DAY_TYPES} value={answers.dayType} onChange={set('dayType')} hint="Optional" />

        <details
          className="more"
          open={detailsOpen}
          onToggle={(e) => {
            const open = e.currentTarget.open;
            if (open !== detailsOpen) {
              setDetailsOpen(open);
              p.onSettings({ detailsOpen: open });
            }
          }}
        >
          <summary>A little more detail</summary>
          <p className="helper">All optional. Never needed to save.</p>
          <ChoiceInput field="engagedTaskTypes" value={answers.engagedTaskTypes} onChange={set('engagedTaskTypes')} />
          <TextInput label="In a few words (optional)" value={answers.engagedText} onChange={set('engagedText')} max={TEXT_SHORT_MAX} />
          <ChoiceInput field="deferredTaskTypes" value={answers.deferredTaskTypes} onChange={set('deferredTaskTypes')} />
          <TextInput label="In a few words (optional)" value={answers.deferredText} onChange={set('deferredText')} max={TEXT_SHORT_MAX} />
          <SingleInput label="Did you put off something you intended to start?" options={INTENDED_DELAY} value={answers.intendedDelay} onChange={set('intendedDelay')} />
          {answers.intendedDelay === 'yes' && <ChoiceInput field="delayReasons" value={answers.delayReasons} onChange={set('delayReasons')} />}
          <RatingInput field="initiationDifficulty" value={answers.initiationDifficulty} onChange={set('initiationDifficulty')} />
          <RatingInput field="stoppingDifficulty" value={answers.stoppingDifficulty} onChange={set('stoppingDifficulty')} />
          <SingleInput label="Meeting load" options={MEETING_LOADS} value={answers.meetingLoad} onChange={set('meetingLoad')} />
          <SingleInput label="Best focus" options={FOCUS_PERIODS} value={answers.bestFocusPeriod} onChange={set('bestFocusPeriod')} />
          <TextInput
            label="Anything worth remembering?"
            helper="Keep it personal. Avoid names, customer details or confidential work information."
            value={answers.note}
            onChange={set('note')}
            max={NOTE_MAX}
            multiline
          />
        </details>

        <div className="savebar">
          <div className="savebar-status" aria-live="polite">
            {error ? (
              <span className="error" role="alert">
                {error}
              </span>
            ) : !hasMeaningfulAnswer(answers) ? (
              <span className="muted">Tap anything that applies, or skip today.</span>
            ) : draftState === 'error' ? (
              <span className="error">Couldn’t keep a draft. Save soon so nothing is lost.</span>
            ) : dirty ? (
              <span className="muted">Not saved yet · draft kept on this device</span>
            ) : (
              <span className="muted">No changes</span>
            )}
          </div>
          <div className="savebar-actions">
            {(dirty || restored) && (
              <button type="button" className="btn" onClick={() => void discard()}>
                {entry ? 'Cancel' : 'Discard'}
              </button>
            )}
            {entry && !dirty && !restored && (
              <button type="button" className="btn" onClick={() => setMode('saved')}>
                Done
              </button>
            )}
            <button type="submit" className="btn btn-primary btn-save" disabled={!canSave} aria-disabled={!canSave}>
              {saving ? 'Saving…' : 'Save'}
            </button>
          </div>
        </div>
      </form>

      {!p.settings.installTipDismissed && !isStandalone() && (
        <aside className="tip" aria-label="Tip">
          <p>
            <strong>Tip:</strong> add Reflect to your Home Screen and always open it from there. Answers stay on this device;
            Safari and the Home Screen app keep separate copies.
          </p>
          <div className="row-actions">
            <button type="button" className="btn" onClick={p.goToSettings}>
              How to install
            </button>
            <button type="button" className="btn" onClick={() => p.onSettings({ installTipDismissed: true })}>
              Dismiss
            </button>
          </div>
        </aside>
      )}
    </section>
  );
}
