import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  CornerDownLeft,
  FileText,
  FolderPlus,
  Hash,
  Home,
  LayoutTemplate,
  FileUp,
  Mic,
  Inbox,
  Maximize2,
  Moon,
  Plus,
  Search,
  Settings,
  Star,
  Sun,
  Trash2,
} from 'lucide-react';
import { useNotes } from '../notes/NotesProvider';
import { useTheme } from '../theme/ThemeProvider';
import { useWorkspaceUI } from './Workspace';
import { displayTitle, folderDot, matchSnippet, relativeTime, searchNotes } from './lib';
import { tagColor } from './tags';
import { TEMPLATES, fromTemplate } from './templates';

const SCOPES = [
  { id: 'all', label: 'All' },
  { id: 'notes', label: 'Notes' },
  { id: 'folders', label: 'Folders' },
  { id: 'tags', label: 'Tags' },
  { id: 'actions', label: 'Actions' },
];

function Highlight({ text, query }) {
  const q = query.trim();
  if (!q) return text;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

export function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const { notes, folders, allTags } = useNotes();
  const [scope, setScope] = useState('all');
  const { theme, toggleTheme } = useTheme();
  const ui = useWorkspaceUI();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setIndex(0);
      setScope('all');
    }
  }, [open]);

  // Take focus synchronously so keys typed right after the shortcut land in the input.
  useLayoutEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const live = useMemo(() => notes.filter((n) => !n.isTrashed && (n.title || n.preview)), [notes]);
  const folderById = useMemo(() => new Map(folders.map((f) => [f.id, f])), [folders]);

  const items = useMemo(() => {
    const raw = query.trim();
    // "#idea" (optionally followed by words) narrows notes to that tag.
    const tagMatch = raw.match(/^#([^\s#]+)\s*(.*)$/);
    const onlyTag = tagMatch && allTags.some((t) => t.name === tagMatch[1].toLowerCase()) ? tagMatch[1].toLowerCase() : null;
    const q = onlyTag ? tagMatch[2].trim() : raw.replace(/^#/, '');
    const pool = onlyTag ? live.filter((n) => (n.tags || []).includes(onlyTag)) : live;
    const noteItems = (q
      ? searchNotes(pool, q, scope === 'notes' ? 30 : 8)
      : [...pool]
          .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
          .slice(0, onlyTag || scope === 'notes' ? 30 : 6)
    ).map((n) => ({
      kind: 'note',
      id: `note-${n.id}`,
      group: onlyTag ? `Notes tagged #${onlyTag}` : q ? 'Notes' : 'Recent',
      note: n,
      run: () => ui.openNote(n.id),
    }));

    const folderItems = folders
      .filter((f) => (scope === 'folders' && !q) || (q && f.name.toLowerCase().includes(q.toLowerCase())))
      .slice(0, scope === 'folders' ? 50 : 4)
      .map((f) => ({
        kind: 'folder',
        id: `folder-${f.id}`,
        group: 'Folders',
        label: f.name,
        folder: f,
        run: () => navigate(`/app/folder/${f.id}`),
      }));

    const tagItems = onlyTag
      ? []
      : allTags
          .filter((t) => (scope === 'tags' && !q) || (q && t.name.includes(q.toLowerCase())))
          .slice(0, scope === 'tags' ? 50 : 4)
          .map((t) => ({
            kind: 'tag',
            id: `tag-${t.name}`,
            group: 'Tags',
            tag: t,
            run: () => navigate(`/app/tag/${encodeURIComponent(t.name)}`),
          }));

    const templateItems = TEMPLATES.filter(
      (t) => (scope === 'actions' && !q) || (q && `${t.name} template`.toLowerCase().includes(q.toLowerCase()))
    ).map((t) => ({
      kind: 'action',
      id: `tpl-${t.id}`,
      group: 'Templates',
      label: `New ${t.name.toLowerCase()}`,
      icon: LayoutTemplate,
      run: () => ui.newNote(fromTemplate(t)),
    }));

    const actions = [
      { id: 'new', label: q ? `New note titled “${q}”` : 'New note', icon: Plus, keys: ['Alt', 'N'], run: () => ui.newNote(q ? { title: q } : {}) },
      { id: 'home', label: 'Go to Home', icon: Home, run: () => navigate('/app') },
      { id: 'starred', label: 'Go to Starred', icon: Star, run: () => navigate('/app/starred') },
      { id: 'unfiled', label: 'Go to Unfiled', icon: Inbox, run: () => navigate('/app/unfiled') },
      { id: 'trash', label: 'Go to Trash', icon: Trash2, run: () => navigate('/app/trash') },
      { id: 'folder', label: 'New folder', icon: FolderPlus, run: () => ui.openFolderDialog({}) },
      { id: 'folders', label: 'Go to Folders', icon: FolderPlus, run: () => navigate('/app/folders') },
      { id: 'templates', label: 'Start from a template', icon: LayoutTemplate, run: () => ui.openTemplates() },
      { id: 'voice', label: 'Record a voice note', icon: Mic, run: () => ui.newVoiceNote() },
      { id: 'import', label: 'Import notes', icon: FileUp, run: () => ui.openImport() },
      { id: 'focus', label: ui.focusMode ? 'Exit focus mode' : 'Focus mode', icon: Maximize2, keys: ['mod', '\\'], run: ui.toggleFocusMode },
      { id: 'theme', label: theme === 'dark' ? 'Light theme' : 'Dark theme', icon: theme === 'dark' ? Sun : Moon, run: toggleTheme },
      { id: 'settings', label: 'Settings', icon: Settings, run: ui.openSettings },
    ]
      .filter((a) => !q || a.id === 'new' || a.label.toLowerCase().includes(q.toLowerCase()))
      // With a query, matching commands come before the "New note titled …" fallback.
      .sort((a, b) => (q ? Number(a.id === 'new') - Number(b.id === 'new') : 0))
      .map((a) => ({ ...a, kind: 'action', group: 'Actions', id: `action-${a.id}` }));

    if (scope === 'notes' || onlyTag) return noteItems;
    if (scope === 'folders') return folderItems;
    if (scope === 'tags') return tagItems;
    if (scope === 'actions') return [...templateItems, ...actions];
    return [...noteItems, ...folderItems, ...tagItems, ...templateItems, ...actions];
  }, [query, scope, live, allTags, folders, navigate, ui, theme, toggleTheme]);

  useEffect(() => setIndex(0), [query, scope]);

  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-index="${index}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [index]);

  if (!open) return null;

  const run = (item) => {
    onClose();
    item.run();
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIndex((i) => (i + 1) % Math.max(items.length, 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIndex((i) => (i - 1 + items.length) % Math.max(items.length, 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (items[index]) run(items[index]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'Tab') {
      // Tab and Shift+Tab move between scopes.
      e.preventDefault();
      const i = SCOPES.findIndex((x) => x.id === scope);
      setScope(SCOPES[(i + (e.shiftKey ? -1 : 1) + SCOPES.length) % SCOPES.length].id);
    }
  };

  let lastGroup = null;
  const activeId = items[index] ? `pal-${items[index].id}` : undefined;

  return createPortal(
    <div className="overlay overlay--palette" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Search and commands">
        <div className="palette__input">
          <Search size={18} strokeWidth={1.5} />
          <input
            ref={inputRef}
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search everything, or type # for a tag"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={activeId}
            aria-autocomplete="list"
          />
          <kbd className="kbd">Esc</kbd>
        </div>
        <div className="palette__scopes" role="tablist" aria-label="Search in">
          {SCOPES.map((x) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={scope === x.id}
              className={scope === x.id ? 'palette__scope is-on' : 'palette__scope'}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setScope(x.id)}
            >
              {x.label}
            </button>
          ))}
          <span className="palette__count mono">
            {live.length} {live.length === 1 ? 'note' : 'notes'} · {folders.length} {folders.length === 1 ? 'folder' : 'folders'}
          </span>
        </div>
        <div className="palette__list" id="palette-list" role="listbox" ref={listRef}>
          {!items.length || (query.trim() && scope === 'all' && !items.some((i) => i.kind === 'note')) ? (
            <p className="palette__none">{query.trim() ? `Nothing matches “${query.trim()}”` : 'Nothing here yet'}</p>
          ) : null}
          {items.map((item, i) => {
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            const active = i === index;
            const folder = item.note?.folderId ? folderById.get(item.note.folderId) : null;
            const snippet = item.kind === 'note' && query.trim() ? matchSnippet(item.note, query) : '';
            return (
              <React.Fragment key={item.id}>
                {header ? <div className="palette__group">{header}</div> : null}
                <div
                  id={`pal-${item.id}`}
                  role="option"
                  aria-selected={active}
                  data-index={i}
                  className={active ? 'palette__item is-active' : 'palette__item'}
                  onMouseMove={() => index !== i && setIndex(i)}
                  onClick={() => run(item)}
                >
                  {item.kind === 'note' ? (
                    <>
                      <FileText size={16} strokeWidth={1.5} className="palette__icon" />
                      <span className="palette__text">
                        <span className="palette__label">
                          <Highlight text={displayTitle(item.note)} query={query} />
                        </span>
                        {snippet && !displayTitle(item.note).toLowerCase().includes(query.trim().toLowerCase()) ? (
                          <span className="palette__snippet">
                            <Highlight text={snippet} query={query.trim().split(/\s+/)[0]} />
                          </span>
                        ) : null}
                      </span>
                      {item.note.tags?.length ? (
                        <span className="palette__tags">
                          {item.note.tags.slice(0, 2).map((t) => (
                            <span key={t} className="tagchip tagchip--sm" style={{ '--tab': tagColor(t).paper }}>
                              {t}
                            </span>
                          ))}
                        </span>
                      ) : null}
                      <span className="palette__meta mono">
                        {folder ? (
                          <>
                            <span className="dot" style={{ background: folderDot(folder.color) }} /> {folder.name}
                          </>
                        ) : (
                          relativeTime(item.note.updatedAt)
                        )}
                      </span>
                    </>
                  ) : item.kind === 'tag' ? (
                    <>
                      <Hash size={16} strokeWidth={2} className="palette__icon" style={{ color: tagColor(item.tag.name).dot }} />
                      <span className="palette__text">
                        <span className="palette__label">
                          <Highlight text={item.tag.name} query={query.replace(/^#/, '')} />
                        </span>
                      </span>
                      <span className="palette__meta mono">
                        {item.tag.count} {item.tag.count === 1 ? 'note' : 'notes'}
                      </span>
                    </>
                  ) : item.kind === 'folder' ? (
                    <>
                      <span className="palette__icon palette__dotbox">
                        <span className="dot" style={{ background: folderDot(item.folder.color) }} />
                      </span>
                      <span className="palette__text">
                        <span className="palette__label">
                          <Highlight text={item.label} query={query} />
                        </span>
                      </span>
                      <span className="palette__meta mono">Folder</span>
                    </>
                  ) : (
                    <>
                      <item.icon size={16} strokeWidth={1.5} className="palette__icon" />
                      <span className="palette__text">
                        <span className="palette__label">{item.label}</span>
                      </span>
                      {item.keys ? (
                        <span className="kbd-group">
                          {item.keys.map((k) => (
                            <kbd key={k} className="kbd">
                              {k === 'mod' ? (navigator.platform?.includes('Mac') ? '⌘' : 'Ctrl') : k}
                            </kbd>
                          ))}
                        </span>
                      ) : null}
                    </>
                  )}
                  {active ? <CornerDownLeft size={14} strokeWidth={1.5} className="palette__enter" /> : null}
                </div>
              </React.Fragment>
            );
          })}
        </div>
        <div className="palette__foot">
          <span>
            <kbd className="kbd">↑</kbd>
            <kbd className="kbd">↓</kbd> to move
          </span>
          <span>
            <kbd className="kbd">↵</kbd> to open
          </span>
          <span>
            <kbd className="kbd">Tab</kbd> to switch scope
          </span>
          <span>
            <kbd className="kbd">#</kbd> to search a tag
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
}
