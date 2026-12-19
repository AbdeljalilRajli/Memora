import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  ChevronRight,
  Cloud,
  CloudOff,
  FileQuestion,
  Inbox,
  Link2,
  ListTree,
  Maximize2,
  History,
  Menu as MenuIcon,
  Minimize2,
  MoreHorizontal,
  RotateCcw,
  Share2,
  Star,
} from 'lucide-react';
import { SidebarToggle } from '../../ui/SidebarToggle';
import { useNotes } from '../../notes/NotesProvider';
import { useToast } from '../../ui/ToastProvider';
import { useMenu } from '../../ui/primitives';
import { NoteEditor } from '../../editor/NoteEditor';
import { useWorkspaceUI } from '../Workspace';
import { NoteMenu } from '../NoteMenu';
import { displayTitle, folderDot, fullDate, inlineTime, noteTint, relativeTime, wordCount } from '../lib';
import { linkedIds } from '../../editor/noteLink';
import { useAuth } from '../../auth/AuthProvider';
import { uploadMedia } from '../../notes/media';
import { Empty } from './common';
import { TagEditor } from '../TagEditor';
import { HistoryDialog } from '../dialogs/HistoryDialog';

function SaveStatus() {
  const { saveStatus, saveError, online } = useNotes();
  if (!online) {
    const pending = saveStatus !== 'saved';
    return (
      <span className="save" title="Your changes are kept on this device and sync when you reconnect">
        <CloudOff size={14} strokeWidth={1.5} /> {pending ? 'Offline, kept on this device' : 'Offline'}
      </span>
    );
  }
  if (saveStatus === 'error') {
    return (
      <span className="save is-error" title={saveError || ''}>
        <AlertCircle size={14} strokeWidth={1.5} /> Not saved, retrying
      </span>
    );
  }
  if (saveStatus === 'saving' || saveStatus === 'dirty') {
    return (
      <span className="save">
        <Cloud size={14} strokeWidth={1.5} /> Saving
      </span>
    );
  }
  return (
    <span className="save">
      <Check size={14} strokeWidth={1.5} /> Saved
    </span>
  );
}

function headingsOf(doc) {
  const out = [];
  (doc?.content || []).forEach((n) => {
    if (n.type === 'heading') {
      const text = (n.content || []).map((c) => c.text || '').join('').trim();
      if (text) out.push({ level: n.attrs?.level || 1, text });
    }
  });
  return out;
}

function Outline({ headings, onJump }) {
  return (
    <nav className="outline" aria-label="Outline">
      <p className="outline__label">Outline</p>
      {headings.length ? (
        <ol>
          {headings.map((h, i) => (
            <li key={`${i}-${h.text}`} className={`outline__l${h.level}`}>
              <button type="button" onClick={() => onJump(i)}>
                {h.text}
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="outline__empty">Add headings with / or # and they show up here</p>
      )}
    </nav>
  );
}

function TitleInput({ value, onChange, onEnter, readOnly, autoFocus }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      className="ed__title"
      value={value}
      rows={1}
      placeholder="Untitled"
      aria-label="Title"
      readOnly={readOnly}
      autoFocus={autoFocus}
      maxLength={200}
      onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          onEnter();
        }
      }}
    />
  );
}

