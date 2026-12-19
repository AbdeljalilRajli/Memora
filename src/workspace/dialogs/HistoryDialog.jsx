import React, { useEffect, useMemo, useState } from 'react';
import { History, Loader2, RotateCcw } from 'lucide-react';
import { useNotes } from '../../notes/NotesProvider';
import { useToast } from '../../ui/ToastProvider';
import { Dialog } from '../../ui/primitives';
import { ReadOnlyNote } from '../../editor/ReadOnlyNote';
import { fullDate, textOf, wordCount } from '../lib';

function dayLabel(iso) {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}

const timeOf = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

/** Lists the saved versions of a note, previews one and restores it. */
export function HistoryDialog({ note, open, onClose, onRestored }) {
  const { listVersions, restoreVersion } = useNotes();
  const toast = useToast();
  const [state, setState] = useState({ loading: true, versions: [], unavailable: false, error: '' });
  const [pick, setPick] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !note) return undefined;
    let alive = true;
    setState({ loading: true, versions: [], unavailable: false, error: '' });
    setPick(null);
    listVersions(note.id)
      .then(({ versions, unavailable }) => {
        if (!alive) return;
        setState({ loading: false, versions, unavailable, error: '' });
        setPick(versions[0]?.id || null);
      })
      .catch((err) => alive && setState({ loading: false, versions: [], unavailable: false, error: err.message }));
    return () => {
      alive = false;
    };
  }, [open, note, listVersions]);

  const groups = useMemo(() => {
    const out = [];
    state.versions.forEach((v) => {
      const label = dayLabel(v.created_at);
      const last = out[out.length - 1];
      if (last && last.label === label) last.items.push(v);
      else out.push({ label, items: [v] });
    });
    return out;
  }, [state.versions]);

  const chosen = state.versions.find((v) => v.id === pick) || null;
  const same = chosen && note && textOf(chosen.content) === textOf(note.content) && (chosen.title || '') === (note.title || '');

  const restore = async () => {
    if (!chosen || !note) return;
    setBusy(true);
    try {
      await restoreVersion(note.id, chosen);
      onRestored?.();
      onClose();
      toast.push(`Restored the version from ${timeOf(chosen.created_at)}, ${dayLabel(chosen.created_at).toLowerCase()}`);
    } catch (err) {
      toast.push(err.message || 'Could not restore this version', { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  let body;
  if (state.loading) {
    body = (
      <div className="history__empty">
        <Loader2 size={18} strokeWidth={1.75} className="spin" />
        Loading history
      </div>
    );
  } else if (state.unavailable) {
    body = (
      <div className="history__empty">
        <History size={20} strokeWidth={1.5} />
        <p>Version history is not switched on yet. It starts working once the latest database update has been applied.</p>
      </div>
    );
  } else if (state.error) {
    body = (
      <div className="history__empty" role="alert">
        {state.error}
      </div>
    );
  } else if (!state.versions.length) {
    body = (
      <div className="history__empty">
        <History size={20} strokeWidth={1.5} />
        <p>No earlier versions yet. Memora keeps a copy when you start editing a note and every ten minutes while you write, up to 50.</p>
      </div>
    );
  } else {
    body = (
      <div className="history">
        <ol className="history__list" aria-label="Versions">
          {groups.map((g) => (
            <li key={g.label}>
              <h3 className="history__day">{g.label}</h3>
              <ul>
                {g.items.map((v) => (
                  <li key={v.id}>
                    <button
                      type="button"
                      className={v.id === pick ? 'history__item is-active' : 'history__item'}
                      onClick={() => setPick(v.id)}
                      aria-pressed={v.id === pick}
                      title={fullDate(v.created_at)}
                    >
                      <span className="history__time mono">{timeOf(v.created_at)}</span>
                      <span className="history__meta">
                        {(v.title || '').trim() || 'Untitled'} · {wordCount(v.content)} words
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
        <div className="history__preview" aria-live="polite">
          {chosen ? (
            <>
              <h2 className="history__title">{(chosen.title || '').trim() || 'Untitled'}</h2>
              <ReadOnlyNote key={chosen.id} content={chosen.content} />
            </>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide
      title="Version history"
      description={note ? `Earlier copies of “${(note.title || '').trim() || 'Untitled'}”. Restoring keeps the current text as a version too.` : ''}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Close
          </button>
          <button type="button" className="btn btn--primary" onClick={restore} disabled={!chosen || busy || same}>
            {busy ? <Loader2 size={16} strokeWidth={2} className="spin" /> : <RotateCcw size={16} strokeWidth={1.75} />}
            {same ? 'Same as now' : 'Restore this version'}
          </button>
        </>
      }
    >
      {body}
    </Dialog>
  );
}
