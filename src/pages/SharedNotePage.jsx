import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { LinkIcon } from 'lucide-react';
import { fetchSharedNote } from '../sharing/noteShareService';
import { ReadOnlyNote } from '../editor/ReadOnlyNote';
import { Logo, Spinner } from '../ui/primitives';
import '../styles/editor.css';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    const ref = document.createElement('meta');
    ref.name = 'referrer';
    ref.content = 'no-referrer';
    document.head.appendChild(ref);
    return () => {
      meta.remove();
      ref.remove();
    };
  }, []);
}

export default function SharedNotePage() {
  const { shareId } = useParams();
  const [state, setState] = useState({ loading: true, note: null, error: '' });
  useNoIndex();

  useEffect(() => {
    let alive = true;
    if (!UUID_RE.test(shareId || '')) {
      setState({ loading: false, note: null, error: '' });
      return undefined;
    }
    setState({ loading: true, note: null, error: '' });
    fetchSharedNote({ shareId })
      .then(({ share, note }) => {
        if (!alive) return;
        // The server no longer returns revoked shares; the check stays as a second line of defence.
        const usable = share && note && !share.revoked;
        setState({ loading: false, note: usable ? note : null, error: '' });
      })
      .catch(() => alive && setState({ loading: false, note: null, error: 'Could not load this note. Check your connection and try again' }));
    return () => {
      alive = false;
    };
  }, [shareId]);

  useEffect(() => {
    const t = state.note?.title?.trim();
    document.title = t ? `${t} · Memora` : 'Shared note · Memora';
    return () => {
      document.title = 'Memora';
    };
  }, [state.note]);

  const updated = state.note?.updated_at
    ? new Date(state.note.updated_at).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';

  return (
    <div className="legal shared">
      <header className="lnav">
        <div className="container lnav__inner">
          <Link to="/" aria-label="Memora home">
            <Logo />
          </Link>
          <span className="shared__badge">Read only</span>
          <div className="lnav__actions">
            <Link to="/signup" className="btn btn--dark btn--sm">
              Start your own notes
            </Link>
          </div>
        </div>
      </header>

      <main className="container shared__main">
        {state.loading ? (
          <div className="page-loader shared__center">
            <Spinner />
          </div>
        ) : state.note ? (
          <article className="shared__doc">
            <h1 className="shared__title">{state.note.title?.trim() || 'Untitled'}</h1>
            <div className="rule rule--title" />
            {updated ? <p className="shared__meta mono">Updated {updated}</p> : null}
            <div className="shared__body">
              <ReadOnlyNote content={state.note.content} />
            </div>
          </article>
        ) : (
          <div className="empty shared__center">
            <LinkIcon size={20} strokeWidth={1.5} className="empty__icon" />
            <h1 className="empty__title">{state.error ? 'Something went wrong' : 'This link does not work'}</h1>
            <p className="empty__body">
              {state.error || 'The owner may have turned sharing off, deleted the note, or the address is incomplete.'}
            </p>
            <div className="empty__action">
              <Link to="/" className="btn btn--secondary">
                Go to Memora
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
