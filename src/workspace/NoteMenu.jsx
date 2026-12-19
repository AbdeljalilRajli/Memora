import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  FileCode2,
  FileDown,
  FileText,
  FolderInput,
  FolderPlus,
  Inbox,
  Link2,
  Printer,
  Star,
  StarOff,
  Trash2,
} from 'lucide-react';
import { useNotes } from '../notes/NotesProvider';
import { useToast } from '../ui/ToastProvider';
import { Menu, MenuItem, MenuLabel, MenuSeparator } from '../ui/primitives';
import { exportHtml, exportMarkdown, exportPdfViaPrint, exportTxt } from '../utils/noteExport';
import { useWorkspaceUI } from './Workspace';
import { NOTE_COLORS, displayTitle, folderDot } from './lib';

export function useTrashWithUndo() {
  const { trashNote, restoreNote } = useNotes();
  const toast = useToast();
  return (note) => {
    trashNote(note.id);
    toast.push(`“${displayTitle(note)}” moved to trash`, {
      action: { label: 'Undo', onClick: () => restoreNote(note.id) },
    });
  };
}

export function NoteMenu({ note, anchor, open, onClose, onTrashed }) {
  const { folders, updateNote, togglePin } = useNotes();
  const ui = useWorkspaceUI();
  const toast = useToast();
  const trash = useTrashWithUndo();
  const [page, setPage] = useState('root');

  const close = () => {
    setPage('root');
    onClose();
  };

  if (!note) return null;
  const title = displayTitle(note);

  return (
    <Menu anchor={anchor} open={open} onClose={close} width={244} align="end">
      {page === 'root' ? (
        <>
          <MenuItem icon={note.pinned ? StarOff : Star} onSelect={() => togglePin(note.id)}>
            {note.pinned ? 'Remove star' : 'Star'}
          </MenuItem>
          <MenuItem icon={FolderInput} data-keep-open onSelect={() => setPage('move')} meta="›">
            Move to folder
          </MenuItem>
          <MenuItem icon={Link2} onSelect={() => ui.openShare(note.id)}>
            Share link
          </MenuItem>
          <MenuItem icon={Download} data-keep-open onSelect={() => setPage('export')} meta="›">
            Export
          </MenuItem>
          <MenuSeparator />
          <MenuLabel>Colour</MenuLabel>
          <div className="swatches" role="group" aria-label="Note colour">
            {NOTE_COLORS.map((c) => {
              const active = (note.colorId || 'cream') === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  className={active ? 'swatch is-active' : 'swatch'}
                  style={{ '--tint': c.tint || 'var(--card)' }}
                  aria-label={c.label}
                  aria-pressed={active}
                  title={c.label}
                  onClick={() => updateNote(note.id, { colorId: c.id })}
                >
                  {active ? <Check size={12} strokeWidth={2} /> : null}
                </button>
              );
            })}
          </div>
          <MenuSeparator />
          <MenuItem
            icon={Trash2}
            danger
            onSelect={() => {
              trash(note);
              onTrashed?.();
            }}
          >
            Move to trash
          </MenuItem>
        </>
      ) : null}

      {page === 'move' ? (
        <>
          <MenuItem icon={ArrowLeft} data-keep-open onSelect={() => setPage('root')}>
            Back
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            icon={Inbox}
            meta={!note.folderId ? <Check size={14} strokeWidth={2} /> : null}
            onSelect={() => {
              updateNote(note.id, { folderId: null });
              toast.push(`Moved to Unfiled`);
            }}
          >
            Unfiled
          </MenuItem>
          {folders.map((f) => (
            <button
              key={f.id}
              type="button"
              role="menuitem"
              className="menu__item"
              onClick={() => {
                updateNote(note.id, { folderId: f.id });
                toast.push(`Moved to ${f.name}`);
              }}
            >
              <span className="menu__dotbox">
                <span className="dot" style={{ background: folderDot(f.color) }} />
              </span>
              <span>{f.name}</span>
              {note.folderId === f.id ? (
                <span className="menu__meta">
                  <Check size={14} strokeWidth={2} />
                </span>
              ) : null}
            </button>
          ))}
          <MenuSeparator />
          <MenuItem icon={FolderPlus} onSelect={() => ui.openFolderDialog({ assignNoteId: note.id })}>
            New folder
          </MenuItem>
        </>
      ) : null}

      {page === 'export' ? (
        <>
          <MenuItem icon={ArrowLeft} data-keep-open onSelect={() => setPage('root')}>
            Back
          </MenuItem>
          <MenuSeparator />
          <MenuItem icon={FileDown} onSelect={() => exportMarkdown({ title, editorHtml: note.content })}>
            Markdown
          </MenuItem>
          <MenuItem icon={FileCode2} onSelect={() => exportHtml({ title, editorHtml: note.content })}>
            HTML
          </MenuItem>
          <MenuItem icon={FileText} onSelect={() => exportTxt({ title, editorContent: note.content })}>
            Plain text
          </MenuItem>
          <MenuItem icon={Printer} onSelect={() => exportPdfViaPrint({ title, editorHtml: note.content })}>
            PDF or print
          </MenuItem>
        </>
      ) : null}
    </Menu>
  );
}
