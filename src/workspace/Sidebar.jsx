import React, { useMemo, useRef, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  FileText,
  Hash,
  Home,
  Inbox,
  LogOut,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Settings,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "../auth/AuthProvider";
import { useNotes } from "../notes/NotesProvider";
import { ThemeSwitch } from "../ui/ThemeSwitch";
import { SidebarToggle } from "../ui/SidebarToggle";
import { useToast } from "../ui/ToastProvider";
import {
  ConfirmDialog,
  Kbd,
  Logo,
  LogoMark,
  Menu,
  MenuItem,
  MenuSeparator,
  useMenu,
} from "../ui/primitives";
import { useWorkspaceUI } from "./Workspace";
import { folderDot } from "./lib";
import { useFolderDrop } from "./dnd";
import { tagColor } from "./tags";

function UnfiledNav({ count }) {
  const { over, dropProps } = useFolderDrop(null, "Unfiled");
  return (
    <NavLink
      to="/app/unfiled"
      className={({ isActive }) =>
        `nav__item${isActive ? " is-active" : ""}${over ? " is-drop" : ""}`
      }
      data-tip="Unfiled"
      {...dropProps}
    >
      <Inbox size={16} strokeWidth={1.5} className="nav__icon" />
      <span className="nav__label">Unfiled</span>
      {count ? <span className="nav__count mono">{count}</span> : null}
    </NavLink>
  );
}

const TAGS_OPEN_KEY = "memora.tagsOpen";

function TagsSection({ tags }) {
  const [open, setOpen] = useState(
    () => window.localStorage.getItem(TAGS_OPEN_KEY) !== "0",
  );
  if (!tags.length) return null;
  const toggle = () => {
    window.localStorage.setItem(TAGS_OPEN_KEY, open ? "0" : "1");
    setOpen(!open);
  };
  return (
    <>
      <div className="side__section">
        <button
          type="button"
          className="side__sectionbtn"
          aria-expanded={open}
          onClick={toggle}
        >
          Tags
          <ChevronDown
            size={14}
            strokeWidth={1.5}
            className={open ? "" : "is-closed"}
          />
        </button>
      </div>
      {open ? (
        <nav className="nav side__tags" aria-label="Tags">
          {tags.map((t) => (
            <NavLink
              key={t.name}
              to={`/app/tag/${encodeURIComponent(t.name)}`}
              data-tip={`#${t.name}`}
              className={({ isActive }) =>
                isActive ? "nav__item is-active" : "nav__item"
              }
            >
              <span className="nav__icon nav__dotbox">
                <Hash
                  size={14}
                  strokeWidth={2}
                  style={{ color: tagColor(t.name).dot }}
                />
              </span>
              <span className="nav__label">{t.name}</span>
              <span className="nav__count mono">{t.count}</span>
            </NavLink>
          ))}
        </nav>
      ) : null}
    </>
  );
}

function NavItem({ to, icon: Icon, label, count, end }) {
  return (
    <NavLink
      to={to}
      end={end}
      data-tip={label}
      className={({ isActive }) =>
        isActive ? "nav__item is-active" : "nav__item"
      }
    >
      <Icon size={16} strokeWidth={1.5} className="nav__icon" />
      <span className="nav__label">{label}</span>
      {count ? <span className="nav__count mono">{count}</span> : null}
    </NavLink>
  );
}

function FolderItem({ folder, count }) {
  const ui = useWorkspaceUI();
  const { deleteFolder } = useNotes();
  const toast = useToast();
  const navigate = useNavigate();
  const menu = useMenu();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const { over, dropProps } = useFolderDrop(folder.id, folder.name);

  return (
    <div className="nav__row">
      <NavLink
        to={`/app/folder/${folder.id}`}
        className={({ isActive }) =>
          `nav__item${isActive ? " is-active" : ""}${over ? " is-drop" : ""}`
        }
        data-tip={folder.name}
        {...dropProps}
      >
        <span className="nav__icon nav__dotbox">
          <span
            className="dot"
            style={{ background: folderDot(folder.color) }}
          />
        </span>
        <span className="nav__label">{folder.name}</span>
        {count ? <span className="nav__count mono">{count}</span> : null}
      </NavLink>
      <button
        type="button"
        className="icon-btn icon-btn--sm nav__more"
        aria-label={`${folder.name} options`}
        {...menu.triggerProps}
      >
        <MoreHorizontal size={16} strokeWidth={1.5} />
      </button>
      <Menu anchor={menu.anchor} open={menu.open} onClose={menu.close}>
        <MenuItem
          icon={Pencil}
          onSelect={() => ui.openFolderDialog({ folder })}
        >
          Rename or recolour
        </MenuItem>
        <MenuSeparator />
        <MenuItem icon={Trash2} danger onSelect={() => setConfirm(true)}>
          Delete folder
        </MenuItem>
      </Menu>
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={`Delete “${folder.name}”?`}
        description={
          count
            ? `The ${count} ${count === 1 ? "note" : "notes"} inside will move to Unfiled. No notes are deleted.`
            : "The folder is empty. No notes are affected."
        }
        confirmLabel="Delete folder"
        danger
        busy={busy}
        onConfirm={async () => {
          setBusy(true);
          try {
            await deleteFolder(folder.id, { moveToFolderId: null });
            setConfirm(false);
            navigate("/app/notes");
            toast.push("Folder deleted");
          } catch {
            toast.push("Could not delete the folder", { tone: "error" });
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}

function AccountMenu() {
  const { user, signOut } = useAuth();
  const { saveAll } = useNotes();
  const ui = useWorkspaceUI();
  const toast = useToast();
  const menu = useMenu();
  const email = user?.is_anonymous ? "Demo visitor" : user?.email || "";
  const initial = (email[0] || "M").toUpperCase();

  return (
    <>
      <button
        type="button"
        className="account"
        data-tip={email}
        {...menu.triggerProps}
      >
        <span className="account__avatar" aria-hidden="true">
          {initial}
        </span>
        <span className="account__email">{email}</span>
        <MoreHorizontal size={16} strokeWidth={1.5} className="account__more" />
      </button>
      <Menu
        anchor={menu.anchor}
        open={menu.open}
        onClose={menu.close}
        width={232}
      >
        <MenuItem icon={Settings} onSelect={ui.openSettings}>
          Settings
        </MenuItem>
        <MenuSeparator />
        <MenuItem
          icon={LogOut}
          onSelect={async () => {
            try {
              const saved = await saveAll().then(
                () => true,
                () => false,
              );
              // Logging out clears this device's copy, so unsaved edits would be gone for good.
              if (!saved && !window.confirm("Your latest changes could not be saved. Log out anyway and lose them?")) return;
              await signOut();
            } catch {
              toast.push("Could not log out. Try again", { tone: "error" });
            }
          }}
        >
          Log out
        </MenuItem>
      </Menu>
    </>
  );
}

export function Sidebar({ onClose }) {
  const ui = useWorkspaceUI();
  const { notes, folders, allTags } = useNotes();

  const counts = useMemo(() => {
    const live = notes.filter((n) => !n.isTrashed);
    const byFolder = new Map();
    live.forEach((n) => {
      if (n.folderId)
        byFolder.set(n.folderId, (byFolder.get(n.folderId) || 0) + 1);
    });
    return {
      all: live.length,
      starred: live.filter((n) => n.pinned).length,
      unfiled: live.filter((n) => !n.folderId).length,
      trash: notes.filter((n) => n.isTrashed).length,
      byFolder,
    };
  }, [notes]);

  const collapsed = ui.sidebarCollapsed;
  const [tip, setTip] = useState(null);
  const touch = useRef(null);

  // Collapsed rail: name each icon in a tooltip beside it
  const showTip = (e) => {
    if (!collapsed || window.matchMedia("(max-width: 860px)").matches) return;
    const el = e.target.closest?.("[data-tip]");
    if (!el || !e.currentTarget.contains(el)) {
      setTip(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setTip({ label: el.dataset.tip, y: r.top + r.height / 2 });
  };

  return (
    <aside
      className="side"
      aria-label="Sidebar"
      onPointerOver={showTip}
      onFocus={showTip}
      onPointerLeave={() => setTip(null)}
      onBlur={() => setTip(null)}
      onClick={() => setTip(null)}
      onTouchStart={(e) => {
        touch.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        // Swipe the phone drawer left to put it away
        if (touch.current == null) return;
        if (e.changedTouches[0].clientX - touch.current < -60) onClose();
        touch.current = null;
      }}
    >
      <div className="side__top">
        <NavLink to="/app" className="side__brand" aria-label="Memora home">
          <span className="side__word">
            <Logo />
          </span>
          <span className="side__mark">
            <LogoMark size={24} />
          </span>
        </NavLink>
        <SidebarToggle
          collapsed={collapsed}
          className="side__collapse"
          onClick={() => {
            setTip(null);
            ui.toggleSidebar();
          }}
          label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          data-tip="Expand sidebar"
        />
        <button
          type="button"
          className="sbtoggle side__close"
          onClick={onClose}
          aria-label="Close menu"
        >
          <X size={18} strokeWidth={1.5} />
        </button>
      </div>

      <button
        type="button"
        className="side__search"
        onClick={ui.openPalette}
        data-tip="Search"
      >
        <Search size={16} strokeWidth={1.5} />
        <span className="side__label">Search</span>
        <Kbd keys={["mod", "K"]} />
      </button>

      <button
        type="button"
        className="btn btn--primary btn--sm side__new"
        onClick={() => ui.newNote()}
        data-tip="New note"
      >
        <Plus size={16} strokeWidth={1.75} />
        <span className="side__label">New note</span>
        <span className="side__newkey">
          <Kbd keys={["Alt", "N"]} />
        </span>
      </button>

      <div className="side__scroll">
        <nav className="nav" aria-label="Notes">
          <NavItem to="/app" end icon={Home} label="Home" />
          <NavItem
            to="/app/notes"
            icon={FileText}
            label="All notes"
            count={counts.all}
          />
          <NavItem
            to="/app/starred"
            icon={Star}
            label="Starred"
            count={counts.starred}
          />
          <UnfiledNav count={counts.unfiled} />
          <NavItem
            to="/app/trash"
            icon={Trash2}
            label="Trash"
            count={counts.trash}
          />
        </nav>

        <div className="side__section">
          <NavLink to="/app/folders" className="side__sectionlink">
            Folders
          </NavLink>
          <button
            type="button"
            className="icon-btn icon-btn--sm"
            onClick={() => ui.openFolderDialog({})}
            aria-label="New folder"
          >
            <Plus size={16} strokeWidth={1.5} />
          </button>
        </div>
        <nav className="nav side__folders" aria-label="Folders">
          {folders.length ? (
            folders.map((f) => (
              <FolderItem
                key={f.id}
                folder={f}
                count={counts.byFolder.get(f.id) || 0}
              />
            ))
          ) : (
            <button
              type="button"
              className="side__empty"
              onClick={() => ui.openFolderDialog({})}
            >
              Create a folder to group related notes
            </button>
          )}
        </nav>

        <TagsSection tags={allTags} />
      </div>

      <div className="side__foot">
        <ThemeSwitch className="side__theme" />
        <AccountMenu />
      </div>

      {tip ? (
        <div className="railtip" style={{ top: tip.y }} role="tooltip">
          {tip.label}
        </div>
      ) : null}
    </aside>
  );
}
