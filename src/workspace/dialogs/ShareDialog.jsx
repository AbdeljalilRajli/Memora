import React, { useEffect, useState } from 'react';
import { Check, Copy, Globe2, Lock } from 'lucide-react';
import { useAuth } from '../../auth/AuthProvider';
import { useNotes } from '../../notes/NotesProvider';
import { useToast } from '../../ui/ToastProvider';
import { Dialog, Spinner } from '../../ui/primitives';
import { enableShareForNote, getShareForNote, revokeShare } from '../../sharing/noteShareService';
import { displayTitle } from '../lib';

export function ShareDialog({ note, onClose }) {
  const { user } = useAuth();
  const { saveNote } = useNotes();
  const toast = useToast();
  const [share, setShare] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const open = Boolean(note);

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setShare(null);
    setError('');
    setCopied(false);
    setLoading(true);
    getShareForNote({ userId: user.id, noteId: note.id })
      .then((row) => alive && setShare(row))
      .catch(() => alive && setShare(null))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [open, note?.id, user?.id]);  

  const isOn = Boolean(share && !share.revoked);
  const url = share ? `${window.location.origin}/share/${share.share_id}` : '';

  const turnOn = async () => {
    setBusy(true);
    setError('');
    try {
      if (user?.is_anonymous) {
        setError('Share links need a free account, so they are off in the demo');
        return;
      }
      if (!(note.title || '').trim() && !(note.preview || '').trim()) {
        setError('Write something in this note before sharing it');
        return;
      }
      await saveNote(note.id); // the note must exist in the database before it can be shared
      const row = await enableShareForNote({ userId: user.id, noteId: note.id });
      setShare({ ...row, revoked: false });
    } catch {
      setError('Could not create a link. Try again');
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    setError('');
    try {
      await revokeShare({ userId: user.id, noteId: note.id });
      setShare((s) => (s ? { ...s, revoked: true } : s));
      toast.push('Link turned off. It no longer works');
    } catch {
      setError('Could not turn off the link. Try again');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError('Copy failed. Select the link and copy it manually');
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide
      title={`Share “${note ? displayTitle(note) : ''}”`}
      description="Anyone with the link can read this note. They cannot edit it or see your other notes."
    >
      {loading ? (
        <div className="share__loading">
          <Spinner />
        </div>
      ) : (
        <>
          <div className="share__state">
            <span className={isOn ? 'share__icon is-on' : 'share__icon'}>
              {isOn ? <Globe2 size={18} strokeWidth={1.5} /> : <Lock size={18} strokeWidth={1.5} />}
            </span>
            <div className="share__text">
              <p className="share__title">{isOn ? 'Anyone with the link can view' : 'Only you can see this note'}</p>
              <p className="share__sub">
                {isOn ? 'Turn the link off at any time and it stops working right away.' : 'Create a read-only link to send to someone.'}
              </p>
            </div>
            {isOn ? (
              <button type="button" className="btn btn--ghost btn--sm" onClick={turnOff} disabled={busy}>
                Turn off
              </button>
            ) : (
              <button type="button" className="btn btn--primary btn--sm" onClick={turnOn} disabled={busy}>
                Create link
              </button>
            )}
          </div>
          {isOn ? (
            <div className="share__link">
              <input className="input mono" value={url} readOnly onFocus={(e) => e.target.select()} aria-label="Share link" />
              <button type="button" className="btn btn--secondary" onClick={copy}>
                {copied ? <Check size={16} strokeWidth={1.75} /> : <Copy size={16} strokeWidth={1.5} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          ) : null}
          {error ? <p className="form-error">{error}</p> : null}
        </>
      )}
    </Dialog>
  );
}
