import React from 'react';
import { FileText, Home, Plus, Search, Star, Trash2, CornerDownLeft, CheckSquare, Square } from 'lucide-react';
import { Kbd, Logo } from '../../ui/primitives';
import { FolderObject } from '../../workspace/FolderObject';
import '../../styles/app.css';

// A static, coded preview of the real workspace with plausible content.
const FOLDERS = [
  { name: 'Research', color: 'blue', dot: '#5b8fc7', count: 14, when: 'Edited 2h ago' },
  { name: 'Writing', color: 'peach', dot: '#e8795a', count: 9, when: 'Edited yesterday' },
  { name: 'Work', color: 'green', dot: '#6a9a4a', count: 18, when: 'Edited Mon' },
  { name: 'Reading list', color: 'lavender', dot: '#8a78c2', count: 7, when: 'Edited 3 Dec' },
];

const CARDS = [
  {
    title: 'Interview notes, round 2',
    folder: 'Research',
    tint: 'var(--note-sky)',
    starred: true,
    when: '2h ago',
    body: 'Five of seven people keep a second app only for quick capture. Two said they lose ideas moving between apps.',
  },
  {
    title: 'On keeping a commonplace book',
    folder: 'Writing',
    tint: 'var(--note-sun)',
    starred: true,
    when: 'Yesterday',
    body: 'Locke indexed his notebooks by the first letter and vowel of each topic. The point was never storage, it was retrieval.',
  },
  {
    title: 'Q1 planning',
    folder: 'Work',
    tint: null,
    when: 'Mon',
    tasks: [
      { t: 'Ship share links', done: true },
      { t: 'Write onboarding copy', done: false },
      { t: 'Review search results', done: false },
    ],
  },
];


export function ProductPreview() {
  return (
    <div className="pv" aria-hidden="true">
      <div className="pv__bar">
        <span className="pv__dots">
          <i />
          <i />
          <i />
        </span>
        <span className="pv__url mono">memora-notes.vercel.app/app</span>
      </div>
      <div className="pv__app">
        <aside className="pv__side">
          <div className="pv__brand">
            <Logo size={18} />
          </div>
          <div className="pv__search">
            <Search size={14} strokeWidth={1.5} />
            <span>Search</span>
            <Kbd keys={['mod', 'K']} />
          </div>
          <nav className="pv__nav">
            <span className="pv__navitem is-active">
              <Home size={16} strokeWidth={1.5} /> Home
            </span>
            <span className="pv__navitem">
              <FileText size={16} strokeWidth={1.5} /> All notes <em className="mono">48</em>
            </span>
            <span className="pv__navitem">
              <Star size={16} strokeWidth={1.5} /> Starred <em className="mono">6</em>
            </span>
            <span className="pv__navitem">
              <Trash2 size={16} strokeWidth={1.5} /> Trash
            </span>
          </nav>
          <div className="pv__label">Folders</div>
          <nav className="pv__nav">
            {FOLDERS.map((f) => (
              <span key={f.name} className="pv__navitem">
                <span className="pv__dot" style={{ background: f.dot }} /> {f.name} <em className="mono">{f.count}</em>
              </span>
            ))}
          </nav>
        </aside>

        <main className="pv__main">
          <div className="pv__head">
            <h3>Home</h3>
            <span className="pv__new">
              <Plus size={14} strokeWidth={1.75} /> New note
            </span>
          </div>

          <div className="pv__section">Starred</div>
          <div className="pv__cards">
            {CARDS.map((c) => (
              <article key={c.title} className={c.tint ? 'card is-tinted' : 'card'} style={c.tint ? { '--tint': c.tint } : undefined}>
                <div className="card__paper">
                  <h4 className="card__title">{c.title}</h4>
                  {c.body ? <p className="card__excerpt">{c.body}</p> : null}
                  {c.tasks ? (
                    <ul className="card__tasks">
                      {c.tasks.map((t) => (
                        <li key={t.t} className={t.done ? 'is-done' : ''}>
                          {t.done ? <CheckSquare size={14} strokeWidth={1.5} /> : <Square size={14} strokeWidth={1.5} />}
                          <span>{t.t}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  <footer className="card__meta">
                    <span className="card__folder">
                      <span className="dot" style={{ background: FOLDERS.find((f) => f.name === c.folder)?.dot }} />
                      {c.folder}
                    </span>
                    <span className="card__time">{c.when}</span>
                  </footer>
                </div>
                <span className="card__fold" />
                {c.starred ? <span className="card__ribbon" /> : null}
              </article>
            ))}
          </div>

          <div className="pv__section">Folders</div>
          <div className="pv__folders">
            {FOLDERS.map((f) => (
              <FolderObject key={f.name} folder={{ name: f.name, color: f.color }} count={f.count} meta={f.when} preview />
            ))}
          </div>
        </main>

        <div className="pv__palette">
          <div className="pv__pinput">
            <Search size={16} strokeWidth={1.5} />
            <span>
              interv<span className="pv__caret" />
            </span>
            <kbd className="kbd">Esc</kbd>
          </div>
          <div className="pv__pgroup">Notes</div>
          <div className="pv__presult is-active">
            <FileText size={16} strokeWidth={1.5} />
            <span>
              <b>Interv</b>iew notes, round 2
            </span>
            <span className="mono">Research</span>
            <CornerDownLeft size={14} strokeWidth={1.5} />
          </div>
          <div className="pv__presult">
            <FileText size={16} strokeWidth={1.5} />
            <span>
              <b>Interv</b>iew guide v3
            </span>
            <span className="mono">Research</span>
          </div>
          <div className="pv__presult">
            <FileText size={16} strokeWidth={1.5} />
            <span>
              Hiring loop: <b>interv</b>iewers
            </span>
            <span className="mono">Work</span>
          </div>
          <div className="pv__pgroup">Actions</div>
          <div className="pv__presult">
            <Plus size={16} strokeWidth={1.5} />
            <span>New note titled “interv”</span>
          </div>
        </div>
      </div>
    </div>
  );
}
