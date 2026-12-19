import React from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../ui/primitives';
import { SITE } from '../config/site';

export function SiteFooter() {
  return (
    <footer className="sfoot">
      <div className="container sfoot__inner">
        <div className="sfoot__brand">
          <Logo size={18} />
          <p>A quiet place to write, and a fast way to find it again.</p>
        </div>
        <nav className="sfoot__links" aria-label="Footer">
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <a href={`mailto:${SITE.contactEmail}`}>Contact</a>
        </nav>
        <p className="sfoot__copy mono">
          © {new Date().getFullYear()} {SITE.name}
        </p>
      </div>
    </footer>
  );
}
