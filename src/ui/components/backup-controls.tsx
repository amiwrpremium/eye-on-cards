import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';

import { parseBackup, type Backup, type BackupProblem } from '../../domain/backup.ts';
import { bestScoreCount, formatDate } from '../format.ts';
import { Dialog } from './dialog.tsx';

interface BackupControlsProps {
  /** Saves the current settings and best scores to a file. */
  readonly onExport: () => void;
  /** Restores a backup the player has confirmed. */
  readonly onImport: (backup: Backup) => void;
}

const PROBLEMS: Readonly<Record<BackupProblem, string>> = {
  'not-json': "That file couldn't be read. Choose a file saved with Export.",
  'not-a-backup': "That file isn't an Eye on Cards backup.",
  'newer-version':
    'That backup is from a newer version of Eye on Cards. Update the app, then try again.',
};

/** "Saved Dec 26, 2026, with 12 best scores." */
function backupSummary(backup: Backup): string {
  const scores = bestScoreCount(Object.keys(backup.bestScores).length);
  return backup.exportedAt === null
    ? `It has ${scores}.`
    : `Saved ${formatDate(backup.exportedAt)}, with ${scores}.`;
}

/** Export and Import for settings and best scores, with a check before anything is replaced. */
export function BackupControls({ onExport, onImport }: BackupControlsProps): JSX.Element {
  const fileInput = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const read = async (input: HTMLInputElement): Promise<void> => {
    const file = input.files?.[0];
    // Cleared, so choosing the same file again still counts as a choice.
    input.value = '';
    if (file === undefined) {
      return;
    }
    const result = parseBackup(await file.text());
    if (result.kind === 'problem') {
      setStatus(PROBLEMS[result.problem]);
      return;
    }
    setStatus(null);
    setPending(result.backup);
  };

  return (
    <>
      <div class="settings-row settings-row--stacked">
        <div class="settings-row__text">
          <span>Backup</span>
          <span class="muted">
            Your settings and best scores in a file, to keep or to move to another device.
          </span>
        </div>
        <div class="settings-row__actions">
          <button
            type="button"
            class="button button--text"
            onClick={() => {
              onExport();
              setStatus('Backup file saved');
            }}
          >
            Export
          </button>
          <button
            type="button"
            class="button button--text"
            onClick={() => {
              fileInput.current?.click();
            }}
          >
            Import
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(event) => {
              void read(event.currentTarget);
            }}
          />
          {status !== null && (
            <span class="muted" role="status">
              {status}
            </span>
          )}
        </div>
      </div>

      <Dialog
        open={pending !== null}
        labelledBy="restore-title"
        describedBy="restore-body"
        onCancel={() => {
          setPending(null);
        }}
      >
        <h2 class="dialog__title" id="restore-title">
          Restore this backup?
        </h2>
        <p class="dialog__body" id="restore-body">
          {pending !== null && backupSummary(pending)} Your settings will be replaced with the
          backup&apos;s. Best scores are combined, keeping the higher one for each set of rules.
        </p>
        <div class="dialog__actions">
          <button
            type="button"
            class="button button--text"
            onClick={() => {
              setPending(null);
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            class="button button--text"
            onClick={() => {
              if (pending !== null) {
                onImport(pending);
              }
              setPending(null);
              setStatus('Backup restored');
            }}
          >
            Restore
          </button>
        </div>
      </Dialog>
    </>
  );
}
