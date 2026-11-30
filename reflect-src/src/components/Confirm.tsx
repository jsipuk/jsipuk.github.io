import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

export interface ConfirmOptions {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  /** If set, the person must type this word to enable the confirm button. */
  typeToConfirm?: string;
}

type ConfirmFn = (o: ConfirmOptions) => Promise<boolean>;
const Ctx = createContext<ConfirmFn>(async () => false);

export function useConfirm(): ConfirmFn {
  return useContext(Ctx);
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ o: ConfirmOptions; resolve: (v: boolean) => void } | null>(null);
  const [typed, setTyped] = useState('');
  const ref = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<Element | null>(null);

  const confirm = useCallback<ConfirmFn>(
    (o) =>
      new Promise<boolean>((resolve) => {
        returnFocus.current = document.activeElement;
        setTyped('');
        setState({ o, resolve });
      }),
    [],
  );

  useEffect(() => {
    const d = ref.current;
    if (!d || !state) return;
    if (typeof d.showModal === 'function') {
      if (!d.open) d.showModal();
    } else {
      // Very old browser fallback.
      const ok = window.confirm(`${state.o.title}\n\n${state.o.body}`);
      state.resolve(ok);
      setState(null);
    }
  }, [state]);

  const close = (v: boolean) => {
    if (!state) return;
    ref.current?.close();
    state.resolve(v);
    setState(null);
    const el = returnFocus.current;
    if (el instanceof HTMLElement) el.focus();
  };

  const needs = state?.o.typeToConfirm;
  const ok = !needs || typed.trim().toLowerCase() === needs.toLowerCase();

  return (
    <Ctx.Provider value={confirm}>
      {children}
      <dialog
        ref={ref}
        className="dialog"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-body"
        onCancel={(e) => {
          e.preventDefault();
          close(false);
        }}
      >
        {state && (
          <form
            method="dialog"
            onSubmit={(e) => {
              e.preventDefault();
              if (ok) close(true);
            }}
          >
            <h2 id="confirm-title">{state.o.title}</h2>
            <p id="confirm-body">{state.o.body}</p>
            {needs && (
              <label className="field">
                <span className="field-label">Type “{needs}” to confirm</span>
                <input type="text" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="none" />
              </label>
            )}
            <div className="dialog-actions">
              <button type="button" className="btn" onClick={() => close(false)} autoFocus>
                {state.o.cancelLabel ?? 'Cancel'}
              </button>
              <button type="submit" className={`btn ${state.o.danger ? 'btn-danger' : 'btn-primary'}`} disabled={!ok}>
                {state.o.confirmLabel}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </Ctx.Provider>
  );
}
