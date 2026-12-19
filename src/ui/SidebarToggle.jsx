import React from 'react';

/**
 * Open / close control for the sidebar. A small drawn panel: the shaded strip is the
 * sidebar, and it shrinks to a rail while the chevron turns to point the other way.
 */
export function SidebarToggle({ collapsed, onClick, label, className = '', ...rest }) {
  return (
    <button
      type="button"
      className={`sbtoggle${collapsed ? ' is-collapsed' : ''} ${className}`}
      onClick={onClick}
      aria-label={label}
      aria-expanded={!collapsed}
      {...rest}
    >
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
        <rect x="1.75" y="2.75" width="14.5" height="12.5" rx="3" stroke="currentColor" strokeWidth="1.5" />
        <rect className="sbtoggle__panel" x="2.5" y="3.5" width="5" height="11" rx="2.25" fill="currentColor" />
        <path
          className="sbtoggle__chev"
          d="M12.75 7 10.75 9l2 2"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
