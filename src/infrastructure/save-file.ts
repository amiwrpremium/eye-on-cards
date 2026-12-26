/**
 * Saving files through the browser's download: the file goes straight to the
 * player's device, and nothing is sent anywhere.
 * @module
 */

/** How long the file's address lives: long enough for any browser to start the download. */
export const FILE_URL_LIFETIME_MS = 60_000;

type Later = (ms: number, callback: () => void) => void;

const later: Later = (ms, callback) => {
  setTimeout(callback, ms);
};

/** Saves `text` as a JSON file named `name`, without leaving the page. */
export function saveTextFile(
  name: string,
  text: string,
  page: Document = document,
  after: Later = later,
): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = page.createElement('a');
  link.href = url;
  link.download = name;
  link.hidden = true;
  page.body.append(link);
  link.click();
  link.remove();
  after(FILE_URL_LIFETIME_MS, () => {
    URL.revokeObjectURL(url);
  });
}
