import { useCallback, useRef, useState } from 'react';
import { useNotes } from '../notes/NotesProvider';
import { useToast } from '../ui/ToastProvider';

// Dragging notes onto folders. The payload is a JSON list of note ids.
const TYPE = 'application/x-memora-notes';

export function startNoteDrag(e, ids) {
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData(TYPE, JSON.stringify(ids));
  e.dataTransfer.setData('text/plain', `${ids.length} ${ids.length === 1 ? 'note' : 'notes'}`);
  document.documentElement.classList.add('is-dragging-notes');
  const end = () => {
    document.documentElement.classList.remove('is-dragging-notes');
    window.removeEventListener('dragend', end, true);
    window.removeEventListener('drop', end, true);
  };
  window.addEventListener('dragend', end, true);
  window.addEventListener('drop', end, true);
}

const carriesNotes = (e) => Array.from(e.dataTransfer?.types || []).includes(TYPE);

/** Spread the returned props on a drop target. onDrop receives the dragged note ids. */
export function useNoteDrop(onDrop) {
  const [over, setOver] = useState(false);
  const depth = useRef(0);
  const reset = () => {
    depth.current = 0;
    setOver(false);
  };
  const onDragEnter = useCallback((e) => {
    if (!carriesNotes(e)) return;
    e.preventDefault();
    depth.current += 1;
    setOver(true);
  }, []);
  const onDragOver = useCallback((e) => {
    if (!carriesNotes(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }, []);
  const onDragLeave = useCallback((e) => {
    if (!carriesNotes(e)) return;
    depth.current -= 1;
    if (depth.current <= 0) reset();
  }, []);
  const handleDrop = useCallback(
    (e) => {
      if (!carriesNotes(e)) return;
      e.preventDefault();
      reset();
      try {
        const ids = JSON.parse(e.dataTransfer.getData(TYPE));
        if (Array.isArray(ids) && ids.length) onDrop(ids);
      } catch {
        // Not ours.
      }
    },
    [onDrop]
  );
  return { over, dropProps: { onDragEnter, onDragOver, onDragLeave, onDrop: handleDrop } };
}

/** Drop target that files dropped notes into a folder (null = Unfiled), with undo. */
export function useFolderDrop(folderId, label) {
  const { notes, updateNote } = useNotes();
  const toast = useToast();
  const move = useCallback(
    (ids) => {
      const moving = notes.filter((n) => ids.includes(n.id) && (n.folderId || null) !== (folderId || null));
      if (!moving.length) return;
      const before = moving.map((n) => [n.id, n.folderId || null]);
      moving.forEach((n) => updateNote(n.id, { folderId }));
      const k = moving.length;
      toast.push(`Moved ${k} ${k === 1 ? 'note' : 'notes'} to ${label}`, {
        action: { label: 'Undo', onClick: () => before.forEach(([id, prev]) => updateNote(id, { folderId: prev })) },
      });
    },
    [notes, updateNote, folderId, label, toast]
  );
  return useNoteDrop(move);
}
