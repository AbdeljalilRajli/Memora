import React from 'react';
import { Link } from 'react-router-dom';
import { folderPaper } from './lib';

// A folder drawn as a real file folder: back panel with a tab, a sheet peeking out, and a front pocket.
export function FolderObject({ folder, count, meta, to, preview = false, dropProps, over = false }) {
  const body = (
    <>
      <span className="folder__back" aria-hidden="true">
        <span className="folder__tab mono">{count}</span>
      </span>
      <span className="folder__sheet" aria-hidden="true" />
      <span className="folder__sheet folder__sheet--2" aria-hidden="true" />
      <span className="folder__front">
        <span className="folder__name">{folder.name || 'Untitled'}</span>
        {meta ? <span className="folder__meta">{meta}</span> : null}
      </span>
    </>
  );
  const style = { '--folder': folderPaper(folder.color) };
  const cls = `folder${over ? ' is-drop' : ''}`;

  if (preview || !to) {
    return (
      <div className={`${cls} is-static`} style={style} aria-hidden={preview || undefined} {...dropProps}>
        {body}
      </div>
    );
  }
  return (
    <Link to={to} className={cls} style={style} {...dropProps} aria-label={`${folder.name}, ${count} ${count === 1 ? 'note' : 'notes'}`}>
      {body}
    </Link>
  );
}
