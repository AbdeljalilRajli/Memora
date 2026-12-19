import React, { useEffect, useMemo, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { ArrowDownUp, CheckSquare, FileText, FileUp, LayoutTemplate, FolderInput, Inbox, LayoutGrid, List, MoreHorizontal, Pencil, Plus, Search, Star, Trash2, X } from 'lucide-react';
import { useNotes } from '../../notes/NotesProvider';
import { Menu, MenuItem, MenuSeparator, useMenu } from '../../ui/primitives';
import { useToast } from '../../ui/ToastProvider';
import { useWorkspaceUI } from '../Workspace';
import { NoteCard, NoteRow } from '../NoteCard';
import { folderDot } from '../lib';
import { tagColor } from '../tags';
import { Empty, PageHeader, Skeleton } from './common';

const SORTS = [
  { id: 'updated', label: 'Last edited' },
  { id: 'created', label: 'Date created' },
  { id: 'title', label: 'Title' },
];

const VIEW_KEY = 'memora.view';
const SORT_KEY = 'memora.sort';

function sortNotes(list, sort) {
  const copy = [...list];
  if (sort === 'title') copy.sort((a, b) => (a.title || 'Untitled').localeCompare(b.title || 'Untitled'));
  else if (sort === 'created') copy.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  else copy.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  // Starred notes first within any sort.
  copy.sort((a, b) => Number(b.pinned) - Number(a.pinned));
  return copy;
}

export function NotesView({ kind }) {
  const { folderId, tag: tagParam } = useParams();
  const tag = kind === 'tag' ? tagParam || '' : null;
  const { notes, folders, loaded } = useNotes();
  const ui = useWorkspaceUI();
  const sortMenu = useMenu();
  const folderMenu = useMenu();
  const [view, setView] = useState(() => window.localStorage.getItem(VIEW_KEY) || 'grid');
  const [sort, setSort] = useState(() => window.localStorage.getItem(SORT_KEY) || 'updated');
  const [filter, setFilter] = useState('');
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState(() => new Set());

  useEffect(() => window.localStorage.setItem(VIEW_KEY, view), [view]);
  useEffect(() => window.localStorage.setItem(SORT_KEY, sort), [sort]);
  useEffect(() => {
    setFilter('');
    setSelecting(false);
    setSelected(new Set());
  }, [kind, folderId, tag]);

  const folder = kind === 'folder' ? folders.find((f) => f.id === folderId) || null : null;

  const list = useMemo(() => {
    let l = notes.filter((n) => !n.isTrashed && !(n.isDraft && !n.title && !n.preview));
    if (kind === 'starred') l = l.filter((n) => n.pinned);
    if (kind === 'unfiled') l = l.filter((n) => !n.folderId);
    if (kind === 'folder') l = l.filter((n) => n.folderId === folderId);
    if (kind === 'tag') l = l.filter((n) => (n.tags || []).includes(tag));
    const q = filter.trim().toLowerCase();
    if (q) l = l.filter((n) => (n.searchText || '').includes(q));
    return sortNotes(l, sort);
  }, [notes, kind, folderId, tag, filter, sort]);

  if (kind === 'folder' && loaded && !folder) return <Navigate to="/app/notes" replace />;

  const title =
    kind === 'all'
      ? 'All notes'
      : kind === 'starred'
        ? 'Starred'
        : kind === 'unfiled'
          ? 'Unfiled'
          : kind === 'tag'
            ? `#${tag}`
            : folder?.name || 'Folder';
  const lead = folder ? (
    <span className="page__dot" style={{ background: folderDot(folder.color) }} />
  ) : tag ? (
    <span className="page__dot" style={{ background: tagColor(tag).dot }} />
  ) : null;
  const count = `${list.length} ${list.length === 1 ? 'note' : 'notes'}`;

  const here = kind === 'folder' ? { folderId } : kind === 'tag' ? { tags: [tag] } : {};
  const newHere = () => ui.newNote(here);

  const toggle = (id) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };
  const visibleSelected = list.filter((n) => selected.has(n.id));

  return (
    <div className="page">
      <PageHeader title={title} lead={lead} meta={loaded ? count : ' '}>
        <label className="filter">
          <Search size={14} strokeWidth={1.5} />
          <span className="sr-only">Filter notes</span>
          <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter" />
        </label>
        <button type="button" className="icon-btn" aria-label={`Sort: ${SORTS.find((s) => s.id === sort)?.label}`} {...sortMenu.triggerProps}>
          <ArrowDownUp size={16} strokeWidth={1.5} />
        </button>
        <Menu anchor={sortMenu.anchor} open={sortMenu.open} onClose={sortMenu.close} align="end">
          {SORTS.map((s) => (
            <MenuItem key={s.id} onSelect={() => setSort(s.id)} meta={sort === s.id ? '✓' : null}>
              {s.label}
            </MenuItem>
          ))}
        </Menu>
        <div className="seg" role="group" aria-label="Layout">
          <button type="button" className="icon-btn" aria-label="Grid" aria-pressed={view === 'grid'} onClick={() => setView('grid')}>
            <LayoutGrid size={16} strokeWidth={1.5} />
          </button>
          <button type="button" className="icon-btn" aria-label="List" aria-pressed={view === 'list'} onClick={() => setView('list')}>
            <List size={16} strokeWidth={1.5} />
          </button>
        </div>
        {folder ? (
          <>
            <button type="button" className="icon-btn" aria-label="Folder options" {...folderMenu.triggerProps}>
              <MoreHorizontal size={16} strokeWidth={1.5} />
            </button>
            <Menu anchor={folderMenu.anchor} open={folderMenu.open} onClose={folderMenu.close} align="end">
              <MenuItem icon={Pencil} onSelect={() => ui.openFolderDialog({ folder })}>
                Rename or recolour
              </MenuItem>
            </Menu>
          </>
        ) : null}
        {list.length ? (
          <button
            type="button"
            className="icon-btn"
            aria-label="Select notes"
            aria-pressed={selecting}
            title="Select notes"
            onClick={() => (selecting ? stopSelecting() : setSelecting(true))}
          >
            <CheckSquare size={16} strokeWidth={1.5} />
          </button>
        ) : null}
        <button
          type="button"
          className="icon-btn"
          aria-label="New from a template"
          title="New from a template"
          onClick={() => ui.openTemplates(kind === 'folder' ? { folderId } : {})}
        >
          <LayoutTemplate size={16} strokeWidth={1.5} />
        </button>
        {kind === 'all' || kind === 'folder' || kind === 'unfiled' ? (
          <button
            type="button"
            className="icon-btn"
            aria-label="Import notes"
            title="Import notes"
            onClick={() => ui.openImport(kind === 'folder' ? { folderId } : {})}
          >
            <FileUp size={16} strokeWidth={1.5} />
          </button>
        ) : null}
        <button type="button" className="btn btn--primary btn--sm" onClick={newHere}>
          <Plus size={16} strokeWidth={1.75} />
          New note
        </button>
      </PageHeader>

      <div className="page__body">
        {!loaded ? (
          <Skeleton />
        ) : list.length === 0 ? (
          filter ? (
            <Empty icon={Search} title="No matching notes">
              Nothing in {title} matches “{filter}”. Press Ctrl K to search every note.
            </Empty>
          ) : kind === 'starred' ? (
            <Empty icon={Star} title="No starred notes">
              Star the notes you open every day and they appear here and at the top of Home.
            </Empty>
          ) : kind === 'unfiled' ? (
            <Empty icon={Inbox} title="Everything is filed">
              Notes without a folder show up here.
            </Empty>
          ) : (
            <Empty
              icon={FileText}
              title={folder ? `${folder.name} is empty` : 'No notes yet'}
              action={
                <button type="button" className="btn btn--secondary" onClick={newHere}>
                  <Plus size={16} strokeWidth={1.75} />
                  New note
                </button>
              }
            >
              {folder ? 'Create a note here, or drag notes onto this folder in the sidebar.' : 'Your notes will appear here.'}
            </Empty>
          )
        ) : view === 'grid' ? (
          <div className="grid">
            {list.map((n) => (
              <NoteCard
                key={n.id}
                note={n}
                selecting={selecting}
                selected={selected.has(n.id)}
                onToggleSelect={() => toggle(n.id)}
                dragIds={selecting && selected.has(n.id) ? [...selected] : undefined}
              />
            ))}
          </div>
        ) : (
          <div className="list">
            {list.map((n) => (
              <NoteRow
                key={n.id}
                note={n}
                selecting={selecting}
                selected={selected.has(n.id)}
                onToggleSelect={() => toggle(n.id)}
                dragIds={selecting && selected.has(n.id) ? [...selected] : undefined}
              />
            ))}
          </div>
        )}
      </div>

      {selecting ? (
        <BulkBar
          notes={visibleSelected}
          total={list.length}
          onSelectAll={() => setSelected(new Set(list.map((n) => n.id)))}
          onClear={() => setSelected(new Set())}
          onDone={stopSelecting}
        />
      ) : null}
    </div>
  );
}

