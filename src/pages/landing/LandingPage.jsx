import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Command,
  Download,
  FolderTree,
  Link2,
  ListChecks,
  Moon,
  PenLine,
  Sun,
  X,
  Plus,
  Minus,
  Lock,
  Trash2,
  FileText,
  Square,
  PanelsTopLeft,
  CheckSquare,
  Mic,
  Play,
  Search,
  Share2,
  Star,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthProvider';
import { useLandingMotion } from './useLandingMotion';
import { DemoButton } from '../../ui/DemoButton';
import { useTheme } from '../../theme/ThemeProvider';
import { Kbd, Logo } from '../../ui/primitives';
import { FolderObject } from '../../workspace/FolderObject';
import { NOTE_COLORS, FOLDER_COLORS, noteTint, folderDot } from '../../workspace/lib';
import { ProductPreview } from './ProductPreview';
import { SiteFooter } from '../SiteFooter';
import { warmCaptcha } from '../../auth/captcha';

// Pointing at "Log in" is a good hint of what comes next: fetch what that page waits for.
function warmSignIn() {
  warmCaptcha();
  import('../AuthPages').catch(() => {});
}

const NAV = [
  { href: '#features', label: 'Features' },
  { href: '#how', label: 'How it works' },
  { href: '#faq', label: 'FAQ' },
];

const FEATURES = [
  {
    id: 'write',
    tab: 'Write',
    icon: PenLine,
    title: 'An editor that stays quiet',
    body: 'Headings, lists, checklists, quotes, code blocks and pictures. Type / for any block, or use the Markdown shortcuts you already know.',
  },
  {
    id: 'voice',
    tab: 'Voice',
    icon: Mic,
    title: 'Voice notes, typed out as you speak',
    body: 'Record a thought when typing is too slow. The recording sits in the note with its waveform, and in Chrome, Edge and Safari the words are written out below it.',
  },
  {
    id: 'links',
    tab: 'Links',
    icon: Link2,
    title: 'Notes that point to each other',
    body: 'Type [[ and pick a note to link it. Every note lists the notes that link to it, so related ideas stay one click apart.',
  },
  {
    id: 'find',
    tab: 'Find',
    icon: Command,
    title: 'Find any note from anywhere',
    body: 'Press Ctrl K, type a few letters of a title or a sentence inside it, and press Enter. No search page to wait for.',
  },
  {
    id: 'file',
    tab: 'File',
    icon: FolderTree,
    title: 'Folders, tags and colours',
    body: 'Drag notes into coloured folders, add tags that show as tabs on the paper, tint a note so you spot it in a grid, and star the few you open every day.',
  },
  {
    id: 'tabs',
    tab: 'Tabs',
    icon: PanelsTopLeft,
    title: 'Tabs for the notes you have open',
    body: 'Every note you open stays as a tab. Hover one to preview it, close it when you are done, and jump between drafts.',
  },
  {
    id: 'tidy',
    tab: 'Tidy',
    icon: CheckSquare,
    title: 'Tidy many notes at once',
    body: 'Select a handful of notes, then star them, move them into a folder or send them to the trash in one go.',
  },
  {
    id: 'focus',
    tab: 'Focus',
    icon: ListChecks,
    title: 'Outline and focus mode',
    body: 'Long notes get an outline built from their headings. Focus mode hides everything except the page you are writing.',
  },
  {
    id: 'share',
    tab: 'Share',
    icon: Share2,
    title: 'Share a read-only link',
    body: 'Send a note to someone without an account. Turn the link off at any time and it stops working right away.',
  },
  {
    id: 'export',
    tab: 'Export',
    icon: Download,
    title: 'Bring notes in, take them out',
    body: 'Import Markdown, text, HTML or Evernote files. Export any note as Markdown, HTML, plain text or PDF. Delete a note or your whole account whenever you want.',
  },
];

