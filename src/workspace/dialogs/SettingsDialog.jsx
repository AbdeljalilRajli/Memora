import React, { useState } from 'react';
import { Download, Monitor, Moon, Sun } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/AuthProvider';
import { useNotes } from '../../notes/NotesProvider';
import { useTheme } from '../../theme/ThemeProvider';
import { useToast } from '../../ui/ToastProvider';
import { Dialog } from '../../ui/primitives';
import { notesToMarkdownBundle } from '../../utils/noteExport';

function download(name, text, type) {
  const blob = new Blob([text], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function SettingsDialog({ open, onClose }) {
  const { user, deleteAccount } = useAuth();
  const [deleting, setDeleting] = useState(false);
  const { mode, setMode } = useTheme();
  const { notes, folders } = useNotes();
  const toast = useToast();
  const stamp = new Date().toISOString().slice(0, 10);
  const live = notes.filter((n) => !n.isTrashed && (n.title || n.preview));

  const exportJson = () => {
    const data = {
      exportedAt: new Date().toISOString(),
      account: user?.email,
      folders: folders.map(({ id, name, color, createdAt, updatedAt }) => ({ id, name, color, createdAt, updatedAt })),
      notes: notes.map(({ id, title, content, colorId, folderId, pinned, isTrashed, createdAt, updatedAt }) => ({
        id,
        title,
        content,
        color: colorId,
        folderId,
        starred: pinned,
        trashed: isTrashed,
        createdAt,
        updatedAt,
      })),
    };
    download(`memora-export-${stamp}.json`, JSON.stringify(data, null, 2), 'application/json');
    toast.push('Export downloaded');
  };

  const exportMd = () => {
    download(`memora-notes-${stamp}.md`, notesToMarkdownBundle(live, folders), 'text/markdown;charset=utf-8');
    toast.push('Export downloaded');
  };

  return (
    <Dialog open={open} onClose={onClose} title="Settings" wide>
      <section className="set">
        <h3 className="set__title">Appearance</h3>
        <div className="seg seg--text" role="radiogroup" aria-label="Theme">
          {[
            { id: 'light', label: 'Light', icon: Sun },
            { id: 'dark', label: 'Dark', icon: Moon },
            { id: 'system', label: 'System', icon: Monitor },
          ].map((o) => (
            <button key={o.id} type="button" role="radio" aria-checked={mode === o.id} className="seg__opt" onClick={() => setMode(o.id)}>
              <o.icon size={14} strokeWidth={1.5} />
              {o.label}
            </button>
          ))}
        </div>
      </section>

      <section className="set">
        <h3 className="set__title">Your data</h3>
        <p className="set__body">
          Download every note you have. Markdown opens in any editor; JSON keeps folders, colours and stars for a full
          backup.
        </p>
        <div className="set__row">
          <button type="button" className="btn btn--secondary btn--sm" onClick={exportMd} disabled={!live.length}>
            <Download size={14} strokeWidth={1.5} />
            Markdown
          </button>
          <button type="button" className="btn btn--secondary btn--sm" onClick={exportJson} disabled={!notes.length}>
            <Download size={14} strokeWidth={1.5} />
            JSON backup
          </button>
        </div>
      </section>

      <section className="set">
        <h3 className="set__title">Account</h3>
        <p className="set__body">
          Signed in as <strong>{user?.email}</strong>.
        </p>
        <p className="set__body">
          Deleting your account removes every note, folder and share link right away. Download a backup first if you
          want to keep anything. Read how we handle data in the <Link to="/privacy">Privacy Policy</Link>.
        </p>
        <div className="set__row">
          <button type="button" className="btn btn--danger btn--sm" onClick={() => setDeleting(true)}>
            Delete account
          </button>
        </div>
      </section>

      <DeleteAccountDialog
        open={deleting}
        email={user?.email || ''}
        onClose={() => setDeleting(false)}
        onDelete={deleteAccount}
      />
    </Dialog>
  );
}

function DeleteAccountDialog({ open, email, onClose, onDelete }) {
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const matches = typed.trim().toLowerCase() === email.toLowerCase();

  const close = () => {
    if (busy) return;
    setTyped('');
    setError('');
    onClose();
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!matches || busy) return;
    setBusy(true);
    setError('');
    try {
      await onDelete();
      navigate('/', { replace: true });
    } catch {
      setError('Could not delete the account. Check your connection and try again');
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Delete your account"
      description="This deletes every note, folder and share link in this account. It cannot be undone."
    >
      <form className="dialog__form" onSubmit={submit}>
        <div className="field">
          <label className="field__label" htmlFor="delete-confirm">
            Type <strong>{email}</strong> to confirm
          </label>
          <input
            id="delete-confirm"
            className="input"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            data-autofocus
          />
        </div>
        {error ? <p className="form-error">{error}</p> : null}
        <div className="dialog__inline-actions">
          <button type="button" className="btn btn--ghost" onClick={close} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn--danger" disabled={!matches || busy}>
            {busy ? 'Deleting' : 'Delete account'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
