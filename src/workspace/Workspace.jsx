import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { NotesProvider, useNotes } from "../notes/NotesProvider";
import { Sidebar } from "./Sidebar";
import { CommandPalette } from "./CommandPalette";
import { HomeView } from "./views/HomeView";
import { NotesView } from "./views/NotesView";
import { TrashView } from "./views/TrashView";
import { EditorView } from "./views/EditorView";
import { FolderDialog } from "./dialogs/FolderDialog";
import { ShareDialog } from "./dialogs/ShareDialog";
import { SettingsDialog } from "./dialogs/SettingsDialog";
import { TemplateDialog } from "./dialogs/TemplateDialog";
import { ImportDialog } from "./dialogs/ImportDialog";
import { FoldersView } from "./views/FoldersView";
import { isTypingTarget } from "./lib";
import { TabsBar, useNoteTabs } from "./TabsBar";
import "../styles/app.css";
import "../styles/sidebar.css";
import "../styles/editor.css";

const UIContext = createContext(null);
export const useWorkspaceUI = () => useContext(UIContext);

const FOCUS_KEY = "memora.focus";
const RAIL_KEY = "memora.sidebarRail";

function DemoBanner() {
  const { signOut } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="banner banner--demo" role="status">
      <span className="banner__dot" aria-hidden="true" />
      <span>
        You are in the live demo. Change anything: this notebook is yours and is
        deleted after 24 hours.
      </span>
      <button
        type="button"
        className="btn btn--primary btn--sm banner__cta"
        onClick={async () => {
          await signOut().catch(() => {});
          navigate("/signup");
        }}
      >
        Create your free account
      </button>
    </div>
  );
}

