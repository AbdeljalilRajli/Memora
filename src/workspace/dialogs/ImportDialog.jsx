import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Loader2, Upload, X } from 'lucide-react';
import { useNotes } from '../../notes/NotesProvider';
import { useToast } from '../../ui/ToastProvider';
import { Dialog } from '../../ui/primitives';
import { IMPORT_ACCEPT, parseImportFiles } from '../../notes/importNotes';
import { folderDot } from '../lib';

/** Import Markdown, text, HTML or Evernote files as notes. state: null (closed) or { folderId } */
export function ImportDialog({ state, onClose }) {
  const open = Boolean(state);
  const { folders, createNote, setActiveId } = useNotes();
  const toast = useToast();
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [parsed, setParsed] = useState(null); // { notes, skipped }
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [folderId, setFolderId] = useState('');

  useEffect(() => {
    if (open) {
      setParsed(null);
      setBusy(false);
      setFolderId(state?.folderId || '');
    }
  }, [open, state]);

  const read = async (files) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const result = await parseImportFiles(files);
      setParsed((prev) =>
        prev ? { notes: [...prev.notes, ...result.notes], skipped: [...prev.skipped, ...result.skipped] } : result
      );
    } finally {
      setBusy(false);
    }
  };

  const remove = (i) => setParsed((p) => ({ ...p, notes: p.notes.filter((_, j) => j !== i) }));

  const run = () => {
    if (!parsed?.notes.length) return;
    const now = Date.now();
    // Oldest first, so the list keeps the order of the files.
    [...parsed.notes].reverse().forEach((n, i) => {
      const at = new Date(now - (parsed.notes.length - i) * 1000).toISOString();
      createNote({
        title: n.title,
        content: n.content,
        tags: n.tags || [],
        folderId: folderId || null,
        createdAt: n.created && !Number.isNaN(Date.parse(n.created)) ? new Date(n.created).toISOString() : at,
        updatedAt: at,
      });
    });
    setActiveId(null);
    const count = parsed.notes.length;
    toast.push(`Imported ${count} ${count === 1 ? 'note' : 'notes'}`);
    onClose();
    navigate(folderId ? `/app/folder/${folderId}` : '/app/notes');
  };

  const count = parsed?.notes.length || 0;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      wide
      title="Import notes"
      description="Bring notes in from Markdown (Notion, Obsidian, Bear), plain text, HTML or an Evernote export (.enex). Pictures that only exist on your computer are left out."
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" onClick={run} disabled={!count || busy}>
            {count ? `Import ${count} ${count === 1 ? 'note' : 'notes'}` : 'Import'}
          </button>
        </>
      }
    >
      <div className="import">
        <button
          type="button"
          className={over ? 'import__drop is-over' : 'import__drop'}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            read(e.dataTransfer.files);
          }}
        >
          {busy ? <Loader2 size={20} strokeWidth={1.75} className="spin" /> : <Upload size={20} strokeWidth={1.5} />}
          <span className="import__drop-title">{busy ? 'Reading files' : 'Drop files here, or choose them'}</span>
          <span className="import__drop-hint mono">.md · .txt · .html · .enex, up to 5 MB each</span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={IMPORT_ACCEPT}
          multiple
          hidden
          onChange={(e) => {
            read(e.target.files);
            e.target.value = '';
          }}
        />

        {count ? (
          <>
            <ul className="import__list" aria-label="Notes to import">
              {parsed.notes.map((n, i) => (
                <li key={`${n.source}-${i}`} className="import__item">
                  <FileText size={16} strokeWidth={1.5} />
                  <span className="import__name">{n.title}</span>
                  {n.tags?.length ? <span className="import__tags mono">{n.tags.map((t) => `#${t}`).join(' ')}</span> : null}
                  <button type="button" className="icon-btn icon-btn--sm" onClick={() => remove(i)} aria-label={`Leave out ${n.title}`}>
                    <X size={14} strokeWidth={1.75} />
                  </button>
                </li>
              ))}
            </ul>
            <label className="import__folder">
              <span>Put them in</span>
              <span className="import__select">
                {folderId ? (
                  <span className="dot" style={{ background: folderDot(folders.find((f) => f.id === folderId)?.color) }} />
                ) : null}
                <select className="input input--sm" value={folderId} onChange={(e) => setFolderId(e.target.value)}>
                  <option value="">Unfiled</option>
                  {folders.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </span>
            </label>
          </>
        ) : null}

        {parsed?.skipped.length ? (
          <ul className="import__skipped" role="status">
            {parsed.skipped.map((s) => (
              <li key={s}>Left out: {s}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </Dialog>
  );
}
