import React from 'react';
import { Menu as MenuIcon } from 'lucide-react';
import { SidebarToggle } from '../../ui/SidebarToggle';
import { useWorkspaceUI } from '../Workspace';

export function PageHeader({ title, lead, meta, children }) {
  const ui = useWorkspaceUI();
  return (
    <header className="page__head">
      <div className="page__titlebar">
        <button type="button" className="sbtoggle page__menu" onClick={ui.openMobileNav} aria-label="Open menu">
          <MenuIcon size={18} strokeWidth={1.5} />
        </button>
        {ui.focusMode ? (
          <SidebarToggle collapsed className="page__unfocus" onClick={ui.toggleFocusMode} label="Show sidebar" />
        ) : null}
        <div className="page__titles">
          <h1 className="page__title">
            {lead}
            {title}
          </h1>
          {meta ? <p className="page__meta mono">{meta}</p> : null}
        </div>
        {children ? <div className="page__actions">{children}</div> : null}
      </div>
    </header>
  );
}

export function Empty({ icon: Icon, title, children, action }) {
  return (
    <div className="empty">
      {Icon ? <Icon size={20} strokeWidth={1.5} className="empty__icon" /> : null}
      <h2 className="empty__title">{title}</h2>
      {children ? <p className="empty__body">{children}</p> : null}
      {action ? <div className="empty__action">{action}</div> : null}
    </div>
  );
}

export function SectionLabel({ children, action }) {
  return (
    <div className="seclabel">
      <h2>{children}</h2>
      {action}
    </div>
  );
}

export function Skeleton({ rows = 6 }) {
  return (
    <div className="skeleton" aria-busy="true" aria-label="Loading notes">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton__card" />
      ))}
    </div>
  );
}
