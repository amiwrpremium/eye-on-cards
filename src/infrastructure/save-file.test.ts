import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test';

import { FILE_URL_LIFETIME_MS, saveTextFile } from './save-file.ts';

afterEach(() => {
  mock.restore();
});

describe('saveTextFile', () => {
  test('downloads the text as a named JSON file, then lets its address go', async () => {
    const created = spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup');
    const revoked = spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const clicks: { href: string; download: string; hidden: boolean; inPage: boolean }[] = [];
    spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicks.push({
        href: this.href,
        download: this.download,
        hidden: this.hidden === true,
        inPage: document.body.contains(this),
      });
    });
    const waits: { ms: number; callback: () => void }[] = [];

    saveTextFile('backup.json', '{"a":1}\n', document, (ms, callback) => {
      waits.push({ ms, callback });
    });

    const blob = created.mock.calls[0]?.[0] as Blob;
    expect(blob.type).toBe('application/json');
    expect(await blob.text()).toBe('{"a":1}\n');
    expect(clicks).toEqual([
      { href: 'blob:backup', download: 'backup.json', hidden: true, inPage: true },
    ]);
    expect(document.querySelector('a[download]')).toBeNull();
    expect(revoked).not.toHaveBeenCalled();
    expect(waits.map(({ ms }) => ms)).toEqual([FILE_URL_LIFETIME_MS]);
    waits[0]?.callback();
    expect(revoked).toHaveBeenCalledWith('blob:backup');
  });

  test('uses the page and a real timer by default', () => {
    spyOn(URL, 'createObjectURL').mockReturnValue('blob:default');
    spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const timer = spyOn(globalThis, 'setTimeout');
    saveTextFile('default.json', '{}');
    expect(timer).toHaveBeenCalledWith(expect.any(Function), FILE_URL_LIFETIME_MS);
  });
});
