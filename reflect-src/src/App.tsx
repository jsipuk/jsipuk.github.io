import { useCallback, useEffect, useRef, useState } from 'react';
import { ConfirmProvider } from './components/Confirm';
import { HistoryView } from './components/HistoryView';
import { Icon } from './components/Icon';
import { InsightsView } from './components/InsightsView';
import { SettingsView } from './components/SettingsView';
import { TodayView, type TodayTarget } from './components/TodayView';
import { openReflectDb, requestPersistence, Store } from './lib/db';
import { todayIn } from './lib/dates';
import type { Reflection } from './lib/reflection';
import { DEFAULT_SETTINGS, type Settings } from './lib/settings';
import { registerServiceWorker, type UpdateHandle } from './lib/sw-register';

type Tab = 'today' | 'history' | 'insights' | 'settings';
const TABS: { id: Tab; label: string; icon: 'today' | 'history' | 'insights' | 'settings' }[] = [
  { id: 'today', label: 'Today', icon: 'today' },
  { id: 'history', label: 'History', icon: 'history' },
  { id: 'insights', label: 'Insights', icon: 'insights' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

export const BACKUP_NUDGE_AFTER = 7;

export function App() {
  const [store, setStore] = useState<Store | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [entries, setEntries] = useState<Reflection[]>([]);
  const [unreadable, setUnreadable] = useState(0);
  const [tab, setTab] = useState<Tab>('today');
  const [target, setTarget] = useState<TodayTarget | null>(null);
  const [dirty, setDirty] = useState(false);
  const [update, setUpdate] = useState<UpdateHandle | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [message, setMessage] = useState('');
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  // Latest settings, so quick successive changes never overwrite each other.
  const settingsRef = useRef<Settings>(DEFAULT_SETTINGS);
  const today = todayIn(settings.timezone, now);

  const announce = useCallback((m: string) => {
    setMessage('');
    requestAnimationFrame(() => setMessage(m));
  }, []);

  const refresh = useCallback(async (s: Store) => {
    const res = await s.getAllReflections();
    setEntries(res.entries);
    setUnreadable(res.unreadable);
  }, []);

  const reloadAll = useCallback(
    async (s: Store) => {
      const fresh = await s.getSettings();
      settingsRef.current = fresh;
      setSettings(fresh);
      await refresh(s);
    },
    [refresh],
  );

  useEffect(() => {
    let st: Store | null = null;
    (async () => {
      try {
        st = new Store(await openReflectDb());
        const [s] = await Promise.all([st.getSettings(), refresh(st)]);
        settingsRef.current = s;
        setSettings(s);
        setStore(st);
      } catch (e) {
        setFatal(e instanceof Error ? e.message : 'On-device storage is unavailable.');
      }
    })();
    registerServiceWorker((h) => setUpdate(h));
    return () => st?.close();
  }, [refresh]);

  // Keep "today" current across midnight and when the app returns to the foreground.
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, 60_000);
    const vis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', vis);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = settings.theme;
  }, [settings.theme]);

  // Hide the bottom bar while typing so it never sits over the keyboard or fields.
  useEffect(() => {
    const isText = (el: EventTarget | null) =>
      el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && ['text', 'search', 'url', 'email'].includes(el.type));
    // Removal is delayed so a tap on Save straight after typing lands before the layout shifts.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const on = (e: FocusEvent) => {
      if (!isText(e.target)) return;
      clearTimeout(timer);
      document.documentElement.classList.add('typing');
    };
    const off = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!isText(document.activeElement)) document.documentElement.classList.remove('typing');
      }, 400);
    };
    document.addEventListener('focusin', on);
    document.addEventListener('focusout', off);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('focusin', on);
      document.removeEventListener('focusout', off);
    };
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<Settings>) => {
      if (!store) return;
      const next = { ...settingsRef.current, ...patch };
      settingsRef.current = next;
      setSettings(next);
      try {
        await store.putSettings(next);
        setSettingsError(null);
      } catch (e) {
        setSettingsError(e instanceof Error ? e.message : 'Could not save settings.');
      }
    },
    [store],
  );

  const go = (t: Tab) => {
    setTab(t);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => mainRef.current?.querySelector<HTMLElement>('h1')?.focus());
  };

  const onSaved = useCallback(async () => {
    if (!store) return;
    await refresh(store).catch(() => undefined);
    if (settings.storagePersisted !== true) {
      const r = await requestPersistence();
      if (r !== settings.storagePersisted) void updateSettings({ storagePersisted: r });
    }
  }, [store, refresh, settings.storagePersisted, updateSettings]);

  const backupDue =
    entries.filter((e) => !settings.lastExportAt || Date.parse(e.updatedAt) > Date.parse(settings.lastExportAt)).length >= BACKUP_NUDGE_AFTER;

  if (fatal) {
    return (
      <main className="view fatal">
        <h1>Reflect can’t store answers here</h1>
        <p>{fatal}</p>
        <p>
          Reflect keeps everything on this device using browser storage. Private Browsing, blocked website data or a full device can prevent that. Try opening
          Reflect normally (not in a private window), or free some space, then reload.
        </p>
        <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
          Reload
        </button>
      </main>
    );
  }

  return (
    <ConfirmProvider>
      <a className="skip" href="#main">
        Skip to content
      </a>
      {update && (
        <div className="update-bar" role="status">
          <span>{dirty ? 'An update is ready. Save or discard your check-in first.' : 'An update to Reflect is ready.'}</span>
          <button type="button" className="btn btn-small" disabled={dirty} onClick={() => update.apply()}>
            Reload
          </button>
        </div>
      )}
      {(unreadable > 0 || settingsError) && (
        <p className="error banner" role="alert">
          {settingsError ?? `${unreadable} stored ${unreadable === 1 ? 'entry' : 'entries'} could not be read and ${unreadable === 1 ? 'is' : 'are'} hidden. ${unreadable === 1 ? 'It has' : 'They have'} been left untouched.`}
        </p>
      )}
      <main id="main" ref={mainRef} tabIndex={-1}>
        {!store ? (
          <section className="view" aria-busy="true">
            <p className="muted">Opening…</p>
          </section>
        ) : tab === 'today' ? (
          <TodayView
            store={store}
            settings={settings}
            today={today}
            entries={entries}
            target={target}
            backupDue={backupDue}
            onSaved={onSaved}
            onDirty={setDirty}
            onSettings={updateSettings}
            announce={announce}
            goToSettings={() => go('settings')}
          />
        ) : tab === 'history' ? (
          <HistoryView
            store={store}
            entries={entries}
            today={today}
            announce={announce}
            onChanged={() => void refresh(store)}
            onOpen={(date, edit) => {
              setTarget({ date, edit, nonce: Date.now() });
              go('today');
            }}
          />
        ) : tab === 'insights' ? (
          <InsightsView entries={entries} today={today} settings={settings} onSettings={updateSettings} />
        ) : (
          <SettingsView
            store={store}
            settings={settings}
            entries={entries}
            today={today}
            backupDue={backupDue}
            onSettings={updateSettings}
            announce={announce}
            onDataChanged={() => void reloadAll(store)}
            onAllDeleted={async () => {
              await reloadAll(store);
              setTarget(null);
            }}
          />
        )}
      </main>
      <nav className="tabbar" aria-label="Main">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className="tab"
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => {
              if (t.id === 'today') setTarget(null);
              go(t.id);
            }}
          >
            <Icon name={t.icon} />
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
      <div className="sr-only" aria-live="polite" role="status">
        {message}
      </div>
    </ConfirmProvider>
  );
}
