/**
 * @module lib/download
 * Saves text as a file in the browser. Nothing is uploaded.
 */

/**
 * Triggers a download of `text` as a UTF-8 text file.
 * @param fileName Name offered to the user, e.g. `brief.txt`.
 * @param text File contents.
 */
export function downloadText(fileName: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
