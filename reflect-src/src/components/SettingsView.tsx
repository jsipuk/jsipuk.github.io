import { useEffect, useState } from 'react';
import { requestPersistence, type Store } from '../lib/db';
import { WEEKDAY_LONG, WEEKDAY_SHORT, formatInstant } from '../lib/dates';
import { buildBackup, buildCsv, fileStamp } from '../lib/exports';
import { copyText, outcomeMessage, saveFile } from '../lib/files';
import { buildIcs } from '../lib/ics';
import { newId, type Reflection } from '../lib/reflection';
import { isValidTime, type Settings, type Theme } from '../lib/settings';
import { appUrl, isStandalone } from '../lib/sw-register';
import { useConfirm } from './Confirm';
import { ExportPanel } from './ExportPanel';
import { ImportPanel } from './ImportPanel';

export const REMINDER_TITLE = 'Reflect – 30-second check-in';

interface Props {
  store: Store;
  settings: Settings;
  entries: Reflection[];
  today: string;
  backupDue: boolean;
  onSettings: (patch: Partial<Settings>) => void;
  onDataChanged: () => void;
  onAllDeleted: () => void;
  announce: (m: string) => void;
}

function daysText(days: number[]): string {
  const s = [...days].sort().join(',');
  if (s === '0,1,2,3,4') return 'Monday to Friday';
  if (s === '0,1,2,3,4,5,6') return 'every day';
  return days.map((d) => WEEKDAY_LONG[d]).join(', ');
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle');
  return (
    <button
      type="button"
      className="btn btn-small"
      onClick={async () => {
        setState((await copyText(text)) ? 'ok' : 'fail');
        setTimeout(() => setState('idle'), 2500);
      }}
    >
      {state === 'ok' ? 'Copied' : state === 'fail' ? 'Copy unavailable' : label}
    </button>
  );
}

