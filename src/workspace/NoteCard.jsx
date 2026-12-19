import React from 'react';
import { Check, CheckSquare, FileText, MoreHorizontal, Square } from 'lucide-react';
import { useNotes } from '../notes/NotesProvider';
import { useMenu } from '../ui/primitives';
import { useWorkspaceUI } from './Workspace';
import { NoteMenu } from './NoteMenu';
import { displayTitle, firstTasks, folderDot, noteTint, relativeTime, wordCount } from './lib';
import { tagColor } from './tags';
import { startNoteDrag } from './dnd';

// Coloured index tabs sticking out of the right edge of the paper, one per tag.
function TagTabs({ tags }) {
  if (!tags?.length) return null;
  const shown = tags.slice(0, 3);
  return (
    <span className="card__tabs" aria-label={`Tags: ${tags.join(', ')}`}>
      {shown.map((t) => (
        <span key={t} className="card__tab" style={{ '--tab': tagColor(t).paper }} title={`#${t}`}>
          {t}
        </span>
      ))}
      {tags.length > shown.length ? <span className="card__tab card__tab--more">+{tags.length - shown.length}</span> : null}
    </span>
  );
}

function useFolder(note) {
  const { folders } = useNotes();
  return note.folderId ? folders.find((f) => f.id === note.folderId) || null : null;
}

function SelectBox({ selected, onToggle, className }) {
  return (
    <button
      type="button"
      className={`${className}${selected ? ' is-selected' : ''}`}
      role="checkbox"
      aria-checked={selected}
      aria-label={selected ? 'Deselect note' : 'Select note'}
      onClick={(e) => {
        e.stopPropagation();
        onToggle(e);
      }}
    >
      {selected ? <Check size={12} strokeWidth={2.5} /> : null}
    </button>
  );
}

// A note drawn as a sheet of paper: folded corner, a coral bookmark when starred.
export function NoteCard({ note, selecting = false, selected = false, onToggleSelect, dragIds }) {
  const ui = useWorkspaceUI();
  const menu = useMenu();
  const folder = useFolder(note);
  const tint = noteTint(note.colorId);
  const tasks = firstTasks(note.content);
  const excerpt = (note.preview || '').trim();
  const open = (e) => (selecting ? onToggleSelect?.(e) : ui.openNote(note.id));

  return (
    <article
      className={`card${tint ? ' is-tinted' : ''}${selected ? ' is-selected' : ''}${selecting ? ' is-selecting' : ''}${note.tags?.length ? ' has-tabs' : ''}`}
      style={tint ? { '--tint': tint } : undefined}
      draggable
      onDragStart={(e) => startNoteDrag(e, dragIds || [note.id])}
    >
      <div className="card__paper">
        <button
          type="button"
          className="card__hit"
          onClick={open}
          aria-label={selecting ? `Select ${displayTitle(note)}` : `Open ${displayTitle(note)}`}
        />
        <h3 className="card__title">{displayTitle(note)}</h3>
        {tasks.length ? (
          <ul className="card__tasks">
            {tasks.map((t, i) => (
              <li key={i} className={t.done ? 'is-done' : ''}>
                {t.done ? <CheckSquare size={14} strokeWidth={1.5} /> : <Square size={14} strokeWidth={1.5} />}
                <span>{t.text}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={excerpt ? 'card__excerpt' : 'card__excerpt muted'}>{excerpt || 'Empty note'}</p>
        )}
        <footer className="card__meta">
          {folder ? (
            <span className="card__folder">
              <span className="dot" style={{ background: folderDot(folder.color) }} />
              {folder.name}
            </span>
          ) : null}
          <span className="card__time">{relativeTime(note.updatedAt)}</span>
          {!selecting ? (
            <button type="button" className="icon-btn icon-btn--sm card__more" aria-label="Note options" {...menu.triggerProps}>
              <MoreHorizontal size={16} strokeWidth={1.5} />
            </button>
          ) : null}
        </footer>
      </div>
      <span className="card__fold" aria-hidden="true" />
      <TagTabs tags={note.tags} />
      {note.pinned ? <span className="card__ribbon" role="img" aria-label="Starred" /> : null}
      {selecting ? <SelectBox selected={selected} onToggle={onToggleSelect} className="card__check" /> : null}
      <NoteMenu note={note} anchor={menu.anchor} open={menu.open} onClose={menu.close} />
    </article>
  );
}

export function NoteRow({ note, selecting = false, selected = false, onToggleSelect, dragIds }) {
  const ui = useWorkspaceUI();
  const menu = useMenu();
  const folder = useFolder(note);
  const tint = noteTint(note.colorId);

  return (
    <div
      className={`row${selected ? ' is-selected' : ''}`}
      draggable
      onDragStart={(e) => startNoteDrag(e, dragIds || [note.id])}
    >
      <button
        type="button"
        className="row__hit"
        onClick={(e) => (selecting ? onToggleSelect?.(e) : ui.openNote(note.id))}
        aria-label={selecting ? `Select ${displayTitle(note)}` : `Open ${displayTitle(note)}`}
      />
      <span className="row__icon">
        {selecting ? (
          <SelectBox selected={selected} onToggle={onToggleSelect} className="row__check" />
        ) : tint ? (
          <span className="row__swatch" style={{ background: tint }} />
        ) : (
          <FileText size={16} strokeWidth={1.5} />
        )}
      </span>
      <span className="row__title">
        {displayTitle(note)}
        {note.pinned ? <span className="row__ribbon" role="img" aria-label="Starred" /> : null}
        {(note.tags || []).slice(0, 3).map((t) => (
          <span key={t} className="tagchip tagchip--sm" style={{ '--tab': tagColor(t).paper }}>
            {t}
          </span>
        ))}
      </span>
      <span className="row__folder">
        {folder ? (
          <>
            <span className="dot" style={{ background: folderDot(folder.color) }} />
            {folder.name}
          </>
        ) : (
          <span className="muted">Unfiled</span>
        )}
      </span>
      <span className="row__meta mono">{wordCount(note.content)} words</span>
      <span className="row__meta mono">{relativeTime(note.updatedAt)}</span>
      {!selecting ? (
        <button type="button" className="icon-btn icon-btn--sm row__more" aria-label="Note options" {...menu.triggerProps}>
          <MoreHorizontal size={16} strokeWidth={1.5} />
        </button>
      ) : (
        <span />
      )}
      <NoteMenu note={note} anchor={menu.anchor} open={menu.open} onClose={menu.close} />
    </div>
  );
}
