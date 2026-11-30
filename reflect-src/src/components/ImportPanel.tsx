import { useState } from 'react';
import type { Store } from '../lib/db';
import { formatShort } from '../lib/dates';
import { MAX_IMPORT_BYTES, parseBackup, planImport, resolveMerge, type ConflictChoice, type ImportPlan, type ParsedBackup } from '../lib/exports';
import { readFileText } from '../lib/files';
import type { Reflection } from '../lib/reflection';
import { useConfirm } from './Confirm';

interface Props {
  store: Store;
  entries: Reflection[];
  onImported: () => void;
  announce: (m: string) => void;
}

export function ImportPanel({ store, entries, onImported, announce }: Props) {
  const confirm = useConfirm();
  const [parsed, setParsed] = useState<ParsedBackup | null>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [conflict, setConflict] = useState<ConflictChoice>('keep-existing');
  const [withSettings, setWithSettings] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [inputKey, setInputKey] = useState(0);

  const reset = () => {
    setParsed(null);
    setPlan(null);
    setInputKey((k) => k + 1);
  };

  const onFile = async (file: File | undefined) => {
    setError(null);
    setDone(null);
    setParsed(null);
    setPlan(null);
    if (!file) return;
    try {
      const text = await readFileText(file, MAX_IMPORT_BYTES);
      const p = parseBackup(text);
      setParsed(p);
      setPlan(planImport(entries, p.reflections));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read that file.');
      setInputKey((k) => k + 1);
    }
  };

  const apply = async () => {
    if (!parsed || !plan) return;
    if (mode === 'replace') {
      const ok = await confirm({
        title: 'Replace everything on this device?',
        body: `All ${entries.length} reflections currently on this device will be removed and replaced with the ${plan.total} in the backup.`,
        confirmLabel: 'Replace',
        danger: true,
        typeToConfirm: 'replace',
      });
      if (!ok) return;
    }
    setBusy(true);
    setError(null);
    try {
      const toWrite = mode === 'replace' ? parsed.reflections : resolveMerge(entries, parsed.reflections, conflict);
      await store.applyImport(toWrite, mode === 'replace', withSettings ? parsed.settings : null);
      const msg = mode === 'replace' ? `Replaced with ${toWrite.length} reflections from the backup.` : `Imported ${toWrite.length} reflections. Nothing else was changed.`;
      setDone(msg);
      announce(msg);
      reset();
      onImported();
    } catch (e) {
      setError(`Import failed and nothing was changed. ${e instanceof Error ? e.message : ''}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="import-panel">
      <label className="field">
        <span className="field-label">Restore from a Reflect backup (.json, up to 5 MB)</span>
        <input key={inputKey} type="file" accept="application/json,.json" onChange={(e) => void onFile(e.target.files?.[0])} />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {done && (
        <p className="notice" role="status">
          {done}
        </p>
      )}
      {parsed && plan && (
        <div className="card inset">
          <h3>Backup contents</h3>
          <p>
            {plan.total} reflections{plan.from && plan.to ? `, ${formatShort(plan.from)} ${plan.from.slice(0, 4)} to ${formatShort(plan.to)} ${plan.to.slice(0, 4)}` : ''}.
          </p>
          <ul className="small">
            <li>New to this device: {plan.newCount}</li>
            <li>Already here and identical: {plan.identicalCount}</li>
            <li>Different from what’s here: {plan.conflictDates.length}</li>
            {parsed.draftsIgnored > 0 && <li>Drafts in the file ({parsed.draftsIgnored}) are not imported.</li>}
          </ul>
          <fieldset className="radio-group">
            <legend>How to import</legend>
            <label className="check">
              <input type="radio" name="imp-mode" checked={mode === 'merge'} onChange={() => setMode('merge')} />
              <span>Merge: add to what’s here</span>
            </label>
            <label className="check">
              <input type="radio" name="imp-mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
              <span>Replace everything on this device</span>
            </label>
          </fieldset>
          {mode === 'merge' && plan.conflictDates.length > 0 && (
            <fieldset className="radio-group">
              <legend>When a date differs</legend>
              <label className="check">
                <input type="radio" name="imp-conf" checked={conflict === 'keep-existing'} onChange={() => setConflict('keep-existing')} />
                <span>Keep the version on this device</span>
              </label>
              <label className="check">
                <input type="radio" name="imp-conf" checked={conflict === 'use-imported'} onChange={() => setConflict('use-imported')} />
                <span>Use the backup’s version</span>
              </label>
              <label className="check">
                <input type="radio" name="imp-conf" checked={conflict === 'newest'} onChange={() => setConflict('newest')} />
                <span>Keep whichever was changed most recently</span>
              </label>
            </fieldset>
          )}
          {parsed.settings && (
            <label className="check">
              <input type="checkbox" checked={withSettings} onChange={(e) => setWithSettings(e.target.checked)} />
              <span>Also restore settings from the backup</span>
            </label>
          )}
          <div className="row-actions">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void apply()}>
              {busy ? 'Importing…' : 'Import'}
            </button>
            <button type="button" className="btn" onClick={reset}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