export function EditorView() {
  const { noteId } = useParams();
  const navigate = useNavigate();
  const ui = useWorkspaceUI();
  const toast = useToast();
  const { notes, folders, loaded, updateNote, updateNoteContent, togglePin, restoreNote, deleteNote, setActiveId, createNote } = useNotes();
  const note = notes.find((n) => n.id === noteId) || null;
  const folder = note?.folderId ? folders.find((f) => f.id === note.folderId) : null;
  const menu = useMenu();
  const editorRef = useRef(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  // Bumped after a restore, so the editor remounts with the restored text.
  const [rev, setRev] = useState(0);
  const [outlineOpen, setOutlineOpen] = useState(() => window.localStorage.getItem('memora.outline') !== '0');
  const [doc, setDoc] = useState(note?.content || null);

  useEffect(() => {
    window.localStorage.setItem('memora.outline', outlineOpen ? '1' : '0');
  }, [outlineOpen]);

  useEffect(() => {
    if (noteId) setActiveId(noteId);
  }, [noteId, setActiveId]);

  useEffect(() => {
    document.title = note ? `${displayTitle(note)} · Memora` : 'Memora';
  }, [note?.title]); // eslint-disable-line react-hooks/exhaustive-deps

  // Discard a brand-new note that was left completely empty.
  const noteRef = useRef(note);
  noteRef.current = note;
  const notesRef = useRef(notes);
  notesRef.current = notes;
  // Runs after leaving the note, not on the remount React does in development, so a fresh note is never lost.
  useEffect(() => {
    const id = noteId;
    return () => {
      window.setTimeout(() => {
        if (window.location.pathname.endsWith(`/note/${id}`)) return;
        const n = notesRef.current.find((x) => x.id === id);
        if (n && n.isDraft && !(n.title || '').trim() && !(n.preview || '').trim()) deleteNote(n.id).catch(() => {});
      }, 0);
    };
  }, [noteId]); // eslint-disable-line react-hooks/exhaustive-deps

  // [[ links: the editor asks for the current notes through refs, so it never needs to remount.
  const { user } = useAuth();
  const location = useLocation();
  const userId = user?.id;
  const media = useMemo(() => (userId ? { upload: (file) => uploadMedia(file, userId) } : null), [userId]);
  // "Voice note" opens a new note with { record: true }; start once, then clear it so a reload does not record again.
  const recordFor = useRef(null);
  if (location.state?.record && noteId) recordFor.current = noteId;
  const autoRecord = recordFor.current === noteId;
  useEffect(() => {
    if (location.state?.record) navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate]);

  const linkSource = useMemo(
    () => ({
      getNotes: () => notesRef.current,
      currentId: () => noteRef.current?.id,
      createNote: (title) => {
        const id = createNote({ title, folderId: noteRef.current?.folderId || null });
        setActiveId(noteRef.current?.id);
        return id;
      },
    }),
    [createNote, setActiveId]
  );

  const backlinks = useMemo(
    () =>
      noteId
        ? notes
            .filter((n) => !n.isTrashed && n.id !== noteId && linkedIds(n.content).has(noteId))
            .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        : [],
    [notes, noteId]
  );

  const onChange = useCallback(
    (json) => {
      updateNoteContent(noteId, json);
      setDoc(json);
    },
    [noteId, updateNoteContent]
  );

  // Enter in the title before the editor has loaded focuses the body as soon as it is ready.
  const pendingFocus = useRef(false);
  const focusBody = useCallback(() => {
    const ed = editorRef.current;
    if (ed && !ed.isDestroyed) ed.commands.focus('start');
    else pendingFocus.current = true;
  }, []);

  const onReady = useCallback((ed) => {
    editorRef.current = ed;
    if (pendingFocus.current) {
      pendingFocus.current = false;
      ed.commands.focus('start');
      return;
    }
    setDoc(ed.getJSON());
    if (noteRef.current?.isDraft && (noteRef.current.title || '').trim()) ed.commands.focus('end');
  }, []);

  const headings = useMemo(() => headingsOf(doc), [doc]);
  const words = useMemo(() => wordCount(doc || note?.content), [doc, note?.content]);

  const jumpTo = (i) => {
    const el = editorRef.current?.view?.dom?.querySelectorAll('h1, h2, h3')?.[i];
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (!note) {
    if (!loaded) return <div className="page" />;
    return (
      <div className="page">
        <div className="page__body">
          <Empty
            icon={FileQuestion}
            title="This note does not exist"
            action={
              <Link to="/app" className="btn btn--secondary">
                Back to Home
              </Link>
            }
          >
            It may have been deleted forever, or the link is wrong.
          </Empty>
        </div>
      </div>
    );
  }

  const trashed = note.isTrashed;

  return (
    <div className={`note${outlineOpen && !trashed ? ' has-outline' : ''}`}>
      <header className="note__bar">
        <button type="button" className="sbtoggle page__menu" onClick={ui.openMobileNav} aria-label="Open menu">
          <MenuIcon size={18} strokeWidth={1.5} />
        </button>
        {ui.focusMode ? (
          <SidebarToggle collapsed className="page__unfocus" onClick={ui.toggleFocusMode} label="Show sidebar" />
        ) : null}
        <nav className="crumbs" aria-label="Breadcrumb">
          {folder ? (
            <Link to={`/app/folder/${folder.id}`} className="crumbs__link">
              <span className="dot" style={{ background: folderDot(folder.color) }} />
              {folder.name}
            </Link>
          ) : (
            <Link to="/app/unfiled" className="crumbs__link">
              <Inbox size={14} strokeWidth={1.5} />
              Unfiled
            </Link>
          )}
          <ChevronRight size={14} strokeWidth={1.5} className="crumbs__sep" />
          <span className="crumbs__current">{displayTitle(note)}</span>
        </nav>
        <div className="note__actions">
          {!trashed ? <SaveStatus /> : null}
          <button
            type="button"
            className="icon-btn"
            aria-label={note.pinned ? 'Remove star' : 'Star'}
            aria-pressed={note.pinned}
            onClick={() => togglePin(note.id)}
          >
            <Star size={16} strokeWidth={1.5} className={note.pinned ? 'is-starred' : ''} />
          </button>
          {!trashed ? (
            <button type="button" className="icon-btn" aria-label="Version history" title="Version history" onClick={() => setHistoryOpen(true)}>
              <History size={16} strokeWidth={1.5} />
            </button>
          ) : null}
          <button
            type="button"
            className="icon-btn note__outline-toggle"
            aria-label="Outline"
            aria-pressed={outlineOpen}
            onClick={() => setOutlineOpen((v) => !v)}
          >
            <ListTree size={16} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={ui.focusMode ? 'Exit focus mode' : 'Focus mode'}
            aria-pressed={ui.focusMode}
            onClick={ui.toggleFocusMode}
          >
            {ui.focusMode ? <Minimize2 size={16} strokeWidth={1.5} /> : <Maximize2 size={16} strokeWidth={1.5} />}
          </button>
          {!trashed ? (
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => ui.openShare(note.id)}>
              <Share2 size={14} strokeWidth={1.5} />
              Share
            </button>
          ) : null}
          <button type="button" className="icon-btn" aria-label="Note options" {...menu.triggerProps}>
            <MoreHorizontal size={16} strokeWidth={1.5} />
          </button>
          <NoteMenu note={note} anchor={menu.anchor} open={menu.open} onClose={menu.close} onTrashed={() => navigate('/app')} />
          <HistoryDialog note={note} open={historyOpen} onClose={() => setHistoryOpen(false)} onRestored={() => setRev((r) => r + 1)} />
        </div>
      </header>

      {trashed ? (
        <div className="banner banner--inline">
          This note is in the trash
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => {
              restoreNote(note.id);
              toast.push('Note restored');
            }}
          >
            <RotateCcw size={14} strokeWidth={1.5} /> Restore
          </button>
        </div>
      ) : null}

      <div className="note__scroll">
        <div className="note__layout">
          <article className="note__page" style={noteTint(note.colorId) ? { '--tint': noteTint(note.colorId) } : undefined}>
            <TitleInput
              value={note.title}
              readOnly={trashed}
              autoFocus={note.isDraft && !note.title && !note.preview}
              onChange={(title) => updateNote(note.id, { title })}
              onEnter={focusBody}
            />
            <div className="rule rule--title" />
            <p className="note__meta mono" title={`Created ${fullDate(note.createdAt)}`}>
              Edited {inlineTime(note.updatedAt)} · {words} {words === 1 ? 'word' : 'words'}
            </p>
            <TagEditor note={note} readOnly={trashed} />
            <NoteEditor
              key={`${note.id}:${rev}`}
              initialContent={note.content}
              onChange={onChange}
              onReady={onReady}
              editable={!trashed}
              linkSource={linkSource}
              media={trashed ? null : media}
              autoRecord={autoRecord}
            />
            {backlinks.length ? (
              <section className="backlinks" aria-label="Linked from">
                <h2 className="backlinks__title">
                  <Link2 size={14} strokeWidth={1.75} />
                  Linked from {backlinks.length} {backlinks.length === 1 ? 'note' : 'notes'}
                </h2>
                <ul>
                  {backlinks.map((b) => (
                    <li key={b.id}>
                      <Link to={`/app/note/${b.id}`} className="backlinks__item">
                        <span className="backlinks__swatch" style={{ background: noteTint(b.colorId) || 'var(--card)' }} />
                        <span className="backlinks__name">{displayTitle(b)}</span>
                        <span className="backlinks__meta mono">{relativeTime(b.updatedAt)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </article>
          {outlineOpen && !trashed ? <Outline headings={headings} onJump={jumpTo} /> : null}
        </div>
      </div>
    </div>
  );
}
