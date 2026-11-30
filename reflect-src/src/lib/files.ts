/* Hand a file to the person: share sheet where supported (iPhone: "Save to Files"),
   otherwise a normal download. We never claim the file was saved: browsers can't confirm it. */

export type FileOutcome = 'shared' | 'download-started' | 'cancelled' | 'failed';

export async function saveFile(filename: string, mime: string, content: string, preferShare = true): Promise<FileOutcome> {
  const blob = new Blob([content], { type: mime });
  if (preferShare && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && typeof File === 'function') {
    try {
      const file = new File([blob], filename, { type: mime });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: filename });
        return 'shared';
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
      // Fall through to download.
    }
  }
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
    return 'download-started';
  } catch {
    return 'failed';
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function outcomeMessage(o: FileOutcome): string {
  switch (o) {
    case 'shared':
      return 'Share sheet finished. Check the place you chose (for example, Files) to confirm it is there.';
    case 'download-started':
      return 'Download started. Your browser can’t confirm where it was saved, so check your Downloads or Files.';
    case 'cancelled':
      return 'Cancelled. Nothing was shared.';
    default:
      return 'Could not create the file. Try “Copy” instead.';
  }
}

export function readFileText(file: File, maxBytes: number): Promise<string> {
  if (file.size > maxBytes) return Promise.reject(new Error(`The file is larger than ${Math.round(maxBytes / 1024 / 1024)} MB.`));
  return file.text();
}