export function SettingsView(p: Props) {
  const confirm = useConfirm();
  const url = appUrl();
  const [includeDrafts, setIncludeDrafts] = useState(false);
  const [fileMsg, setFileMsg] = useState<string | null>(null);
  const [persisted, setPersisted] = useState<boolean | null | 'unknown'>('unknown');
  const [usage, setUsage] = useState<string | null>(null);
  const [showExport, setShowExport] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const standalone = isStandalone();

  useEffect(() => {
    let off = false;
    (async () => {
      try {
        const ok = navigator.storage?.persisted ? await navigator.storage.persisted() : null;
        if (!off) setPersisted(ok);
        const est = navigator.storage?.estimate ? await navigator.storage.estimate() : null;
        if (!off && est?.usage !== undefined) setUsage(`${Math.max(1, Math.round(est.usage / 1024))} KB used by this site on this device`);
      } catch {
        if (!off) setPersisted(null);
      }
    })();
    return () => {
      off = true;
    };
  }, []);

  const markExported = () => p.onSettings({ lastExportAt: new Date().toISOString() });

  const backup = async () => {
    setError(null);
    try {
      const drafts = includeDrafts ? await p.store.getAllDrafts() : null;
      const json = JSON.stringify(buildBackup(p.entries, p.settings, drafts), null, 2) + '\n';
      const outcome = await saveFile(`reflect-backup-${fileStamp(p.today)}.json`, 'application/json', json);
      if (outcome === 'shared' || outcome === 'download-started') markExported();
      setFileMsg(outcomeMessage(outcome));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the backup.');
    }
  };

  const csv = async () => {
    const outcome = await saveFile(`reflect-${fileStamp(p.today)}.csv`, 'text/csv', buildCsv(p.entries));
    if (outcome === 'shared' || outcome === 'download-started') markExported();
    setFileMsg(outcomeMessage(outcome));
  };

  const ics = async () => {
    try {
      const text = buildIcs({
        title: REMINDER_TITLE,
        time: p.settings.reminderTime,
        days: p.settings.reminderDays,
        timezone: p.settings.timezone,
        url,
        today: p.today,
        uid: `${newId()}@reflect`,
      });
      setFileMsg(outcomeMessage(await saveFile('reflect-reminder.ics', 'text/calendar', text)));
    } catch (e) {
      setFileMsg(e instanceof Error ? e.message : 'Could not create the calendar file.');
    }
  };

  const deleteAll = async () => {
    const ok = await confirm({
      title: 'Delete all data?',
      body: 'This removes every reflection, draft and setting from Reflect on this device. Files you exported are not affected. It can’t be undone.',
      confirmLabel: 'Delete everything',
      danger: true,
      typeToConfirm: 'delete',
    });
    if (!ok) return;
    try {
      await p.store.deleteAll();
      p.announce('All Reflect data deleted from this device.');
      p.onAllDeleted();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not delete.');
    }
  };

  const tzList: string[] = (() => {
    try {
      const list = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];
      return list.includes(p.settings.timezone) ? list : [p.settings.timezone, ...list];
    } catch {
      return [p.settings.timezone];
    }
  })();

  return (
    <section className="view settings">
      <h1 tabIndex={-1}>Settings</h1>

      <div className="card">
        <h2>Daily reminder</h2>
        <p>Reflect doesn’t send notifications. Use the Reminders app on your iPhone: it’s reliable, and you stay in control of it.</p>
        <div className="copy-row">
          <code className="url">{url}</code>
          <CopyButton text={url} label="Copy address" />
        </div>
        <div className="reminder-prefs">
          <label className="field">
            <span className="field-label">Preferred time</span>
            <input
              type="time"
              value={p.settings.reminderTime}
              onChange={(e) => isValidTime(e.target.value) && p.onSettings({ reminderTime: e.target.value })}
            />
          </label>
          <div className="q" role="group" aria-label="Preferred days">
            <span className="field-label">Days</span>
            <div className="chips">
              {WEEKDAY_SHORT.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  className="chip chip-day"
                  aria-pressed={p.settings.reminderDays.includes(i)}
                  aria-label={WEEKDAY_LONG[i]}
                  onClick={() => {
                    const has = p.settings.reminderDays.includes(i);
                    const next = has ? p.settings.reminderDays.filter((x) => x !== i) : [...p.settings.reminderDays, i];
                    p.onSettings({ reminderDays: next.sort() });
                  }}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className="notice">Saved here only to fill in the steps below. Changing it does not change any reminder on your phone.</p>
        <ol className="steps">
          <li>
            Open <strong>Reminders</strong> and add a new reminder titled “{REMINDER_TITLE}”. <CopyButton text={REMINDER_TITLE} label="Copy title" />
          </li>
          <li>Tap the ⓘ details button. Turn on Date and Time and set it to {p.settings.reminderTime}.</li>
          <li>
            Tap <strong>Repeat</strong>, then Custom, Weekly, and pick {daysText(p.settings.reminderDays)}. (Some versions offer “Weekdays” directly.)
          </li>
          <li>
            Paste the address above into the <strong>URL</strong> field, then tap Done.
          </li>
          <li>When it goes off, open Reflect from your Home Screen icon, check in, then mark the reminder complete.</li>
        </ol>
        <p className="small muted">
          Check once on your phone: on some iOS versions a reminder’s link opens Safari rather than the Home Screen app. Safari keeps its own separate copy
          of your data, so if that happens, use the Home Screen icon instead.
        </p>
        <details className="more-info">
          <summary>Prefer your calendar?</summary>
          <p className="small">
            Download a repeating event at {p.settings.reminderTime}, {daysText(p.settings.reminderDays)} ({p.settings.timezone}). Open the file and choose “Add to
            Calendar”. Your calendar app handles the alert; you can edit or delete it there.
          </p>
          <button type="button" className="btn" onClick={() => void ics()} disabled={p.settings.reminderDays.length === 0}>
            Download calendar event (.ics)
          </button>
        </details>
        <details className="more-info">
          <summary>Using Shortcuts instead (optional)</summary>
          <p className="small">
            In the Shortcuts app: Automation, New Automation, Time of Day, {p.settings.reminderTime}, Weekly on your chosen days, Run Immediately. Add the action
            “Show Notification” with the text “{REMINDER_TITLE}”. Tapping the notification opens Shortcuts, not Reflect, so then open Reflect from your Home
            Screen. Menus differ between iOS versions.
          </p>
        </details>
      </div>

      <div className="card">
        <h2>Install on iPhone</h2>
        {standalone ? <p className="notice">You’re using the installed app. Keep opening Reflect from this icon.</p> : null}
        <ol className="steps">
          <li>
            Open <code className="url">{url}</code> in <strong>Safari</strong>.
          </li>
          <li>Tap the Share button (or the ••• menu, then Share).</li>
          <li>
            Choose <strong>Add to Home Screen</strong>. Scroll down if you can’t see it.
          </li>
          <li>If you see “Open as Web App”, leave it switched on.</li>
          <li>Tap Add, then open Reflect from the new icon from now on.</li>
        </ol>
        <p className="small muted">
          Safari and the Home Screen app keep separate data. Pick the Home Screen app and stick with it. Exact menus vary between iOS versions.
        </p>
      </div>

      <div className="card">
        <h2>Backup and export</h2>
        {p.backupDue && <p className="notice">It’s been a week or more of reflections since your last backup. A backup takes a few seconds.</p>}
        <p className="small">
          Last backup or export started: {p.settings.lastExportAt ? formatInstant(p.settings.lastExportAt, p.settings.timezone) : 'never'}. Exports are plain
          text and contain your reflections, so keep them somewhere private.
        </p>
        <div className="row-actions">
          <button type="button" className="btn btn-primary" onClick={() => void backup()}>
            Back up (JSON)
          </button>
          <button type="button" className="btn" onClick={() => void csv()}>
            Spreadsheet (CSV)
          </button>
        </div>
        <label className="check">
          <input type="checkbox" checked={includeDrafts} onChange={(e) => setIncludeDrafts(e.target.checked)} />
          <span>Include unsaved drafts in the backup</span>
        </label>
        {fileMsg && (
          <p className="notice" role="status">
            {fileMsg}
          </p>
        )}
        <h3>Restore</h3>
        <ImportPanel store={p.store} entries={p.entries} onImported={p.onDataChanged} announce={p.announce} />
        <h3>Assessment export</h3>
        <p className="small">
          A minimal, reviewed summary you can choose to share. Typed text is left out unless you add it. Only share what you’re authorised to, and keep work
          details out of Reflect in the first place.
        </p>
        <button type="button" className="btn" aria-expanded={showExport} onClick={() => setShowExport(!showExport)}>
          {showExport ? 'Hide assessment export' : 'Prepare assessment export'}
        </button>
        {showExport && <ExportPanel entries={p.entries} today={p.today} settings={p.settings} />}
      </div>

      <div className="card">
        <h2>Preferences</h2>
        <label className="field">
          <span className="field-label">Timezone</span>
          <select value={p.settings.timezone} onChange={(e) => p.onSettings({ timezone: e.target.value })}>
            {tzList.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </label>
        <p className="helper">Decides what “today” means for new reflections. Dates of past reflections never change.</p>
        <div className="q" role="group" aria-label="Appearance">
          <span className="field-label">Appearance</span>
          <div className="chips">
            {(
              [
                ['system', 'Match device'],
                ['light', 'Light'],
                ['dark', 'Dark'],
              ] as [Theme, string][]
            ).map(([id, label]) => (
              <button key={id} type="button" className="chip" aria-pressed={p.settings.theme === id} onClick={() => p.onSettings({ theme: id })}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Storage on this device</h2>
        <p className="small">
          {persisted === true
            ? 'Persistent storage granted: the browser has agreed not to clear Reflect’s data on its own. It can still be lost if you remove the app, clear website data, or lose the phone.'
            : persisted === false
              ? 'Persistent storage not granted. The browser may clear data when storage is low or, in Safari, after weeks without use. Installing the app and backing up regularly lowers the risk.'
              : persisted === null
                ? 'This browser doesn’t report whether storage is persistent. Back up regularly.'
                : 'Checking…'}
        </p>
        {usage && <p className="small muted">{usage}.</p>}
        {persisted === false && (
          <button
            type="button"
            className="btn"
            onClick={async () => {
              const r = await requestPersistence();
              setPersisted(r);
              p.onSettings({ storagePersisted: r });
            }}
          >
            Ask the browser again
          </button>
        )}
        <p className="small muted">
          Data isn’t synced between devices or between Safari and the Home Screen app. Browser storage isn’t app-level encryption, so use a device passcode.
        </p>
      </div>

      <div className="card">
        <h2>Privacy</h2>
        <ul className="small">
          <li>Your answers stay on this device. Reflect has no account, server, analytics or tracking, and makes no AI calls.</li>
          <li>Nothing is uploaded. Files leave the device only when you export and choose where they go.</li>
          <li>The website host sees ordinary requests for the app’s files, never your answers.</li>
          <li>It’s a personal self-report tool, not a medical or workplace assessment.</li>
        </ul>
      </div>

      <div className="card danger-zone">
        <h2>Delete all data</h2>
        <p className="small">Removes every reflection, draft and setting from this device. Back up first if you might want them later.</p>
        <button type="button" className="btn btn-danger-outline" onClick={() => void deleteAll()}>
          Delete all data…
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="small muted about">
        Reflect {__APP_VERSION__} · questionnaire 1.0 · {standalone ? 'Home Screen app' : 'browser tab'}
      </p>
    </section>
  );
}
