import { useRef, useState } from 'react';
import { Check, Download, FileJson, Upload } from 'lucide-react';
import { useSyncStatus } from '@/hooks/use-sync';
import { restoreLocalBackup } from '@/lib/pantry-store';
import { createBackup, parseBackup, type PantryBackup } from '@/lib/backup';
import { STORAGE_KEY, today } from '@/lib/pantry';

type Props = {
  count: number;
  blocked: boolean;
  onRestore: () => void;
  onClose: () => void;
};

type Plan = {
  file: string;
  incoming: PantryBackup;
  previous: string;
  expected: string | null;
  undo: boolean;
};

function purchases(count: number) {
  return count === 1 ? '1 purchase' : count + ' purchases';
}

export function BackupPanel({ count, blocked, onRestore, onClose }: Props) {
  const { phase } = useSyncStatus();
  const local = phase === 'disabled' || phase === 'signed-out';
  const input = useRef<HTMLInputElement>(null);
  const [plan, setPlan] = useState<Plan>();
  const [reading, setReading] = useState(false);
  const [error, setError] = useState('');
  const [undone, setUndone] = useState(false);

  function download() {
    try {
      const file = new Blob([createBackup(localStorage)], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = 'DigiPan-' + today() + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      setError('');
    } catch {
      setError('Could not create a backup. Check browser storage access and try again.');
    }
  }

  async function preview(file: File) {
    setReading(true);
    setUndone(false);
    setError('');
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('Choose a DigiPan backup smaller than 20 MB.');
      const expected = localStorage.getItem(STORAGE_KEY);
      const previous = createBackup(localStorage);
      const incoming = parseBackup(await file.text());
      setPlan({ file: file.name, incoming, previous, expected, undo: false });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read this file.');
    } finally {
      setReading(false);
    }
  }

  function apply(plan: Plan) {
    try {
      if (createBackup(localStorage) !== plan.previous) {
        throw new Error('Your pantry or preferences changed. Close this panel and start again.');
      }
      const before = parseBackup(plan.previous);
      // Compute the expected result before committing so Undo never adopts a later tab's changes.
      const previous = JSON.stringify({
        version: 1,
        items: plan.incoming.items,
        units: plan.incoming.units ?? before.units,
        view: plan.incoming.view ?? before.view,
      });
      const raw = restoreLocalBackup(plan.expected, plan.incoming);
      onRestore();
      setUndone(plan.undo);
      setPlan(plan.undo ? undefined : { file: plan.file, incoming: before, previous, expected: raw, undo: true });
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not restore this backup.');
    }
  }

  const preferences =
    plan &&
    [plan.incoming.units && 'saved units', plan.incoming.view && 'preferred view'].filter(Boolean).join(' and ');
  return (
    <div className="sheet-form backup-panel">
      <h2>Pantry backups</h2>
      {undone && <p role="status">Restore undone. Your previous pantry is back.</p>}
      {plan?.undo ? (
        <>
          <div className="backup-summary" role="status">
            <h3>
              <Check size={20} />
              Pantry restored
            </h3>
            <p>
              {purchases(count)} from {plan.file}
            </p>
          </div>
          <p>You can undo this restore until you close this panel.</p>
          <button className="primary-button" onClick={onClose}>
            Done
          </button>
          <button className="secondary-button" disabled={blocked || !local} onClick={() => apply(plan)}>
            Undo restore
          </button>
        </>
      ) : (
        <>
          <div className="backup-summary">
            <h3>{purchases(count)} on this device</h3>
            <p>Download a JSON file with every location and your readable preferences. Keep it private.</p>
            <button className="secondary-button" onClick={download} disabled={blocked}>
              <Download size={17} />
              Download backup
            </button>
          </div>
          <h3>Restore from a file</h3>
          {!local ? (
            <p>
              Restoring replaces a device-only pantry. To protect synced purchases, restore is unavailable while linked
              to an account.
            </p>
          ) : plan ? (
            <>
              <div className="backup-preview">
                <h4>
                  <FileJson size={18} />
                  {plan.file}
                </h4>
                <strong>{purchases(plan.incoming.items.length)}</strong>
                {plan.incoming.items.length > 0 && (
                  <p>
                    {plan.incoming.items
                      .slice(0, 3)
                      .map((item) => item.name)
                      .join(', ')}
                    {plan.incoming.items.length > 3 ? ' …' : ''}
                  </p>
                )}
              </div>
              <p className="restore-warning">
                {count > 0 &&
                  (plan.incoming.items.length ? 'This will replace ' : 'This empty backup will remove ') +
                    purchases(count) +
                    ' on this device. '}
                {preferences
                  ? 'This will also restore your ' + preferences + '.'
                  : 'Your saved units and view will stay the same.'}
              </p>
              <button className="primary-button" disabled={blocked || !local} onClick={() => apply(plan)}>
                {count ? 'Replace pantry' : 'Restore pantry'}
              </button>
              <button
                className="secondary-button"
                onClick={() => {
                  setPlan(undefined);
                  setError('');
                }}
              >
                Cancel
              </button>
            </>
          ) : (
            <>
              <p>
                Review a DigiPan JSON file before replacing this pantry. Purchases on this device sync when you sign in.
              </p>
              <input
                hidden
                ref={input}
                type="file"
                accept=".json,application/json"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void preview(file);
                }}
              />
              <button className="primary-button" disabled={reading || blocked} onClick={() => input.current?.click()}>
                <Upload size={17} />
                {reading ? 'Reading file…' : 'Choose backup file'}
              </button>
            </>
          )}
        </>
      )}
      {(blocked || error) && (
        <p role="alert" className="error-banner">
          {blocked ? 'Storage unavailable. Reopen DigiPan before restoring.' : error}
        </p>
      )}
    </div>
  );
}