const STEPS = [
  {
    n: '01',
    title: 'Write first',
    body: 'Open a blank page and start typing. Titles and folders can wait. Memora saves as you go.',
  },
  {
    n: '02',
    title: 'Sort later',
    body: 'Drop the note into a folder, give it a colour or star it. Your home page shows what you starred and touched last.',
  },
  {
    n: '03',
    title: 'Get it back in a second',
    body: 'Ctrl K from any screen finds notes by title or by what is written inside them. Share the ones others need to read.',
  },
];

const SHELF = [
  { name: 'Research', color: 'blue', count: 14, notes: ['Interview notes, round 2', 'Competitor teardown', 'Survey questions'] },
  { name: 'Recipes', color: 'yellow', count: 6, notes: ['Sourdough, attempt 4', 'Miso butter pasta', 'Weeknight dal'] },
  { name: 'Meetings', color: 'green', count: 22, notes: ['1:1 with Sam', 'Design review', 'Q1 planning'] },
  { name: 'Reading list', color: 'lavender', count: 7, notes: ['Piranesi', 'The Overstory', 'How to Take Smart Notes'] },
  { name: 'Travel', color: 'cyan', count: 4, notes: ['Lisbon in May', 'Packing list', 'Train times'] },
];

const SHORTCUTS = [
  { keys: ['mod', 'K'], label: 'Search every note and action' },
  { keys: ['Alt', 'N'], label: 'Start a new note from anywhere' },
  { keys: ['mod', '\\'], label: 'Turn focus mode on or off' },
  { keys: ['/'], label: 'Insert a heading, list, quote or code block' },
  { keys: ['#', 'Space'], label: 'Turn a line into a heading' },
  { keys: ['[', ']', 'Space'], label: 'Start a checklist' },
  { keys: ['mod', 'B'], label: 'Bold the selected text' },
  { keys: ['mod', 'Z'], label: 'Undo the last change' },
];

const PRIVACY = [
  {
    id: 'private',
    title: 'Only you can read your notes',
    body: 'Every read and write is checked in the database against your account, and traffic is encrypted with TLS.',
  },
  {
    id: 'links',
    title: 'Links you can take back',
    body: 'A shared note is read-only, behind a long random ID. Turn sharing off and the link stops working at once.',
  },
  {
    id: 'export',
    title: 'Export whenever you like',
    body: 'Markdown, HTML, plain text or PDF. Your notes are never locked into Memora.',
  },
  {
    id: 'leave',
    title: 'Leave whenever you want',
    body: 'Delete a single note, empty the trash, or remove your whole account and everything in it from Settings.',
  },
];

