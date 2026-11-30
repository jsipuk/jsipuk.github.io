import { useState } from 'react';
import { addDays } from '../lib/dates';
import { buildAssessmentJson, buildMarkdown, fileStamp, validateRange, type AssessmentOptions } from '../lib/exports';
import { copyText, outcomeMessage, saveFile } from '../lib/files';
import type { Reflection } from '../lib/reflection';
import type { Settings } from '../lib/settings';

interface Props {
  entries: Reflection[];
  today: string;
  settings: Settings;
}

export function ExportPanel({ entries, today, settings }: Props) {
  const [format, setFormat] = useState<'md' | 'json'>('md');
  const [from, setFrom] = useState(settings.baselineStartDate ?? addDays(today, -27));
  const [to, setTo] = useState(today);
  const [workdayOnly, setWorkdayOnly] = useState(false);
  const [includeDates, setIncludeDates] = useState(true);
  const [includeDailyRows, setIncludeDailyRows] = useState(true);
  const [includeAggregates, setIncludeAggregates] = useState(true);
  const [includeText, setIncludeText] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const rangeError = validateRange(from, to);
  const opts: AssessmentOptions = { from, to, workdayOnly, includeDates, includeDailyRows, includeAggregates, includeText, timezone: settings.timezone };
  const content = rangeError ? '' : format === 'md' ? buildMarkdown(entries, opts) : JSON.stringify(buildAssessmentJson(entries, opts), null, 2) + '\n';
  const filename = `reflect-assessment-${includeDates ? `${fileStamp(from)}-to-${fileStamp(to)}` : 'undated'}.${format === 'md' ? 'md' : 'json'}`;

  return (
    <div className="export-panel">
      <div className="chips" role="group" aria-label="Format">
        <button type="button" className="chip" aria-pressed={format === 'md'} onClick={() => setFormat('md')}>
          Readable summary (Markdown)
        </button>
        <button type="button" className="chip" aria-pressed={format === 'json'} onClick={() => setFormat('json')}>
          Data (JSON)
        </button>
      </div>
      <div className="range-inputs">
        <label className="field">
          <span className="field-label">From</span>
          <input type="date" value={from} max={today} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">To</span>
          <input type="date" value={to} max={today} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      {rangeError && (
        <p className="error" role="alert">
          {rangeError}
        </p>
      )}
      <label className="check">
        <input type="checkbox" checked={workdayOnly} onChange={(e) => setWorkdayOnly(e.target.checked)} />
        <span>Only days marked “Workday”</span>
      </label>
      <label className="check">
        <input type="checkbox" checked={includeDailyRows} onChange={(e) => setIncludeDailyRows(e.target.checked)} />
        <span>Include a row for each day</span>
      </label>
      <label className="check">
        <input type="checkbox" checked={includeDates} onChange={(e) => setIncludeDates(e.target.checked)} />
        <span>Include dates</span>
      </label>
      <p className="helper">
        {includeDates
          ? 'Dates let a reader line your days up with other observations. They also reveal which days you were working.'
          : 'Days are numbered from the start of the range instead. The order and gaps can still hint at which days they were.'}
      </p>
      {format === 'json' && (
        <label className="check">
          <input type="checkbox" checked={includeAggregates} onChange={(e) => setIncludeAggregates(e.target.checked)} />
          <span>Include totals and averages</span>
        </label>
      )}

      <h3>Preview</h3>
      <pre className="preview" tabIndex={0} aria-label="Export preview">
        {content}
      </pre>

      <label className="check">
        <input type="checkbox" checked={includeText} onChange={(e) => setIncludeText(e.target.checked)} />
        <span>Include typed text (notes, “Other” and short answers)</span>
      </label>
      <p className="helper">Off by default. Check the preview above before sharing; typed text can contain things you’d rather keep private.</p>
      <p className="helper">Nothing is sent anywhere automatically. You choose where the file goes.</p>
      <div className="row-actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={!!rangeError}
          onClick={async () => setMessage(outcomeMessage(await saveFile(filename, format === 'md' ? 'text/markdown' : 'application/json', content)))}
        >
          Save or share file
        </button>
        <button type="button" className="btn" disabled={!!rangeError} onClick={async () => setMessage((await copyText(content)) ? 'Copied to the clipboard.' : 'Copy isn’t available here. Use “Save or share file”.')}>
          Copy
        </button>
      </div>
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
