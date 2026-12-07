// Saving and opening JSON files from the browser.
// On iPhone the share sheet ("Save to Files") is more reliable than a download link inside a home-screen app.

function isIOS(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export type SaveOutcome = 'shared' | 'downloaded' | 'cancelled';

export async function saveJsonFile(filename: string, data: unknown): Promise<SaveOutcome> {
  const json = JSON.stringify(data, null, 2);
  const file = new File([json], filename, { type: 'application/json' });
  if (isIOS() && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return 'shared';
    } catch (e) {
      if ((e as DOMException)?.name === 'AbortError') return 'cancelled';
      // fall through to a normal download
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}

/** Read a picked file as text. */
export function readFileText(file: File): Promise<string> {
  return file.text();
}
