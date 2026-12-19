import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useNotes } from '../../notes/NotesProvider';
import { useToast } from '../../ui/ToastProvider';
import { Dialog } from '../../ui/primitives';
import { FOLDER_COLORS } from '../lib';
import { FolderObject } from '../FolderObject';

/** state: null (closed) | { folder?: existing folder, assignNoteId?: note to move into the new folder } */
export function FolderDialog({ state, onClose }) {
  const { folders, createFolder, updateFolder, updateNote } = useNotes();
  const toast = useToast();
  const navigate = useNavigate();
  const editing = state?.folder || null;
  const [name, setName] = useState('');
  const [color, setColor] = useState('blue');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!state) return;
    setName(editing?.name || '');
    setColor(editing?.color || FOLDER_COLORS[folders.length % FOLDER_COLORS.length].id);
    setError('');
    setBusy(false);
  }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Give the folder a name');
      return;
    }
    const clash = folders.some((f) => f.id !== editing?.id && f.name.trim().toLowerCase() === trimmed.toLowerCase());
    if (clash) {
      setError('You already have a folder with this name');
      return;
    }
    setBusy(true);
    try {
      if (editing) {
        await updateFolder(editing.id, { name: trimmed, color });
        toast.push('Folder updated');
      } else {
        const id = await createFolder({ name: trimmed, color });
        if (state?.assignNoteId && id) {
          updateNote(state.assignNoteId, { folderId: id });
          toast.push(`Moved to ${trimmed}`);
        } else if (id) {
          navigate(`/app/folder/${id}`);
        }
      }
      onClose();
    } catch {
      setError('Could not save the folder. Try again');
      setBusy(false);
    }
  };

  return (
    <Dialog open={Boolean(state)} onClose={onClose} title={editing ? 'Edit folder' : 'New folder'}>
      <form onSubmit={submit} className="dialog__form">
        <div className="folder-preview">
          <FolderObject folder={{ name: name.trim() || 'New folder', color }} count={editing ? '' : 0} preview />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="folder-name">
            Name
          </label>
          <input
            id="folder-name"
            className="input"
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            data-autofocus
            aria-invalid={Boolean(error) || undefined}
          />
          {error ? <p className="form-error">{error}</p> : null}
        </div>
        <fieldset className="field fieldset">
          <legend className="field__label">Colour</legend>
          <div className="dots">
            {FOLDER_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                className={color === c.id ? 'dotpick is-active' : 'dotpick'}
                style={{ '--c': c.paper }}
                aria-label={c.label}
                aria-pressed={color === c.id}
                title={c.label}
                onClick={() => setColor(c.id)}
              >
                {color === c.id ? <Check size={12} strokeWidth={2.25} /> : null}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="dialog__inline-actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {editing ? 'Save' : 'Create folder'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
