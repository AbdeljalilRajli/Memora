import React, { useMemo, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { useNotes } from '../../notes/NotesProvider';
import { useToast } from '../../ui/ToastProvider';
import { ConfirmDialog } from '../../ui/primitives';
import { displayTitle, inlineTime } from '../lib';
import { Empty, PageHeader, Skeleton } from './common';

export function TrashView() {
  const { notes, restoreNote, deleteNote, loaded } = useNotes();
  const toast = useToast();
  const [confirm, setConfirm] = useState(null); // note id or 'all'
  const [busy, setBusy] = useState(false);

  const trashed = useMemo(
    () =>
      notes
        .filter((n) => n.isTrashed)
        .sort((a, b) => new Date(b.trashedAt || 0).getTime() - new Date(a.trashedAt || 0).getTime()),
    [notes]
  );

  const target = confirm && confirm !== 'all' ? trashed.find((n) => n.id === confirm) : null;

  const doDelete = async () => {
    setBusy(true);
    try {
      const ids = confirm === 'all' ? trashed.map((n) => n.id) : [confirm];
      for (const id of ids) {
         
        await deleteNote(id);
      }
      toast.push(ids.length === 1 ? 'Note deleted forever' : `${ids.length} notes deleted forever`);
      setConfirm(null);
    } catch {
      toast.push('Could not delete. Try again', { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page">
      <PageHeader title="Trash" meta={loaded ? `${trashed.length} ${trashed.length === 1 ? 'note' : 'notes'}` : ' '}>
        {trashed.length ? (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setConfirm('all')}>
            Empty trash
          </button>
        ) : null}
      </PageHeader>
      <div className="page__body">
        {!loaded ? (
          <Skeleton rows={3} />
        ) : trashed.length === 0 ? (
          <Empty icon={Trash2} title="Trash is empty">
            Notes you move to the trash stay here until you restore them or delete them forever.
          </Empty>
        ) : (
          <div className="list">
            {trashed.map((n) => (
              <div key={n.id} className="row row--static">
                <span className="row__icon">
                  <Trash2 size={16} strokeWidth={1.5} />
                </span>
                <span className="row__title">{displayTitle(n)}</span>
                <span className="row__meta mono">Trashed {inlineTime(n.trashedAt)}</span>
                <span className="row__actions">
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => {
                      restoreNote(n.id);
                      toast.push(`“${displayTitle(n)}” restored`);
                    }}
                  >
                    <RotateCcw size={14} strokeWidth={1.5} />
                    Restore
                  </button>
                  <button type="button" className="btn btn--ghost btn--sm row__danger" onClick={() => setConfirm(n.id)}>
                    Delete forever
                  </button>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        onConfirm={doDelete}
        busy={busy}
        danger
        title={confirm === 'all' ? `Delete ${trashed.length} ${trashed.length === 1 ? 'note' : 'notes'} forever?` : `Delete “${target ? displayTitle(target) : ''}” forever?`}
        description="This cannot be undone. Any share links for these notes stop working."
        confirmLabel="Delete forever"
      />
    </div>
  );
}
