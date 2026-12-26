import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '../lib/supabaseClient';
import { readSnapshot, writeSnapshot } from './offlineCache';
import { mediaPathsIn, removeMedia } from './media';

const NotesContext = createContext(null);

const BASE_NOTE_COLUMNS = 'id, title, description, content, color, folder_id, starred, trashed_at, created_at, updated_at';
const NOTE_COLUMNS = `${BASE_NOTE_COLUMNS}, tags`;
const MAX_TAGS = 12;
const VERSION_EVERY_MS = 10 * 60 * 1000;

// Postgres "undefined column" / "undefined table": the latest migration has not been run yet.
const isMissingSchema = (error) => ['42703', '42P01', 'PGRST204', 'PGRST205'].includes(error?.code);

export function normalizeTag(raw) {
  return String(raw || '')
    .trim()
    .replace(/^#+/, '')
    .replace(/\s+/g, '-')
    .toLowerCase()
    .slice(0, 24);
}

export function normalizeTags(list) {
  const out = [];
  (Array.isArray(list) ? list : []).forEach((t) => {
    const tag = normalizeTag(t);
    if (tag && !out.includes(tag) && out.length < MAX_TAGS) out.push(tag);
  });
  return out;
}
const FOLDER_COLUMNS = 'id, name, color, pinned, sort_order, created_at, updated_at';
const LOAD_ERROR = 'Could not load your notes. Check your connection and reload the page';

const isNetworkError = (error) =>
  (typeof navigator !== 'undefined' && navigator.onLine === false) || /failed to fetch|networkerror|load failed|network request failed/i.test(String(error?.message || error || ''));
const MAX_TITLE = 200;

const HEX_RE = /^#[0-9a-f]{6}$/i;
const LEGACY_COLORS = { default: 'cream', mist: 'cream', graphite: 'cream', white: 'cream', sand: 'sun', peach: 'pink', lilac: 'lavender' };

// Matches the database check: a palette name or a #rrggbb custom colour.
function normalizeColor(raw) {
  const v = String(raw || '').trim().toLowerCase();
  if (!v) return 'cream';
  if (HEX_RE.test(v)) return v;
  if (LEGACY_COLORS[v]) return LEGACY_COLORS[v];
  return /^[a-z]{1,20}$/.test(v) ? v : 'cream';
}

function textOf(node) {
  if (!node) return '';
  if (Array.isArray(node)) return node.map(textOf).join(' ');
  if (node.type === 'text') return node.text || '';
  if (node.type === 'noteLink') return node.attrs?.title || '';
  return node.content ? node.content.map(textOf).join(' ') : '';
}

function previewOf(content) {
  return textOf(content).replace(/\s+/g, ' ').trim().slice(0, 120);
}

function searchTextOf(note) {
  return `${note.title || ''} ${(note.tags || []).map((t) => '#' + t).join(' ')} ${textOf(note.content)}`.replace(/\s+/g, ' ').trim().toLowerCase();
}

const EMPTY_DOC = { type: 'doc', content: [{ type: 'paragraph' }] };
const cloneDoc = (doc) => JSON.parse(JSON.stringify(doc));

function withDerived(note) {
  const preview = previewOf(note.content);
  return { ...note, preview, description: preview, searchText: searchTextOf(note) };
}

function fromDbNote(row) {
  return withDerived({
    id: row.id,
    title: row.title === 'Untitled' ? '' : row.title ?? '',
    content: row.content ?? cloneDoc(EMPTY_DOC),
    colorId: normalizeColor(row.color),
    folderId: row.folder_id ?? null,
    pinned: Boolean(row.starred),
    tags: normalizeTags(row.tags),
    isTrashed: Boolean(row.trashed_at),
    trashedAt: row.trashed_at ?? null,
    isDraft: false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
}

function fromDbFolder(row) {
  return {
    id: row.id,
    name: row.name ?? 'Untitled',
    color: row.color ?? 'blue',
    pinned: Boolean(row.pinned),
    sortOrder: row.sort_order ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function sortFolders(list) {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return String(a.name).localeCompare(String(b.name), undefined, { sensitivity: 'base' });
  });
}

// Older versions kept stars, trash and custom colours in this browser only.
// On first load they are merged into the notes and saved to the database, then removed here.
function takeLegacyLocalState(userId) {
  const keys = {
    pins: `listem.notes.pins.${userId}`,
    trash: `listem.notes.trash.${userId}`,
    colors: `listem.notes.customColors.${userId}`,
  };
  const read = (key) => {
    try {
      const parsed = JSON.parse(window.localStorage.getItem(key) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  };
  const state = { pins: read(keys.pins), trash: read(keys.trash), colors: read(keys.colors) };
  const clear = () => {
    Object.values(keys).forEach((k) => window.localStorage.removeItem(k));
    window.localStorage.removeItem(`listem.notes.active.${userId}`);
  };
  return { ...state, clear };
}

function toRow(note, userId, withTags = true) {
  const row = {
    id: note.id,
    user_id: userId,
    title: (note.title || '').trim().slice(0, MAX_TITLE) || 'Untitled',
    description: (note.preview || '').slice(0, 1000),
    content: note.content ?? cloneDoc(EMPTY_DOC),
    color: normalizeColor(note.colorId),
    folder_id: note.folderId || null,
    starred: Boolean(note.pinned),
    trashed_at: note.isTrashed ? note.trashedAt || new Date().toISOString() : null,
  };
  if (withTags) row.tags = normalizeTags(note.tags);
  return row;
}

export function NotesProvider({ userId, children }) {
  const [notes, setNotesState] = useState([]);
  const [folders, setFolders] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [saveStatus, setSaveStatus] = useState('saved');
  const [saveError, setSaveError] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  // True when the notes on screen came from this device's copy because the server could not be reached.
  const [fromCache, setFromCache] = useState(false);

  const notesRef = useRef([]);
  const dirtyRef = useRef(new Set());
  const revRef = useRef(new Map());
  const savingRef = useRef(null);
  // What the database supports; turned off if the latest migration has not been run.
  const schemaRef = useRef({ tags: true, versions: true });
  // Version history: the state each note had when it was loaded, and when we last snapshotted it.
  const baseRef = useRef(new Map());
  const snapRef = useRef(new Map());

  const setNotes = useCallback((next) => {
    notesRef.current = next;
    setNotesState(next);
  }, []);

  // A note is stored once it has a title or body text. Empty drafts stay in memory.
  const canPersist = useCallback((n) => Boolean(n && ((n.title || '').trim() || n.preview)), []);

  const hasPendingWork = useCallback(
    () => Array.from(dirtyRef.current).some((id) => canPersist(notesRef.current.find((n) => n.id === id))),
    [canPersist]
  );

  const markDirty = useCallback((ids) => {
    ids.forEach((id) => {
      dirtyRef.current.add(id);
      revRef.current.set(id, (revRef.current.get(id) || 0) + 1);
    });
    setSaveStatus('dirty');
  }, []);

  const patchNotes = useCallback(
    (ids, fn) => {
      const set = new Set(ids);
      setNotes(notesRef.current.map((n) => (set.has(n.id) ? fn(n) : n)));
      markDirty(ids);
    },
    [markDirty, setNotes]
  );

  // ---------------------------------------------------------------- saving

  // Version history: the first save of a session keeps the note as it was before,
  // then the current note is kept at most every ten minutes. Failures never block saving.
  const snapshotVersions = useCallback(
    (saved) => {
      if (!schemaRef.current.versions || !userId) return;
      const now = Date.now();
      const rows = [];
      saved.forEach((n) => {
        const last = snapRef.current.get(n.id);
        const base = baseRef.current.get(n.id);
        if (last === undefined && base) {
          rows.push({ note_id: n.id, user_id: userId, title: base.title.slice(0, MAX_TITLE), content: base.content });
          snapRef.current.set(n.id, now);
        } else if (last === undefined) {
          snapRef.current.set(n.id, now);
        } else if (now - last > VERSION_EVERY_MS) {
          rows.push({ note_id: n.id, user_id: userId, title: (n.title || '').slice(0, MAX_TITLE), content: n.content });
          snapRef.current.set(n.id, now);
        }
      });
      if (!rows.length) return;
      supabase
        .from('note_versions')
        .insert(rows)
        .then(({ error }) => {
          if (error && isMissingSchema(error)) schemaRef.current.versions = false;
          else if (error) console.error('Failed to save a version:', error);
        });
    },
    [userId]
  );

  const listVersions = useCallback(async (noteId) => {
    if (!schemaRef.current.versions) return { versions: [], unavailable: true };
    const { data, error } = await supabase
      .from('note_versions')
      .select('id, title, content, created_at')
      .eq('note_id', noteId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) {
      if (isMissingSchema(error)) {
        schemaRef.current.versions = false;
        return { versions: [], unavailable: true };
      }
      throw new Error('Could not load the history. Try again');
    }
    return { versions: data || [], unavailable: false };
  }, []);

  const runSave = useCallback(
    async (onlyIds) => {
      const ids = Array.from(dirtyRef.current).filter((id) => !onlyIds || onlyIds.includes(id));
      const byId = new Map(notesRef.current.map((n) => [n.id, n]));
      const batch = ids.map((id) => byId.get(id)).filter(canPersist);

      if (!batch.length) {
        setSaveStatus(hasPendingWork() ? 'dirty' : 'saved');
        return { savedIds: [] };
      }

      const revAtSend = new Map(batch.map((n) => [n.id, revRef.current.get(n.id)]));
      setSaveStatus('saving');
      const { data, error } = await supabase
        .from('notes')
        .upsert(batch.map((n) => toRow(n, userId, schemaRef.current.tags)), { onConflict: 'id' })
        .select('id');

      if (error) {
        console.error('Failed to save notes:', error);
        setSaveStatus('dirty');
        throw new Error('Could not save. Check your connection and try again');
      }

      const savedIds = (data || []).map((r) => r.id);
      snapshotVersions(batch.filter((n) => savedIds.includes(n.id)));
      savedIds.forEach((id) => {
        // Edits made while the request was in flight keep the note dirty.
        if (revRef.current.get(id) === revAtSend.get(id)) dirtyRef.current.delete(id);
      });
      const saved = new Set(savedIds);
      setNotes(notesRef.current.map((n) => (saved.has(n.id) && n.isDraft ? { ...n, isDraft: false } : n)));
      setSaveStatus(hasPendingWork() ? 'dirty' : 'saved');
      return { savedIds };
    },
    [canPersist, hasPendingWork, setNotes, snapshotVersions, userId]
  );

  // One save at a time; a call made during a save runs right after it.
  const flushSave = useCallback(
    async ({ onlyIds } = {}) => {
      if (!userId) throw new Error('Sign in to save notes');
      const previous = savingRef.current;
      const next = (async () => {
        if (previous) await previous.catch(() => {});
        return runSave(onlyIds);
      })();
      savingRef.current = next;
      try {
        return await next;
      } finally {
        if (savingRef.current === next) savingRef.current = null;
      }
    },
    [runSave, userId]
  );

  // Autosave shortly after the last change; failures retry with backoff.
  const retryDelay = useRef(2000);
  useEffect(() => {
    if (saveStatus !== 'dirty' || !online) return undefined;
    const timer = window.setTimeout(async () => {
      try {
        await flushSave();
        retryDelay.current = 2000;
        setSaveError(null);
      } catch (err) {
        // Offline: keep the changes queued and try again as soon as the connection is back.
        if (isNetworkError(err)) {
          setOnline(navigator.onLine !== false);
          if (navigator.onLine === false) return;
        }
        setSaveError(err.message);
        setSaveStatus('error');
        const wait = retryDelay.current;
        retryDelay.current = Math.min(wait * 2, 30000);
        window.setTimeout(() => setSaveStatus((s) => (s === 'error' ? 'dirty' : s)), wait);
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [flushSave, saveStatus, notes, online]);

  useEffect(() => {
    const up = () => {
      setOnline(true);
      retryDelay.current = 2000;
      if (dirtyRef.current.size) setSaveStatus('dirty');
    };
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);

  // Keep this device's copy current, including which notes still need to reach the server.
  useEffect(() => {
    if (!loaded || !userId || loadError) return undefined;
    const timer = window.setTimeout(() => {
      writeSnapshot(userId, {
        notes: notes.filter((n) => !n.isDraft || canPersist(n)),
        folders,
        dirty: Array.from(dirtyRef.current),
      });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [notes, folders, loaded, loadError, userId, saveStatus, canPersist]);

  useEffect(() => {
    const onBeforeUnload = (e) => {
      if (!hasPendingWork()) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [hasPendingWork]);

  // ---------------------------------------------------------------- loading

  useEffect(() => {
    let cancelled = false;
    dirtyRef.current = new Set();
    revRef.current = new Map();
    setNotes([]);
    setFolders([]);
    setSaveStatus('saved');
    setLoaded(false);
    setLoadError(null);

    if (!userId) {
      setLoaded(true);
      return undefined;
    }

    setFromCache(false);

    // Opens from this device's copy when the server cannot be reached.
    const openFromCache = (snapshot) => {
      const list = (snapshot.notes || []).map((n) => withDerived(n));
      baseRef.current = new Map(list.map((n) => [n.id, { title: n.title || '', content: n.content }]));
      snapRef.current = new Map();
      setFolders(snapshot.folders || []);
      setNotes(list);
      const ids = new Set(list.map((n) => n.id));
      const pending = (snapshot.dirty || []).filter((id) => ids.has(id));
      if (pending.length) markDirty(pending);
      setFromCache(true);
      setLoaded(true);
    };

    (async () => {
      const cachedPromise = readSnapshot(userId);
      let notesRes;
      let foldersRes;
      try {
        [notesRes, foldersRes] = await Promise.all([
          supabase.from('notes').select(NOTE_COLUMNS).order('updated_at', { ascending: false }),
          supabase.from('folders').select(FOLDER_COLUMNS),
        ]);
      } catch (err) {
        notesRes = { data: null, error: err };
        foldersRes = { data: null, error: err };
      }
      if (cancelled) return;
      if (notesRes.error && isNetworkError(notesRes.error)) {
        const cached = await cachedPromise;
        if (cancelled) return;
        if (cached?.notes) {
          openFromCache(cached);
          return;
        }
      }
      let notesResult = notesRes;
      if (notesRes.error && isMissingSchema(notesRes.error)) {
        schemaRef.current.tags = false;
        notesResult = await supabase.from('notes').select(BASE_NOTE_COLUMNS).order('updated_at', { ascending: false });
        if (cancelled) return;
      }

      if (foldersRes.error) console.error('Failed to load folders:', foldersRes.error);
      const loadedFolders = foldersRes.error ? [] : sortFolders(foldersRes.data.map(fromDbFolder));
      setFolders(loadedFolders);

      if (notesResult.error) {
        console.error('Failed to load notes:', notesResult.error);
        setLoadError(LOAD_ERROR);
        setLoaded(true);
        return;
      }

      const legacy = takeLegacyLocalState(userId);
      const migrated = [];
      const list = notesResult.data.map((row) => {
        let note = fromDbNote(row);
        const changes = {};
        if (legacy.pins[note.id] && !note.pinned) changes.pinned = true;
        if (legacy.trash[note.id] && !note.isTrashed) {
          changes.isTrashed = true;
          changes.trashedAt = legacy.trash[note.id];
        }
        const hex = String(legacy.colors[note.id] || '').toLowerCase();
        if (HEX_RE.test(hex) && note.colorId !== hex) changes.colorId = hex;
        if (Object.keys(changes).length) {
          note = { ...note, ...changes };
          migrated.push(note.id);
        }
        return note;
      });

      // Edits made offline before a reload are still on this device: keep the newer copy and sync it.
      const cached = await cachedPromise;
      if (cancelled) return;
      if (cached?.dirty?.length) {
        const byId = new Map(list.map((n, i) => [n.id, i]));
        const cachedById = new Map((cached.notes || []).map((n) => [n.id, n]));
        cached.dirty.forEach((id) => {
          const local = cachedById.get(id);
          if (!local) return;
          const at = byId.get(id);
          if (at === undefined) {
            list.unshift(withDerived(local));
            migrated.push(id);
          } else if (new Date(local.updatedAt).getTime() > new Date(list[at].updatedAt).getTime()) {
            list[at] = withDerived({ ...list[at], ...local });
            migrated.push(id);
          }
        });
      }

      baseRef.current = new Map(list.map((n) => [n.id, { title: n.title || '', content: n.content }]));
      snapRef.current = new Map();
      setNotes(list);
      if (migrated.length) markDirty(migrated);
      legacy.clear();
      setLoaded(true);
    })().catch((err) => {
      console.error('Failed to load notes:', err);
      if (cancelled) return;
      setLoadError(LOAD_ERROR);
      setLoaded(true);
    });

    return () => {
      cancelled = true;
    };
  }, [markDirty, setNotes, userId]);

  // ---------------------------------------------------------------- notes

  const createNote = useCallback(
    (overrides = {}) => {
      const now = new Date().toISOString();
      const id = uuidv4();
      const note = withDerived({
        id,
        title: '',
        content: cloneDoc(EMPTY_DOC),
        colorId: 'cream',
        folderId: null,
        pinned: false,
        tags: [],
        isTrashed: false,
        trashedAt: null,
        isDraft: true,
        createdAt: now,
        updatedAt: now,
        ...overrides,
      });
      setNotes([note, ...notesRef.current]);
      setActiveId(id);
      markDirty([id]);
      return id;
    },
    [markDirty, setNotes]
  );

  const updateNote = useCallback(
    (id, patch) => {
      const now = new Date().toISOString();
      patchNotes([id], (n) => {
        const next = { ...n, ...patch, updatedAt: now };
        if ('colorId' in patch) next.colorId = normalizeColor(patch.colorId);
        if ('folderId' in patch) next.folderId = patch.folderId || null;
        if ('title' in patch) next.title = String(patch.title || '').slice(0, MAX_TITLE);
        if ('tags' in patch) next.tags = normalizeTags(patch.tags);
        return withDerived(next);
      });
    },
    [patchNotes]
  );

  const updateNoteContent = useCallback((id, content) => updateNote(id, { content }), [updateNote]);

  // Restore an older version. The current text is kept as a version first, so a restore can itself be undone.
  const restoreVersion = useCallback(
    async (noteId, version) => {
      const note = notesRef.current.find((n) => n.id === noteId);
      if (!note) return;
      if (schemaRef.current.versions && userId) {
        const { error } = await supabase
          .from('note_versions')
          .insert({ note_id: noteId, user_id: userId, title: (note.title || '').slice(0, MAX_TITLE), content: note.content });
        if (error && !isMissingSchema(error)) throw new Error('Could not keep the current text. Nothing was changed');
      }
      snapRef.current.set(noteId, Date.now());
      updateNote(noteId, { title: version.title || '', content: version.content });
    },
    [userId, updateNote]
  );


  const setNoteFolder = useCallback(async (id, folderId) => updateNote(id, { folderId }), [updateNote]);

  const togglePin = useCallback(
    (id) => patchNotes([id], (n) => ({ ...n, pinned: !n.pinned })),
    [patchNotes]
  );

  const trashNote = useCallback(
    (id) => {
      const note = notesRef.current.find((n) => n.id === id);
      if (!note) return;
      // An empty draft has nothing worth keeping, so it is dropped instead of trashed.
      if (note.isDraft && !canPersist(note)) {
        dirtyRef.current.delete(id);
        setNotes(notesRef.current.filter((n) => n.id !== id));
        return;
      }
      const now = new Date().toISOString();
      patchNotes([id], (n) => ({ ...n, isTrashed: true, trashedAt: now }));
    },
    [canPersist, patchNotes, setNotes]
  );

  const restoreNote = useCallback(
    (id) => patchNotes([id], (n) => ({ ...n, isTrashed: false, trashedAt: null })),
    [patchNotes]
  );

  const deleteNote = useCallback(
    async (id) => {
      const before = notesRef.current;
      const note = before.find((n) => n.id === id);
      if (!note) return;
      dirtyRef.current.delete(id);
      setNotes(before.filter((n) => n.id !== id));
      if (note.isDraft) return;

      // Older versions can hold files the current text no longer shows. They vanish with the note, so read them first.
      const { data: versions } = await supabase.from('note_versions').select('content').eq('note_id', id);
      const { error } = await supabase.from('notes').delete().eq('id', id);
      if (error) {
        console.error('Failed to delete note:', error);
        setNotes([note, ...notesRef.current]);
        throw new Error('Could not delete the note. Try again');
      }

      // Images and recordings are public to anyone with their address, so they must not outlive the note.
      // Files another note still uses (a duplicate, for example) stay.
      const files = mediaPathsIn([note.content, ...(versions || []).map((v) => v.content)], userId);
      if (files.size) {
        const inUse = mediaPathsIn(notesRef.current.map((n) => n.content), userId);
        await removeMedia([...files].filter((p) => !inUse.has(p))).catch((err) => console.error('Failed to delete files:', err));
      }
    },
    [setNotes, userId]
  );

  const saveNote = useCallback((id) => flushSave({ onlyIds: [id] }), [flushSave]);
  const saveAll = useCallback(() => flushSave(), [flushSave]);

  // ---------------------------------------------------------------- folders

  const createFolder = useCallback(
    async ({ name, color } = {}) => {
      const id = uuidv4();
      const now = new Date().toISOString();
      const folder = {
        id,
        name: String(name || '').trim().slice(0, 100) || 'Untitled',
        color: String(color || '').trim() || 'blue',
        pinned: false,
        sortOrder: null,
        createdAt: now,
        updatedAt: now,
      };
      setFolders((prev) => sortFolders([...prev, folder]));

      const { error } = await supabase
        .from('folders')
        .insert({ id, user_id: userId, name: folder.name, color: folder.color });
      if (error) {
        console.error('Failed to create folder:', error);
        setFolders((prev) => prev.filter((f) => f.id !== id));
        throw new Error('Could not create the folder. Try again');
      }
      return id;
    },
    [userId]
  );

  const updateFolder = useCallback(async (id, patch = {}) => {
    const payload = {};
    if ('name' in patch) payload.name = String(patch.name || '').trim().slice(0, 100) || 'Untitled';
    if ('color' in patch) payload.color = String(patch.color || '').trim() || 'blue';
    if ('pinned' in patch) payload.pinned = Boolean(patch.pinned);
    if (!Object.keys(payload).length) return;

    let previous = null;
    setFolders((prev) => {
      previous = prev;
      return sortFolders(prev.map((f) => (f.id === id ? { ...f, ...payload } : f)));
    });

    const { error } = await supabase.from('folders').update(payload).eq('id', id);
    if (error) {
      console.error('Failed to update folder:', error);
      if (previous) setFolders(previous);
      throw new Error('Could not update the folder. Try again');
    }
  }, []);

  const deleteFolder = useCallback(
    async (id) => {
      let previous = null;
      setFolders((prev) => {
        previous = prev;
        return prev.filter((f) => f.id !== id);
      });
      const notesBefore = notesRef.current;
      // The database moves the folder's notes to Unfiled (ON DELETE SET NULL).
      setNotes(notesBefore.map((n) => (n.folderId === id ? { ...n, folderId: null } : n)));

      const { error } = await supabase.from('folders').delete().eq('id', id);
      if (error) {
        console.error('Failed to delete folder:', error);
        if (previous) setFolders(previous);
        setNotes(notesBefore);
        throw new Error('Could not delete the folder. Try again');
      }
    },
    [setNotes]
  );

  const allTags = useMemo(() => {
    const counts = new Map();
    notes.forEach((n) => {
      if (n.isTrashed) return;
      (n.tags || []).forEach((t) => counts.set(t, (counts.get(t) || 0) + 1));
    });
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([name, count]) => ({ name, count }));
  }, [notes]);

  const value = useMemo(
    () => ({
      notes,
      allTags,
      listVersions,
      restoreVersion,
      folders,
      activeId,
      setActiveId,
      createNote,
      updateNote,
      updateNoteContent,
      setNoteFolder,
      togglePin,
      trashNote,
      restoreNote,
      deleteNote,
      createFolder,
      updateFolder,
      deleteFolder,
      saveNote,
      saveAll,
      saveStatus,
      saveError,
      loaded,
      loadError,
      online,
      fromCache,
    }),
    [
      notes,
      allTags,
      listVersions,
      restoreVersion,
      folders,
      activeId,
      createNote,
      updateNote,
      updateNoteContent,
      setNoteFolder,
      togglePin,
      trashNote,
      restoreNote,
      deleteNote,
      createFolder,
      updateFolder,
      deleteFolder,
      saveNote,
      saveAll,
      saveStatus,
      saveError,
      loaded,
      loadError,
      online,
      fromCache,
    ]
  );

  return <NotesContext.Provider value={value}>{children}</NotesContext.Provider>;
}

/** Like useNotes, but returns null outside the workspace (for example on a shared page). */
export function useOptionalNotes() {
  return useContext(NotesContext);
}

export function useNotes() {
  const ctx = useContext(NotesContext);
  if (!ctx) throw new Error('useNotes must be used within NotesProvider');
  return ctx;
}
