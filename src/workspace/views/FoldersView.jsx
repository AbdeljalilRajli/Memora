import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownUp, Folder, FolderPlus, Inbox, LayoutGrid, List, Plus } from 'lucide-react';
import { useNotes } from '../../notes/NotesProvider';
import { Menu, MenuItem, useMenu } from '../../ui/primitives';
import { useWorkspaceUI } from '../Workspace';
import { DropFolder } from '../DropFolder';
import { useFolderDrop } from '../dnd';
import { displayTitle, folderDot, inlineTime } from '../lib';
import { Empty, PageHeader, Skeleton } from './common';

const VIEW_KEY = 'memora.foldersView';
const SORT_KEY = 'memora.foldersSort';
const SORTS = [
  { id: 'name', label: 'Name' },
  { id: 'recent', label: 'Last edited' },
  { id: 'size', label: 'Most notes' },
];

function FolderRow({ stat }) {
  const { folder, count, last, latest } = stat;
  const { over, dropProps } = useFolderDrop(folder.id, folder.name);
  return (
    <Link to={`/app/folder/${folder.id}`} className={`frow${over ? ' is-drop' : ''}`} {...dropProps}>
      <span className="frow__icon" style={{ '--c': folderDot(folder.color) }}>
        <Folder size={16} strokeWidth={1.75} />
      </span>
      <span className="frow__name">{folder.name}</span>
      <span className="frow__latest">{latest.map((n) => displayTitle(n)).join(' · ') || 'Empty'}</span>
      <span className="frow__meta mono">
        {count} {count === 1 ? 'note' : 'notes'}
      </span>
      <span className="frow__meta mono">{last ? inlineTime(new Date(last).toISOString()) : '—'}</span>
    </Link>
  );
}

function UnfiledTray({ count, view }) {
  const { over, dropProps } = useFolderDrop(null, 'Unfiled');
  return (
    <Link
      to="/app/unfiled"
      className={`${view === 'grid' ? 'tray' : 'frow frow--tray'}${over ? ' is-drop' : ''}`}
      {...dropProps}
    >
      <span className={view === 'grid' ? 'tray__icon' : 'frow__icon'}>
        <Inbox size={view === 'grid' ? 20 : 16} strokeWidth={1.5} />
      </span>
      <span className={view === 'grid' ? 'tray__name' : 'frow__name'}>Unfiled</span>
      {view === 'list' ? <span className="frow__latest">Notes not in a folder yet</span> : null}
      <span className={view === 'grid' ? 'tray__meta' : 'frow__meta mono'}>
        {count} {count === 1 ? 'note' : 'notes'}
      </span>
      {view === 'list' ? <span className="frow__meta" /> : null}
    </Link>
  );
}

export function FoldersView() {
  const { notes, folders, loaded } = useNotes();
  const ui = useWorkspaceUI();
  const sortMenu = useMenu();
  const [view, setView] = useState(() => window.localStorage.getItem(VIEW_KEY) || 'grid');
  const [sort, setSort] = useState(() => window.localStorage.getItem(SORT_KEY) || 'name');
  useEffect(() => window.localStorage.setItem(VIEW_KEY, view), [view]);
  useEffect(() => window.localStorage.setItem(SORT_KEY, sort), [sort]);

  const live = useMemo(() => notes.filter((n) => !n.isTrashed && !(n.isDraft && !n.title && !n.preview)), [notes]);
  const stats = useMemo(() => {
    const list = folders.map((f) => {
      const inside = live
        .filter((n) => n.folderId === f.id)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
      return {
        folder: f,
        count: inside.length,
        last: inside.length ? new Date(inside[0].updatedAt).getTime() : 0,
        latest: inside.slice(0, 3),
      };
    });
    if (sort === 'recent') list.sort((a, b) => b.last - a.last);
    else if (sort === 'size') list.sort((a, b) => b.count - a.count);
    else list.sort((a, b) => a.folder.name.localeCompare(b.folder.name, undefined, { sensitivity: 'base' }));
    return list;
  }, [folders, live, sort]);
  const unfiled = live.filter((n) => !n.folderId).length;

  return (
    <div className="page">
      <PageHeader title="Folders" meta={loaded ? `${folders.length} ${folders.length === 1 ? 'folder' : 'folders'}` : ' '}>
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
          <button type="button" className="icon-btn" aria-label="Folders" aria-pressed={view === 'grid'} onClick={() => setView('grid')}>
            <LayoutGrid size={16} strokeWidth={1.5} />
          </button>
          <button type="button" className="icon-btn" aria-label="List" aria-pressed={view === 'list'} onClick={() => setView('list')}>
            <List size={16} strokeWidth={1.5} />
          </button>
        </div>
        <button type="button" className="btn btn--primary btn--sm" onClick={() => ui.openFolderDialog({})}>
          <Plus size={16} strokeWidth={1.75} />
          New folder
        </button>
      </PageHeader>

      <div className="page__body">
        {!loaded ? (
          <Skeleton />
        ) : !folders.length ? (
          <Empty
            icon={FolderPlus}
            title="No folders yet"
            action={
              <button type="button" className="btn btn--secondary" onClick={() => ui.openFolderDialog({})}>
                <FolderPlus size={16} strokeWidth={1.5} />
                New folder
              </button>
            }
          >
            Create a folder, give it a colour, then drag notes onto it.
          </Empty>
        ) : view === 'grid' ? (
          <div className="folders folders--page">
            {stats.map(({ folder, count, last }) => (
              <DropFolder
                key={folder.id}
                folder={folder}
                count={count}
                to={`/app/folder/${folder.id}`}
                meta={last ? `Edited ${inlineTime(new Date(last).toISOString())}` : 'Empty'}
              />
            ))}
            <UnfiledTray count={unfiled} view="grid" />
          </div>
        ) : (
          <div className="flist">
            {stats.map((s) => (
              <FolderRow key={s.folder.id} stat={s} />
            ))}
            <UnfiledTray count={unfiled} view="list" />
          </div>
        )}
        {folders.length ? <p className="hint hint--center">Drag a note onto any folder to file it.</p> : null}
      </div>
    </div>
  );
}
