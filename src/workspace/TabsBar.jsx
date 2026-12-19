import React, { useEffect, useState } from 'react';
import { Link, matchPath, useLocation, useNavigate } from 'react-router-dom';
import { Home, X } from 'lucide-react';
import { useNotes } from '../notes/NotesProvider';
import { displayTitle, folderDot, inlineTime, noteTint } from './lib';

const TABS_KEY = 'memora.tabs';
const MAX_TABS = 8;

function readTabs() {
  try {
    const list = JSON.parse(window.localStorage.getItem(TABS_KEY) || '[]');
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string').slice(0, MAX_TABS) : [];
  } catch {
    return [];
  }
}

// Notes you open stay as tabs, like a browser, so you can move between a few without searching again.
export function useNoteTabs() {
  const location = useLocation();
  const navigate = useNavigate();
  const { notes, loaded } = useNotes();
  const [tabs, setTabs] = useState(readTabs);
  const currentId = matchPath('/app/note/:noteId', location.pathname)?.params.noteId || null;

  useEffect(() => window.localStorage.setItem(TABS_KEY, JSON.stringify(tabs)), [tabs]);

  // Open a tab for the note on screen.
  useEffect(() => {
    if (!currentId) return;
    setTabs((prev) => {
      if (prev.includes(currentId)) return prev;
      const next = [...prev, currentId];
      while (next.length > MAX_TABS) next.splice(next.findIndex((id) => id !== currentId), 1);
      return next;
    });
  }, [currentId]);

  // Drop tabs whose note was deleted or trashed.
  useEffect(() => {
    if (!loaded) return;
    setTabs((prev) => {
      const next = prev.filter((id) => {
        const n = notes.find((x) => x.id === id);
        return n && !n.isTrashed && (id === currentId || n.title || n.preview);
      });
      return next.length === prev.length ? prev : next;
    });
  }, [notes, loaded, currentId]);

  const close = (id) => {
    setTabs((prev) => {
      const i = prev.indexOf(id);
      const next = prev.filter((x) => x !== id);
      if (id === currentId) {
        const neighbour = next[i] || next[i - 1];
        navigate(neighbour ? `/app/note/${neighbour}` : '/app');
      }
      return next;
    });
  };

  return { tabs, currentId, close };
}

export function TabsBar({ tabs, currentId, onClose }) {
  const { notes, folders } = useNotes();
  const location = useLocation();
  const items = tabs.map((id) => notes.find((n) => n.id === id)).filter(Boolean);
  if (!items.length) return null;

  return (
    <nav className="tabs" aria-label="Open notes">
      <Link to="/app" className={`tabs__home${location.pathname === '/app' ? ' is-active' : ''}`} aria-label="Home">
        <Home size={16} strokeWidth={1.5} />
      </Link>
      <div className="tabs__list">
        {items.map((n) => {
          const folder = n.folderId ? folders.find((f) => f.id === n.folderId) : null;
          const tint = noteTint(n.colorId);
          const active = n.id === currentId;
          return (
            <div key={n.id} className={`tab${active ? ' is-active' : ''}`}>
              <Link to={`/app/note/${n.id}`} className="tab__link" aria-current={active ? 'page' : undefined}>
                <span className="tab__swatch" style={tint ? { background: tint } : undefined} />
                <span className="tab__title">{displayTitle(n)}</span>
              </Link>
              <button type="button" className="tab__close" aria-label={`Close ${displayTitle(n)}`} onClick={() => onClose(n.id)}>
                <X size={12} strokeWidth={2} />
              </button>
              <div className="tab__preview" aria-hidden="true">
                <div className="tab__preview-title">{displayTitle(n)}</div>
                <div className="tab__preview-meta mono">
                  Edited {inlineTime(n.updatedAt)}
                  {folder ? (
                    <span className="tab__preview-folder">
                      <span className="dot" style={{ background: folderDot(folder.color) }} />
                      {folder.name}
                    </span>
                  ) : null}
                </div>
                <p className="tab__preview-body">{n.preview || 'Empty note'}</p>
              </div>
            </div>
          );
        })}
      </div>
    </nav>
  );
}
