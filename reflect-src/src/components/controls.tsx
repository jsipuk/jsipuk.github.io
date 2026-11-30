import { useId, useState } from 'react';
import { isNoneSelected, toggleChoice, type Choices, type Rating } from '../lib/reflection';
import { CHOICES, NONE_ID, OTHER_ID, RATINGS, TEXT_SHORT_MAX, UNSURE_ID, ratingLabel, type ChoiceDef, type RatingDef } from '../lib/schema';
import { Icon } from './Icon';

export function RatingInput({ field, value, onChange }: { field: RatingDef['key']; value: Rating; onChange: (v: Rating) => void }) {
  const id = useId();
  const def = RATINGS[field];
  return (
    <div className="q" role="group" aria-labelledby={`${id}-l`}>
      <div className="q-head">
        <span className="q-label" id={`${id}-l`}>
          {def.prompt}
        </span>
        <span className="q-value" aria-live="polite">
          {value === null ? <span className="muted">Not answered</span> : ratingLabel(field, value)}
        </span>
        {value !== null && (
          <button type="button" className="link-btn small" onClick={() => onChange(null)} aria-label={`Clear ${def.prompt}`}>
            Clear
          </button>
        )}
      </div>
      <div className="scale">
        {([1, 2, 3, 4, 5] as const).map((n) => {
          const anchor = n === 1 ? def.anchors[0] : n === 3 ? def.anchors[1] : n === 5 ? def.anchors[2] : null;
          return (
            <button
              key={n}
              type="button"
              className="scale-btn"
              aria-pressed={value === n}
              aria-label={`${def.prompt}: ${n}${anchor ? `, ${anchor}` : ''}`}
              onClick={() => onChange(value === n ? null : n)}
            >
              {n}
            </button>
          );
        })}
      </div>
      <div className="anchors" aria-hidden="true">
        <span>{def.anchors[0]}</span>
        <span>{def.anchors[2]}</span>
      </div>
    </div>
  );
}

function Chip({ label, pressed, onClick, special }: { label: string; pressed: boolean; onClick: () => void; special?: boolean }) {
  return (
    <button type="button" className={`chip${special ? ' chip-special' : ''}`} aria-pressed={pressed} onClick={onClick}>
      {pressed && <Icon name="check" size={16} />}
      <span>{label}</span>
    </button>
  );
}

export function ChoiceInput({
  field,
  value,
  onChange,
  otherText,
  onOtherText,
  prompt,
}: {
  field: ChoiceDef['key'];
  value: Choices;
  onChange: (v: Choices) => void;
  otherText?: string | null;
  onOtherText?: (v: string | null) => void;
  prompt?: string;
}) {
  const id = useId();
  const def = CHOICES[field];
  const hasExtraSelected = def.extra.some((o) => value?.includes(o.id));
  const [more, setMore] = useState(hasExtraSelected);
  const showMore = more || hasExtraSelected;
  const toggle = (optId: string) => onChange(toggleChoice(value, optId));
  const otherSelected = value?.includes(OTHER_ID) ?? false;
  const count = value === null ? 0 : value.length === 0 ? 1 : value.length;

  return (
    <div className="q" role="group" aria-labelledby={`${id}-l`}>
      <div className="q-head">
        <span className="q-label" id={`${id}-l`}>
          {prompt ?? def.prompt}
        </span>
        <span className="q-value">{value === null ? <span className="muted">Not answered</span> : `${count} chosen`}</span>
        {value !== null && (
          <button type="button" className="link-btn small" onClick={() => onChange(null)} aria-label={`Clear ${prompt ?? def.prompt}`}>
            Clear
          </button>
        )}
      </div>
      <div className="chips">
        {def.core.map((o) => (
          <Chip key={o.id} label={o.label} pressed={value?.includes(o.id) ?? false} onClick={() => toggle(o.id)} />
        ))}
        {showMore && def.extra.map((o) => <Chip key={o.id} label={o.label} pressed={value?.includes(o.id) ?? false} onClick={() => toggle(o.id)} />)}
        {def.noneLabel && <Chip special label={def.noneLabel} pressed={isNoneSelected(value)} onClick={() => toggle(NONE_ID)} />}
        <Chip special label={def.unsureLabel} pressed={value?.includes(UNSURE_ID) ?? false} onClick={() => toggle(UNSURE_ID)} />
        {def.extra.length > 0 && !hasExtraSelected && (
          <button type="button" className="chip chip-more" aria-expanded={showMore} onClick={() => setMore(!more)}>
            {showMore ? 'Fewer' : 'More'}
            <Icon name="chev-down" size={16} />
          </button>
        )}
      </div>
      {otherSelected && onOtherText && (
        <label className="field">
          <span className="field-label">Other (optional)</span>
          <input
            type="text"
            maxLength={TEXT_SHORT_MAX}
            value={otherText ?? ''}
            onChange={(e) => onOtherText(e.target.value === '' ? null : e.target.value)}
            autoComplete="off"
            enterKeyHint="done"
          />
        </label>
      )}
    </div>
  );
}

export function SingleInput<T extends string>({
  label,
  options,
  value,
  onChange,
  hint,
}: {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T | null;
  onChange: (v: T | null) => void;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="q" role="group" aria-labelledby={`${id}-l`}>
      <div className="q-head">
        <span className="q-label" id={`${id}-l`}>
          {label}
        </span>
        {hint && value === null && <span className="q-value muted">{hint}</span>}
        {value !== null && (
          <button type="button" className="link-btn small" onClick={() => onChange(null)} aria-label={`Clear ${label}`}>
            Clear
          </button>
        )}
      </div>
      <div className="chips">
        {options.map((o) => (
          <Chip key={o.id} label={o.label} pressed={value === o.id} onClick={() => onChange(value === o.id ? null : o.id)} />
        ))}
      </div>
    </div>
  );
}

export function TextInput({
  label,
  value,
  onChange,
  max,
  multiline,
  helper,
}: {
  label: string;
  value: string | null;
  onChange: (v: string | null) => void;
  max: number;
  multiline?: boolean;
  helper?: string;
}) {
  const id = useId();
  const len = Array.from(value ?? '').length;
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      {helper && (
        <p className="helper" id={`${id}-h`}>
          {helper}
        </p>
      )}
      {multiline ? (
        <textarea id={id} rows={3} maxLength={max} value={value ?? ''} aria-describedby={helper ? `${id}-h ${id}-c` : `${id}-c`} onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)} />
      ) : (
        <input id={id} type="text" maxLength={max} value={value ?? ''} aria-describedby={`${id}-c`} autoComplete="off" enterKeyHint="done" onChange={(e) => onChange(e.target.value === '' ? null : e.target.value)} />
      )}
      <span className="counter" id={`${id}-c`}>
        {len} of {max}
      </span>
    </div>
  );
}