function BulkBar({ notes, total, onSelectAll, onClear, onDone }) {
  const { folders, updateNote, trashNote, restoreNote } = useNotes();
  const toast = useToast();
  const moveMenu = useMenu();
  const n = notes.length;
  const allStarred = n > 0 && notes.every((x) => x.pinned);

  const star = () => {
    notes.forEach((x) => updateNote(x.id, { pinned: !allStarred }));
    toast.push(allStarred ? `Removed the star from ${n} ${n === 1 ? 'note' : 'notes'}` : `Starred ${n} ${n === 1 ? 'note' : 'notes'}`);
  };
  const move = (folderId, label) => {
    notes.forEach((x) => updateNote(x.id, { folderId }));
    toast.push(`Moved ${n} ${n === 1 ? 'note' : 'notes'} to ${label}`);
    onDone();
  };
  const trash = () => {
    const ids = notes.map((x) => x.id);
    ids.forEach((id) => trashNote(id));
    toast.push(`Moved ${n} ${n === 1 ? 'note' : 'notes'} to the trash`, {
      action: { label: 'Undo', onClick: () => ids.forEach((id) => restoreNote(id)) },
    });
    onDone();
  };

  return (
    <div className="bulk" role="toolbar" aria-label="Selected notes">
      <span className="bulk__count">
        {n ? `${n} selected` : 'Select notes'}
      </span>
      <button type="button" className="bulk__link" onClick={n === total ? onClear : onSelectAll}>
        {n === total ? 'Clear' : 'Select all'}
      </button>
      <span className="bulk__sep" />
      <button type="button" className="btn btn--ghost btn--sm" onClick={star} disabled={!n}>
        <Star size={14} strokeWidth={1.5} />
        {allStarred ? 'Unstar' : 'Star'}
      </button>
      <button type="button" className="btn btn--ghost btn--sm" disabled={!n} {...moveMenu.triggerProps}>
        <FolderInput size={14} strokeWidth={1.5} />
        Move
      </button>
      <Menu anchor={moveMenu.anchor} open={moveMenu.open} onClose={moveMenu.close} align="start">
        <MenuItem icon={Inbox} onSelect={() => move(null, 'Unfiled')}>
          Unfiled
        </MenuItem>
        {folders.length ? <MenuSeparator /> : null}
        {folders.map((f) => (
          <MenuItem
            key={f.id}
            icon={() => (
              <span className="menu__dotbox">
                <span className="dot" style={{ background: folderDot(f.color) }} />
              </span>
            )}
            onSelect={() => move(f.id, f.name)}
          >
            {f.name}
          </MenuItem>
        ))}
      </Menu>
      <button type="button" className="btn btn--ghost btn--sm bulk__danger" onClick={trash} disabled={!n}>
        <Trash2 size={14} strokeWidth={1.5} />
        Trash
      </button>
      <span className="bulk__sep" />
      <button type="button" className="icon-btn icon-btn--sm" aria-label="Stop selecting" onClick={onDone}>
        <X size={16} strokeWidth={1.5} />
      </button>
    </div>
  );
}