/** A small, true picture of each privacy promise. */
function VaultProof({ id }) {
  if (id === 'private') {
    return (
      <code className="vault__code mono">
        <span>
          <em>select</em> * <em>from</em> notes
        </span>
        <span>
          <em>where</em> user_id = <b>you</b>
        </span>
      </code>
    );
  }
  if (id === 'links') {
    return (
      <span className="vault__link">
        <span className="vault__url mono">/share/8f3a91c2…e07b</span>
        <span className="vault__switch">
          <i />
        </span>
      </span>
    );
  }
  if (id === 'export') {
    return (
      <span className="vault__files">
        {['md', 'html', 'txt', 'pdf'].map((ext) => (
          <span key={ext} className="vault__file mono">
            .{ext}
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className="vault__leave">
      <span className="vault__delete">Delete account</span>
      <span className="vault__gone">Notes, folders and links go with it</span>
    </span>
  );
}

const FAQ = [
  {
    q: 'What does Memora cost?',
    a: 'Memora is free to use. If paid plans are ever added, the notes you already have will stay yours and exportable.',
  },
  {
    q: 'Who can read my notes?',
    a: 'Only your account. Notes are stored in a Postgres database where row-level security limits every read and write to the note’s owner, and all traffic is encrypted in transit with TLS. Notes are not end-to-end encrypted, so do not store passwords or other secrets in them.',
  },
  {
    q: 'What happens when I share a note?',
    a: 'Memora creates a link with a long random ID. Anyone with that link can read the note, but not edit it. Turn sharing off and the link stops working immediately.',
  },
  {
    q: 'Can I move my notes in and out?',
    a: 'Yes. Import Markdown files (from Notion, Obsidian or Bear), plain text, HTML or an Evernote export. Every note exports to Markdown, HTML, plain text or PDF, so you can move to another app whenever you like.',
  },
  {
    q: 'What if I delete something by mistake?',
    a: 'Each note keeps a version history: a copy when you start editing and another every ten minutes while you write, up to 50. Open the history, preview an older version and restore it. Restoring keeps the current text as a version too.',
  },
  {
    q: 'How do voice notes and pictures work?',
    a: 'Recordings and pictures are uploaded to file storage under a long random address and shown inside the note. Anyone who has that exact address can open the file, so keep sensitive recordings elsewhere. Transcripts use your browser’s own speech recognition, which may send the audio to the browser maker’s speech service.',
  },
  {
    q: 'Does it work on my phone, or offline?',
    a: 'Memora runs in any modern browser, on desktop and on mobile, and you can install it as an app from the browser menu. Notes you have opened are kept on your device, so you can keep writing without a connection; changes sync when you are back online.',
  },
];

function FeatureDemo({ id }) {
  switch (id) {
    case 'write':
      return (
        <div className="demo demo--slash">
          <span className="demo__typed">
            /<span className="pv__caret" />
          </span>
          {['Heading', 'Checklist', 'Quote', 'Code block'].map((b, i) => (
            <span key={b} className={i === 1 ? 'demo__opt is-on' : 'demo__opt'}>
              {b}
            </span>
          ))}
        </div>
      );
    case 'voice':
      return (
        <div className="demo demo--voice">
          <span className="demo__clip">
            <span className="demo__play">
              <Play size={12} strokeWidth={2.25} />
            </span>
            <span className="demo__bars" aria-hidden="true">
              {[30, 55, 80, 45, 70, 95, 60, 35, 75, 50, 85, 40, 65, 30, 55, 72, 44, 28].map((h, i) => (
                <i key={i} style={{ height: `${h}%` }} className={i < 7 ? 'is-played' : ''} />
              ))}
            </span>
            <span className="mono">0:42</span>
          </span>
          <span className="demo__transcript">Call the venue about Friday, ask if the terrace is free…</span>
        </div>
      );
    case 'links':
      return (
        <div className="demo demo--slash demo--links">
          <span className="demo__typed">
            See [[hir<span className="pv__caret" />
          </span>
          {['Hiring loop: interviewers', 'Hiring plan, Q1'].map((b, i) => (
            <span key={b} className={i === 0 ? 'demo__opt is-on' : 'demo__opt'}>
              {b}
            </span>
          ))}
        </div>
      );
    case 'find':
      return (
        <div className="demo demo--keys">
          <kbd className="keycap">Ctrl</kbd>
          <span className="demo__plus">+</span>
          <kbd className="keycap">K</kbd>
        </div>
      );
    case 'file':
      return (
        <div className="demo demo--folders">
          <FolderObject folder={{ name: 'Research', color: 'blue' }} count={14} meta="Edited 2h ago" preview />
          <FolderObject folder={{ name: 'Recipes', color: 'yellow' }} count={6} meta="Edited Tue" preview />
        </div>
      );
    case 'tabs':
      return (
        <div className="demo demo--tabs">
          {['Q1 planning', 'Interview notes', 'Sourdough'].map((t, i) => (
            <span key={t} className={i === 1 ? 'demo__tab is-on' : 'demo__tab'}>
              {t}
              <X size={12} strokeWidth={1.75} />
            </span>
          ))}
        </div>
      );
    case 'tidy':
      return (
        <div className="demo demo--bulk">
          <b>3 selected</b>
          <span>Star</span>
          <span>Move to Work</span>
          <span className="is-danger">Trash</span>
        </div>
      );
    case 'focus':
      return (
        <ol className="demo demo--outline">
          <li>Why commonplace books</li>
          <li className="is-sub">Locke’s index</li>
          <li className="is-sub is-on">Retrieval, not storage</li>
          <li>What to copy down</li>
        </ol>
      );
    case 'share':
      return (
        <div className="demo demo--share">
          <span className="mono">memora…/s/7f3c9a2e</span>
          <span className="demo__switch" />
        </div>
      );
    default:
      return (
        <div className="demo demo--export">
          {['.md', '.html', '.txt', '.pdf'].map((f) => (
            <span key={f} className="mono">
              {f}
            </span>
          ))}
        </div>
      );
  }
}

function ColourStudio() {
  const [note, setNote] = useState('sky');
  const [folder, setFolder] = useState('peach');
  const tint = noteTint(note);
  const noteLabel = NOTE_COLORS.find((c) => c.id === note)?.label;
  const folderLabel = FOLDER_COLORS.find((c) => c.id === folder)?.label;
  return (
    <div className="studio">
      <div className="studio__stage" aria-hidden="true">
        <div className={tint ? 'card is-tinted studio__note' : 'card studio__note'} style={tint ? { '--tint': tint } : undefined}>
          <div className="card__paper">
            <h4 className="card__title">Lisbon in May</h4>
            <p className="card__excerpt">Tram 28 early, before the crowds. Pastéis in Belém, then the river walk back at sunset.</p>
            <footer className="card__meta">
              <span className="card__folder">
                <span className="dot" style={{ background: folderDot(folder) }} />
                Travel
              </span>
              <span className="card__time">2h ago</span>
            </footer>
          </div>
          <span className="card__fold" />
          <span className="card__ribbon" />
        </div>
        <div className="studio__folder">
          <FolderObject folder={{ name: 'Travel', color: folder }} count={4} meta="Edited 2h ago" preview />
        </div>
      </div>
      <div className="studio__controls">
        <div className="studio__group">
          <span className="studio__label">
            Note colour <b>{noteLabel}</b>
          </span>
          <div className="studio__swatches" role="radiogroup" aria-label="Note colour">
            {NOTE_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={note === c.id}
                aria-label={c.label}
                className={note === c.id ? 'studio__swatch is-on' : 'studio__swatch'}
                style={{ '--c': c.tint || 'var(--note-cream)' }}
                onClick={() => setNote(c.id)}
              />
            ))}
          </div>
        </div>
        <div className="studio__group">
          <span className="studio__label">
            Folder colour <b>{folderLabel}</b>
          </span>
          <div className="studio__swatches" role="radiogroup" aria-label="Folder colour">
            {FOLDER_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={folder === c.id}
                aria-label={c.label}
                className={folder === c.id ? 'studio__swatch is-on' : 'studio__swatch'}
                style={{ '--c': c.paper }}
                onClick={() => setFolder(c.id)}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function DeskNote({ className, tint, title, children, ribbon }) {
  return (
    <div className={`card is-tinted desk__obj ${className}`} style={{ '--tint': tint }}>
      <div className="card__paper">
        <h4 className="card__title">{title}</h4>
        {children}
      </div>
      <span className="card__fold" />
      {ribbon ? <span className="card__ribbon" /> : null}
    </div>
  );
}

function FaqItem({ q, a, open, onToggle, id }) {
  return (
    <div className={open ? 'faq__item is-open' : 'faq__item'}>
      <h3>
        <button type="button" aria-expanded={open} aria-controls={`${id}-panel`} id={`${id}-btn`} onClick={onToggle}>
          <span>{q}</span>
          {open ? <Minus size={18} strokeWidth={1.5} /> : <Plus size={18} strokeWidth={1.5} />}
        </button>
      </h3>
      <div id={`${id}-panel`} role="region" aria-labelledby={`${id}-btn`} hidden={!open} className="faq__panel">
        <p>{a}</p>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const { user: sessionUser, loading, hadSession, preparingDemo } = useAuth();
  // Which buttons to show. While the saved session loads, trust what storage says. While a demo
  // account is being filled, keep the visitor buttons so "Opening the demo" stays until the app opens.
  const user = preparingDemo ? null : loading ? hadSession : sessionUser;
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  const [feature, setFeature] = useState(FEATURES[0].id);
  const current = FEATURES.find((f) => f.id === feature) || FEATURES[0];
  const rootRef = useRef(null);
  useLandingMotion(rootRef);

  // The mobile menu: Escape closes it, and the page behind it does not scroll.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false);
    const onResize = () => window.innerWidth > 860 && setMenuOpen(false);
    document.documentElement.classList.add('is-menu-open');
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      document.documentElement.classList.remove('is-menu-open');
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [menuOpen]);

  return (
    <div className="landing" ref={rootRef}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className={menuOpen ? 'lnav is-open' : 'lnav'}>
        <div className="container lnav__inner">
          <Link to="/" aria-label="Memora home" className="lnav__logo">
            <Logo />
          </Link>
          <nav className="lnav__links" aria-label="Primary">
            <span className="lnav__pill" aria-hidden="true" />
            {NAV.map((n) => (
              <a key={n.href} href={n.href}>
                {n.label}
              </a>
            ))}
          </nav>
          <div className="lnav__actions">
            <button
              type="button"
              className="icon-btn lnav__theme"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            >
              {theme === 'dark' ? <Sun size={18} strokeWidth={1.5} /> : <Moon size={18} strokeWidth={1.5} />}
            </button>
            {user ? (
              <Link to="/app" className="btn btn--primary btn--sm lnav__cta">
                Open Memora
              </Link>
            ) : (
              <>
                <Link to="/login" onPointerEnter={warmSignIn} onFocus={warmSignIn} className="btn btn--ghost btn--sm lnav__login">
                  Log in
                </Link>
                <Link to="/signup" className="btn btn--primary btn--sm lnav__cta">
                  Get started
                </Link>
              </>
            )}
            <button
              type="button"
              className="lnav__burger"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              onClick={() => setMenuOpen((v) => !v)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>
        <div className="lnav__scrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />
        <div className="lnav__sheet" id="mobile-menu" {...(menuOpen ? {} : { inert: '' })}>
          <nav aria-label="Mobile">
            {NAV.map((n, i) => (
              <a key={n.href} href={n.href} onClick={() => setMenuOpen(false)} style={{ '--i': i }}>
                {n.label}
                <ArrowRight size={18} strokeWidth={1.5} />
              </a>
            ))}
          </nav>
          <div className="lnav__sheet-actions" style={{ '--i': NAV.length }}>
            {user ? (
              <Link to="/app" className="btn btn--primary btn--lg btn--block">
                Open Memora
              </Link>
            ) : (
              <>
                <Link to="/signup" className="btn btn--primary btn--lg btn--block">
                  Get started, it’s free
                </Link>
                <Link to="/login" onPointerDown={warmSignIn} onFocus={warmSignIn} className="btn btn--secondary btn--lg btn--block">
                  Log in
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main">
        <section className="hero">
          <div className="container desk">
            <div className="desk__objects" aria-hidden="true">
              <div className="desk__obj desk__folder desk__folder--a">
                <FolderObject folder={{ name: 'Research', color: 'blue' }} count={14} meta="Edited 2h ago" preview />
              </div>
              <DeskNote className="desk__note--a" tint="var(--note-sun)" title="This week">
                <ul className="card__tasks">
                  <li className="is-done">
                    <CheckSquare size={14} strokeWidth={1.5} />
                    <span>Draft roadmap</span>
                  </li>
                  <li>
                    <Square size={14} strokeWidth={1.5} />
                    <span>Call the venue</span>
                  </li>
                  <li>
                    <Square size={14} strokeWidth={1.5} />
                    <span>Book flights</span>
                  </li>
                </ul>
              </DeskNote>
              <DeskNote className="desk__note--b" tint="var(--note-pink)" title="Interview notes, round 2" ribbon>
                <p className="card__excerpt">Five of seven people keep a second app only for quick capture.</p>
              </DeskNote>
              <div className="desk__obj desk__folder desk__folder--b">
                <FolderObject folder={{ name: 'Writing', color: 'peach' }} count={9} meta="Edited yesterday" preview />
              </div>
            </div>

            <div className="hero__copy">
              <h1 className="hero__title">
                Write it down now, <em>find it again in a second</em>
              </h1>
              <p className="hero__sub">
                Memora is a notes app for people who think in writing. Capture the idea, file it into folders when you are
                ready, and pull any note back up with one shortcut.
              </p>
              <div className="hero__actions">
                <Link to={user ? '/app' : '/signup'} className="btn btn--primary btn--lg">
                  {user ? 'Open Memora' : 'Start writing'}
                  <ArrowRight size={16} strokeWidth={1.75} />
                </Link>
                {user ? (
                  <a href="#how" className="btn btn--ghost btn--lg">
                    See how it works
                  </a>
                ) : (
                  <DemoButton className="btn btn--secondary btn--lg" />
                )}
              </div>
              <p className="hero__hint">
                <Kbd keys={['mod', 'K']} /> finds any note from any screen
              </p>
            </div>
          </div>
          <div className="container hero__visual">
            <ProductPreview />
          </div>
        </section>

        <section id="features" className="section">
          <div className="container">
            <div className="section__head section__head--center">
              <h2 className="section__title">Everything a notebook needs, nothing that gets in the way</h2>
              <p className="section__sub">Pull a tab to see what each part of Memora does.</p>
            </div>
            <div className="drawer">
              <div className="drawer__tabs" role="tablist" aria-label="Features">
                {FEATURES.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    id={`ft-${f.id}`}
                    aria-selected={f.id === feature}
                    aria-controls="ft-panel"
                    className={f.id === feature ? 'drawer__tab is-on' : 'drawer__tab'}
                    onClick={() => setFeature(f.id)}
                  >
                    <f.icon size={16} strokeWidth={1.5} />
                    {f.tab}
                  </button>
                ))}
              </div>
              <div className="drawer__sheet" role="tabpanel" id="ft-panel" aria-labelledby={`ft-${current.id}`}>
                <div className="drawer__copy" key={current.id}>
                  <span className="drawer__num mono">
                    {String(FEATURES.indexOf(current) + 1).padStart(2, '0')} / {String(FEATURES.length).padStart(2, '0')}
                  </span>
                  <h3>{current.title}</h3>
                  <p>{current.body}</p>
                </div>
                <div className="drawer__demo" key={`d-${current.id}`}>
                  <FeatureDemo id={current.id} />
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="colours" className="section">
          <div className="container split">
            <div className="split__copy">
              <h2 className="section__title">Colour that helps you find things</h2>
              <p className="section__sub">
                Give each folder its own colour and tint the notes you want to spot at a glance. Your eye finds the
                yellow recipe before your hand reaches for search.
              </p>
              <p className="split__note">Try it: pick a colour for the note and the folder.</p>
            </div>
            <ColourStudio />
          </div>
        </section>

        <section className="section section--band">
          <div className="container">
            <div className="section__head section__head--center">
              <h2 className="section__title">One shelf for everything you write down</h2>
              <p className="section__sub">
                Research, recipes, meeting notes, the books you mean to read. Each gets a folder, and nothing gets lost
                between apps.
              </p>
            </div>
            <div className="shelf">
              {SHELF.map((f) => (
                <div key={f.name} className="shelf__item">
                  <FolderObject folder={{ name: f.name, color: f.color }} count={f.count} meta={`${f.count} notes`} preview />
                  <ul className="shelf__notes">
                    {f.notes.map((n) => (
                      <li key={n}>
                        <FileText size={14} strokeWidth={1.5} />
                        {n}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="how" className="section">
          <div className="container">
            <div className="section__head section__head--center">
              <h2 className="section__title">Write first, organise later</h2>
              <p className="section__sub">
                Most notes apps ask for a folder and a title before you have finished the thought. Memora asks for
                neither.
              </p>
            </div>
            <ol className="pinned">
              <svg className="pinned__path" viewBox="0 0 1000 120" preserveAspectRatio="none" aria-hidden="true">
                <path d="M150 70 C 280 10, 380 120, 500 72 S 720 10, 850 66" />
              </svg>
              {STEPS.map((st, i) => (
                <li key={st.n} className={`pinned__note pinned__note--${i + 1}`}>
                  <span className="pinned__tape" aria-hidden="true" />
                  <span className="pinned__fold" aria-hidden="true" />
                  <span className="pinned__stamp mono">{st.n}</span>
                  <h3>{st.title}</h3>
                  <p>{st.body}</p>
                  <div className="pinned__eg" aria-hidden="true">
                    {i === 0 ? (
                      <span className="pinned__type">
                        Idea for the talk: start with the story
                        <i className="pinned__caret" />
                      </span>
                    ) : i === 1 ? (
                      <>
                        <span className="pinned__chip">
                          <i style={{ background: '#5b8fc7' }} />
                          Research
                        </span>
                        <span className="pinned__chip">
                          <Star size={12} strokeWidth={2} fill="currentColor" />
                          Starred
                        </span>
                      </>
                    ) : (
                      <span className="pinned__find">
                        <Search size={13} strokeWidth={1.75} />
                        <span>interv</span>
                        <Kbd keys={['mod', 'K']} />
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="section">
          <div className="container split split--keys">
            <div className="split__copy">
              <h2 className="section__title">Your hands stay on the keyboard</h2>
              <p className="section__sub">
                Everything you do every day has a shortcut, and Markdown you already know turns into formatting as you
                type.
              </p>
            </div>
            <ul className="keys">
              {SHORTCUTS.map((k) => (
                <li key={k.label}>
                  <Kbd keys={k.keys} />
                  <span>{k.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="section section--band">
          <div className="container">
            <div className="section__head section__head--center">
              <h2 className="section__title">Your notes stay yours</h2>
              <p className="section__sub">
                What happens to what you write, in plain words. The details are in the <Link to="/privacy">Privacy Policy</Link>.
              </p>
            </div>
            <div className="vault">
              {PRIVACY.map((v) => (
                <div key={v.title} className={`vault__item vault__item--${v.id}`}>
                  <div className="vault__copy">
                    <h3>{v.title}</h3>
                    <p>{v.body}</p>
                  </div>
                  <div className="vault__proof" aria-hidden="true">
                    <VaultProof id={v.id} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="faq" className="section">
          <div className="container faq">
            <div className="faq__intro">
              <h2 className="section__title">Questions</h2>
              <p className="section__sub">
                Something else on your mind? Read the <Link to="/privacy">Privacy Policy</Link> or the{' '}
                <Link to="/terms">Terms</Link>.
              </p>
            </div>
            <div className="faq__list">
              {FAQ.map((f, i) => (
                <FaqItem
                  key={f.q}
                  id={`faq-${i}`}
                  q={f.q}
                  a={f.a}
                  open={openFaq === i}
                  onToggle={() => setOpenFaq(openFaq === i ? -1 : i)}
                />
              ))}
            </div>
          </div>
        </section>

        <section className="cta">
          <div className="container">
            <div className="cta__sheet">
              <span className="cta__tape" aria-hidden="true" />
              <span className="cta__fold" aria-hidden="true" />
              <div className="cta__inner">
                <h2 className="cta__title">Start with a blank page</h2>
                <p className="section__sub">Free to use. No credit card, no setup, nothing to install.</p>
                <Link to={user ? '/app' : '/signup'} className="btn btn--dark btn--lg">
                  {user ? 'Open Memora' : 'Create your account'}
                  <ArrowRight size={16} strokeWidth={1.75} />
                </Link>
                {!user ? (
                  <p className="cta__demo">
                    Or <DemoButton className="cta__demolink">open the live demo</DemoButton>, with sample notes and nothing to fill in
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