function Shell() {
  const { isDemo } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    createNote,
    updateNoteContent,
    notes,
    loaded,
    loadError,
    online,
    fromCache,
  } = useNotes();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(
    () => window.localStorage.getItem(FOCUS_KEY) === "1",
  );
  const [mobileNav, setMobileNav] = useState(false);
  const [railed, setRailed] = useState(
    () => window.localStorage.getItem(RAIL_KEY) === "1",
  );
  const [folderDialog, setFolderDialog] = useState(null); // { folder?: object, assignNoteId?: string }
  const [shareNoteId, setShareNoteId] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [templates, setTemplates] = useState(null); // null | { folderId?: string }
  const [importing, setImporting] = useState(null); // null | { folderId?: string }
  const noteTabs = useNoteTabs();

  useEffect(() => {
    window.localStorage.setItem(FOCUS_KEY, focusMode ? "1" : "0");
  }, [focusMode]);

  useEffect(() => {
    window.localStorage.setItem(RAIL_KEY, railed ? "1" : "0");
  }, [railed]);

  useEffect(() => {
    setMobileNav(false);
  }, [location.pathname]);

  // The phone drawer holds the page still and closes on Escape
  useEffect(() => {
    if (!mobileNav) return undefined;
    document.documentElement.classList.add("is-drawer-open");
    const onKey = (e) => {
      if (e.key === "Escape") setMobileNav(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.classList.remove("is-drawer-open");
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileNav]);

  const newNote = useCallback(
    (overrides = {}) => {
      const { record, ...fields } = overrides;
      const id = createNote(fields);
      if (fields.content) updateNoteContent(id, fields.content);
      navigate(
        `/app/note/${id}`,
        record ? { state: { record: true } } : undefined,
      );
      return id;
    },
    [createNote, updateNoteContent, navigate],
  );

  const newVoiceNote = useCallback(
    (overrides = {}) =>
      newNote({
        title: `Voice note, ${new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })}`,
        tags: ["voice"],
        ...overrides,
        record: true,
      }),
    [newNote],
  );

  const openNote = useCallback((id) => navigate(`/app/note/${id}`), [navigate]);

  // Shortcuts from the installed app's icon menu: /app?new=1 and /app?new=voice.
  useEffect(() => {
    if (!loaded) return;
    const params = new URLSearchParams(location.search);
    const which = params.get("new");
    if (!which) return;
    if (which === "voice") newVoiceNote();
    else newNote();
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (mod && e.key === "\\") {
        e.preventDefault();
        setFocusMode((v) => !v);
        return;
      }
      if (e.altKey && !mod && e.code === "KeyN") {
        e.preventDefault();
        newNote();
        return;
      }
      if (!mod && !e.altKey && e.key === "/" && !isTypingTarget(e.target)) {
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [newNote]);

  const ui = useMemo(
    () => ({
      openPalette: () => setPaletteOpen(true),
      focusMode,
      toggleFocusMode: () => setFocusMode((v) => !v),
      openMobileNav: () => setMobileNav(true),
      sidebarCollapsed: railed,
      toggleSidebar: () => setRailed((v) => !v),
      newNote,
      newVoiceNote,
      openNote,
      openFolderDialog: (opts = {}) => setFolderDialog(opts),
      openShare: (id) => setShareNoteId(id),
      openSettings: () => setSettingsOpen(true),
      openTemplates: (opts = {}) => setTemplates(opts),
      openImport: (opts = {}) => setImporting(opts),
    }),
    [focusMode, railed, newNote, newVoiceNote, openNote],
  );

  const shareNote = notes.find((n) => n.id === shareNoteId) || null;

  return (
    <UIContext.Provider value={ui}>
      <div
        className={`ws${focusMode ? " is-focus" : ""}${railed ? " is-rail" : ""}${mobileNav ? " is-mobile-nav" : ""}`}
      >
        <Sidebar onClose={() => setMobileNav(false)} />
        <div
          className="ws__scrim"
          onClick={() => setMobileNav(false)}
          aria-hidden="true"
        />
        <div className="ws__main">
          {isDemo ? <DemoBanner /> : null}
          {loadError ? (
            <div className="banner" role="alert">
              {loadError}
            </div>
          ) : !online ? (
            <div className="banner banner--quiet" role="status">
              You are offline. Keep writing: changes stay on this device and
              sync when you reconnect.
            </div>
          ) : fromCache ? (
            <div className="banner banner--quiet" role="status">
              Showing the copy saved on this device.
              <button
                type="button"
                className="banner__link"
                onClick={() => window.location.reload()}
              >
                Reload for the latest
              </button>
            </div>
          ) : null}
          <TabsBar
            tabs={noteTabs.tabs}
            currentId={noteTabs.currentId}
            onClose={noteTabs.close}
          />
          {/* Keyed by the screen, so each one eases in when you move between them */}
          <div
            className="route"
            key={location.pathname.split("/").slice(0, 4).join("/")}
          >
            <Routes>
              <Route index element={<HomeView />} />
              <Route path="notes" element={<NotesView kind="all" />} />
              <Route path="starred" element={<NotesView kind="starred" />} />
              <Route path="unfiled" element={<NotesView kind="unfiled" />} />
              <Route
                path="folder/:folderId"
                element={<NotesView kind="folder" />}
              />
              <Route path="folders" element={<FoldersView />} />
              <Route path="tag/:tag" element={<NotesView kind="tag" />} />
              <Route path="trash" element={<TrashView />} />
              <Route path="note/:noteId" element={<EditorView />} />
              <Route path="*" element={<Navigate to="/app" replace />} />
            </Routes>
          </div>
        </div>
      </div>
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
      <FolderDialog
        state={folderDialog}
        onClose={() => setFolderDialog(null)}
      />
      <ShareDialog note={shareNote} onClose={() => setShareNoteId(null)} />
      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
      <TemplateDialog state={templates} onClose={() => setTemplates(null)} />
      <ImportDialog state={importing} onClose={() => setImporting(null)} />
    </UIContext.Provider>
  );
}

export default function Workspace() {
  const { user } = useAuth();
  useEffect(() => {
    document.title = "Memora";
  }, []);
  return (
    <NotesProvider userId={user?.id || null}>
      <Shell />
    </NotesProvider>
  );
}
