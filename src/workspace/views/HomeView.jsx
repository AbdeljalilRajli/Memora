import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CloudOff, FolderPlus, LayoutTemplate, Mic, PenLine, Plus } from 'lucide-react';
import { useNotes } from '../../notes/NotesProvider';
import { Kbd } from '../../ui/primitives';
import { useWorkspaceUI } from '../Workspace';
import { NoteCard } from '../NoteCard';
import { inlineTime } from '../lib';
import { DropFolder } from '../DropFolder';
import { TEMPLATES, fromTemplate } from '../templates';
import { TemplateCard } from '../dialogs/TemplateDialog';
import { Empty, PageHeader, SectionLabel, Skeleton } from './common';
import { WELCOME_NOTE } from '../welcome';

function Onboarding() {
  const ui = useWorkspaceUI();
  return (
    <div className="onboard">
      <div className="onboard__copy">
        <h2 className="onboard__title">Your notebook is empty</h2>
        <p className="onboard__body">
          Start with a blank page. Everything saves as you type, and you can sort notes into folders later.
        </p>
        <div className="onboard__actions">
          <button type="button" className="btn btn--primary" onClick={() => ui.newNote()}>
            <PenLine size={16} strokeWidth={1.5} />
            Write your first note
          </button>
          <button type="button" className="btn btn--secondary" onClick={() => ui.openTemplates()}>
            <LayoutTemplate size={16} strokeWidth={1.5} />
            Start from a template
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => ui.newNote(WELCOME_NOTE())}>
            Open the quick tour
          </button>
        </div>
      </div>
      <dl className="onboard__keys">
        <div>
          <dt>
            <Kbd keys={['mod', 'K']} />
          </dt>
          <dd>Search notes and run commands</dd>
        </div>
        <div>
          <dt>
            <Kbd keys={['Alt', 'N']} />
          </dt>
          <dd>New note</dd>
        </div>
        <div>
          <dt>
            <Kbd keys="/" />
          </dt>
          <dd>Insert a heading, list, checklist or code block</dd>
        </div>
        <div>
          <dt>
            <Kbd keys={['mod', '\\']} />
          </dt>
          <dd>Focus mode: hide the sidebar</dd>
        </div>
      </dl>
    </div>
  );
}

export function HomeView() {
  const { notes, folders, loaded, loadError } = useNotes();
  const ui = useWorkspaceUI();

  const live = useMemo(() => notes.filter((n) => !n.isTrashed && !(n.isDraft && !n.title && !n.preview)), [notes]);
  const byUpdated = useMemo(
    () => [...live].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [live]
  );
  const starred = byUpdated.filter((n) => n.pinned).slice(0, 6);
  const recent = byUpdated.filter((n) => !starred.includes(n)).slice(0, 8);

  const folderStats = useMemo(
    () =>
      folders.map((f) => {
        const inFolder = live.filter((n) => n.folderId === f.id);
        const last = inFolder.reduce((m, n) => Math.max(m, new Date(n.updatedAt).getTime()), 0);
        return { folder: f, count: inFolder.length, last };
      }),
    [folders, live]
  );

  const today = new Date().toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="page">
      <PageHeader title="Home" meta={today}>
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => ui.openTemplates()}>
          <LayoutTemplate size={16} strokeWidth={1.5} />
          Templates
        </button>
        <button type="button" className="btn btn--secondary btn--sm" onClick={() => ui.newVoiceNote()}>
          <Mic size={16} strokeWidth={1.5} />
          Voice note
        </button>
        <button type="button" className="btn btn--primary btn--sm" onClick={() => ui.newNote()}>
          <Plus size={16} strokeWidth={1.75} />
          New note
        </button>
      </PageHeader>

      <div className="page__body">
        {!loaded ? (
          <Skeleton />
        ) : loadError && live.length === 0 ? (
          <Empty
            icon={CloudOff}
            title="Your notes did not load"
            action={
              <button type="button" className="btn btn--secondary" onClick={() => window.location.reload()}>
                Reload
              </button>
            }
          >
            Memora could not reach the server. Nothing has been lost; reload the page to try again.
          </Empty>
        ) : live.length === 0 ? (
          <Onboarding />
        ) : (
          <>
            {starred.length ? (
              <section className="block">
                <SectionLabel
                  action={
                    <Link to="/app/starred" className="seclabel__link">
                      View all <ArrowRight size={14} strokeWidth={1.5} />
                    </Link>
                  }
                >
                  Starred
                </SectionLabel>
                <div className="grid">
                  {starred.map((n) => (
                    <NoteCard key={n.id} note={n} />
                  ))}
                </div>
              </section>
            ) : null}

            <section className="block">
              <SectionLabel
                action={
                  <Link to="/app/notes" className="seclabel__link">
                    All notes <ArrowRight size={14} strokeWidth={1.5} />
                  </Link>
                }
              >
                Recently edited
              </SectionLabel>
              {recent.length ? (
                <div className="grid">
                  {recent.map((n) => (
                    <NoteCard key={n.id} note={n} />
                  ))}
                </div>
              ) : (
                <p className="hint">Everything you wrote recently is starred.</p>
              )}
            </section>

            <section className="block">
              <SectionLabel
                action={
                  <button type="button" className="seclabel__link" onClick={() => ui.openTemplates()}>
                    All templates <ArrowRight size={14} strokeWidth={1.5} />
                  </button>
                }
              >
                Start from a template
              </SectionLabel>
              <div className="tpls tpls--strip">
                {TEMPLATES.slice(0, 4).map((t) => (
                  <TemplateCard key={t.id} template={t} onPick={(tpl) => ui.newNote(fromTemplate(tpl))} />
                ))}
              </div>
            </section>

            <section className="block">
              <SectionLabel
                action={
                  <button type="button" className="seclabel__link" onClick={() => ui.openFolderDialog({})}>
                    <FolderPlus size={14} strokeWidth={1.5} /> New folder
                  </button>
                }
              >
                Folders
              </SectionLabel>
              {folderStats.length ? (
                <div className="folders">
                  {folderStats.map(({ folder, count, last }) => (
                    <DropFolder
                      key={folder.id}
                      folder={folder}
                      count={count}
                      to={`/app/folder/${folder.id}`}
                      meta={last ? `Edited ${inlineTime(new Date(last).toISOString())}` : 'Empty'}
                    />
                  ))}
                  <button type="button" className="folder folder--new" onClick={() => ui.openFolderDialog({})}>
                    <FolderPlus size={20} strokeWidth={1.5} />
                    <span>New folder</span>
                  </button>
                </div>
              ) : (
                <p className="hint">Folders keep related notes together. Create one, then drag notes onto it.</p>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
