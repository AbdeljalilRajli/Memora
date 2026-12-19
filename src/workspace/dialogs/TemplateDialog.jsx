import React from 'react';
import { FilePlus2 } from 'lucide-react';
import { Dialog } from '../../ui/primitives';
import { TEMPLATES, fromTemplate } from '../templates';
import { noteTint } from '../lib';
import { useWorkspaceUI } from '../Workspace';

function headingsOf(doc) {
  return (doc.content || [])
    .filter((n) => n.type === 'heading')
    .map((n) => (n.content || []).map((c) => c.text).join(''))
    .slice(0, 4);
}

export function TemplateCard({ template, onPick }) {
  const tint = noteTint(template.color);
  return (
    <button
      type="button"
      className={tint ? 'tpl is-tinted' : 'tpl'}
      style={tint ? { '--tint': tint } : undefined}
      onClick={() => onPick(template)}
    >
      <span className="tpl__paper">
        <span className="tpl__name">{template.name}</span>
        <span className="tpl__lines">
          {headingsOf(template.build()).map((h) => (
            <span key={h}>{h}</span>
          ))}
        </span>
      </span>
      <span className="tpl__fold" />
      <span className="tpl__blurb">{template.blurb}</span>
    </button>
  );
}

/** state: null (closed) | { folderId?: string } */
export function TemplateDialog({ state, onClose }) {
  const ui = useWorkspaceUI();
  const pick = (template) => {
    onClose();
    ui.newNote(fromTemplate(template, state?.folderId ? { folderId: state.folderId } : {}));
  };
  return (
    <Dialog open={Boolean(state)} onClose={onClose} title="Start from a template" wide>
      <div className="tpls">
        <button
          type="button"
          className="tpl tpl--blank"
          onClick={() => {
            onClose();
            ui.newNote(state?.folderId ? { folderId: state.folderId } : {});
          }}
        >
          <span className="tpl__paper">
            <FilePlus2 size={20} strokeWidth={1.5} />
            <span className="tpl__name">Blank note</span>
          </span>
          <span className="tpl__blurb">A clean page</span>
        </button>
        {TEMPLATES.map((t) => (
          <TemplateCard key={t.id} template={t} onPick={pick} />
        ))}
      </div>
    </Dialog>
  );
}
