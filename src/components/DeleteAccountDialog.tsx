import { useState } from 'react';
import { deleteAccount, useCloud } from '../cloud/cloud';
import { DELETE_WORD, deleteConfirmed } from '../cloud/validate';
import { showToast } from '../hooks/hooks';
import { Dialog } from './Dialog';
import { Field } from './bits';

/**
 * "Delete my account": removes the sign-in and everything stored for it on the server, for good. Asks for the word DELETE first, because
 * there is no undo. Study data on this device is not touched (it never left the device unless syncing was on).
 */
export function DeleteAccountDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const cloud = useCloud();
  const [typed, setTyped] = useState('');
  const [failed, setFailed] = useState(false);
  const ready = deleteConfirmed(typed);

  function close() {
    if (cloud.busy) return;
    setTyped('');
    setFailed(false);
    onClose();
  }

  async function confirm() {
    if (!ready || cloud.busy) return;
    setFailed(false);
    const ok = await deleteAccount();
    if (ok) {
      setTyped('');
      onClose();
      showToast('Your account was deleted.', 'info');
    } else {
      setFailed(true);
    }
  }

  return (
    <Dialog open={open} onClose={close} title="Delete your account?" small>
      <div className="stack">
        <p className="muted">This permanently deletes your Hexagon account and everything stored for it on our server:</p>
        <ul className="muted small" style={{ listStyle: 'disc', paddingLeft: 20 }}>
          <li>your sign-in (email) and name</li>
          <li>your friend code and friendships</li>
          <li>your status, class league entries and shared hive and cars</li>
          <li>the private copy of your study data in your account</li>
          <li>usage counts tied to your account</li>
        </ul>
        <p className="muted">
          <strong>This can’t be undone.</strong> Your study history on this phone stays here. You can clear it in Settings if you want it gone too.
        </p>
        <Field label={`Type ${DELETE_WORD} to confirm`} htmlFor="delete-account-word" error={failed ? (cloud.error ?? 'Couldn’t delete your account. Nothing was deleted.') : undefined}>
          <input
            id="delete-account-word"
            value={typed}
            autoComplete="off"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            data-autofocus
            aria-invalid={failed}
            onChange={(e) => setTyped(e.target.value)}
          />
        </Field>
      </div>
      <div className="dialog-actions">
        <button type="button" className="btn btn-quiet" onClick={close} disabled={cloud.busy}>
          Cancel
        </button>
        <button type="button" className="btn btn-danger" onClick={() => void confirm()} disabled={!ready || cloud.busy}>
          {cloud.busy ? 'Deleting…' : 'Delete my account'}
        </button>
      </div>
    </Dialog>
  );
}
