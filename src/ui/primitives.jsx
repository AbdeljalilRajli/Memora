import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import wordmarkUrl from '../assets/memora-wordmark.png';
import markUrl from '../assets/memora-mark.png';


// The Memora brand: the coral "M" tile and the wordmark, as drawn by the owner.
export function LogoMark({ size = 24 }) {
  return <img className="logo__mark" src={markUrl} width={size} height={size} alt="" aria-hidden="true" />;
}

export function Logo({ size = 22 }) {
  return (
    <span className="logo">
      <img className="logo__word" src={wordmarkUrl} alt="Memora" style={{ height: size, width: Math.round((size * 1383) / 269) }} />
    </span>
  );
}

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const MOD_KEY = isMac ? '⌘' : 'Ctrl';

export function Kbd({ keys }) {
  const list = Array.isArray(keys) ? keys : [keys];
  return (
    <span className="kbd-group" aria-hidden="true">
      {list.map((k) => (
        <kbd key={k} className="kbd">
          {k === 'mod' ? MOD_KEY : k}
        </kbd>
      ))}
    </span>
  );
}

/**
 * Popover menu anchored to a trigger element. Closes on outside click, Escape and item click.
 * Usage: <Menu anchor={ref.current} open={open} onClose={...}>{items}</Menu>
 */
export function Menu({ anchor, open, onClose, align = 'start', children, width }) {
  const menuRef = useRef(null);
  const [pos, setPos] = useState(null);

  useLayoutEffect(() => {
    if (!open || !anchor) return;
    const place = () => {
      const r = anchor.getBoundingClientRect();
      const menu = menuRef.current;
      const mw = menu?.offsetWidth || width || 220;
      const mh = menu?.offsetHeight || 200;
      let left = align === 'end' ? r.right - mw : r.left;
      left = Math.max(8, Math.min(left, window.innerWidth - mw - 8));
      let top = r.bottom + 4;
      if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 4);
      setPos({ top, left });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, anchor, align, width]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (menuRef.current?.contains(e.target) || anchor?.contains(e.target)) return;
      onClose();
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        anchor?.focus?.();
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = Array.from(menuRef.current?.querySelectorAll('[role="menuitem"]') || []);
        if (!items.length) return;
        e.preventDefault();
        const i = items.indexOf(document.activeElement);
        const next = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
        items[next].focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open, anchor, onClose]);

  useEffect(() => {
    if (open) {
      const first = menuRef.current?.querySelector('[role="menuitem"]');
      first?.focus({ preventScroll: true });
    }
  }, [open, pos]);

  if (!open) return null;
  return createPortal(
    <div
      ref={menuRef}
      className="menu"
      role="menu"
      style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, width }}
      onClick={(e) => {
        if (e.target.closest('[data-keep-open]')) return;
        if (e.target.closest('[role="menuitem"]')) onClose();
      }}
    >
      {children}
    </div>,
    document.body
  );
}

export function MenuItem({ icon: Icon, children, onSelect, danger, meta, shortcut, ...rest }) {
  return (
    <button
      type="button"
      role="menuitem"
      className={danger ? 'menu__item menu__item--danger' : 'menu__item'}
      onClick={onSelect}
      {...rest}
    >
      {Icon ? <Icon size={16} strokeWidth={1.5} /> : null}
      <span>{children}</span>
      {meta ? <span className="menu__meta">{meta}</span> : null}
      {shortcut ? <Kbd keys={shortcut} /> : null}
    </button>
  );
}

export function MenuSeparator() {
  return <div className="menu__sep" role="separator" />;
}

export function MenuLabel({ children }) {
  return <div className="menu__label">{children}</div>;
}

/** Hook for a trigger + menu pair. */
export function useMenu() {
  const [anchor, setAnchor] = useState(null);
  const open = Boolean(anchor);
  const toggle = useCallback((e) => {
    const el = e.currentTarget;
    setAnchor((prev) => (prev ? null : el));
  }, []);
  const close = useCallback(() => setAnchor(null), []);
  return { anchor, open, toggle, close, triggerProps: { 'aria-haspopup': 'menu', 'aria-expanded': open, onClick: toggle } };
}

export function Dialog({ open, onClose, title, description, children, footer, wide, labelledBy }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.activeElement;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
      if (e.key === 'Tab' && ref.current) {
        const f = ref.current.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey, true);
    const t = window.setTimeout(() => {
      const auto = ref.current?.querySelector('[data-autofocus]') || ref.current?.querySelector('input, button');
      auto?.focus();
    }, 0);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('keydown', onKey, true);
      prev?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  const titleId = labelledBy || 'dialog-title';
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={wide ? 'dialog dialog--wide' : 'dialog'} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        {title ? (
          <div className="dialog__head">
            <h2 id={titleId} className="dialog__title">
              {title}
            </h2>
            {description ? <p className="dialog__desc">{description}</p> : null}
          </div>
        ) : null}
        {children ? <div className="dialog__body">{children}</div> : null}
        {footer ? <div className="dialog__foot">{footer}</div> : null}
      </div>
    </div>,
    document.body
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel = 'Confirm', danger, busy }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            data-autofocus
            className={danger ? 'btn btn--danger' : 'btn btn--primary'}
            onClick={onConfirm}
            disabled={busy}
          >
            {confirmLabel}
          </button>
        </>
      }
    />
  );
}

export function Spinner() {
  return <span className="spinner" role="status" aria-label="Loading" />;
}
