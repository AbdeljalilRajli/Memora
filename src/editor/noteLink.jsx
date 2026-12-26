import React from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, ReactRenderer } from '@tiptap/react';
import Suggestion from '@tiptap/suggestion';
import { PluginKey } from '@tiptap/pm/state';
import { useNavigate } from 'react-router-dom';
import tippy from 'tippy.js';
import { FileText, Plus } from 'lucide-react';
import { useOptionalNotes } from '../notes/NotesProvider';

// [[ links to another note. Stored as an inline node with the note id and the title at the time of linking;
// inside the workspace the live title is shown, on a shared page the stored title is plain text.

function NoteLinkView({ node }) {
  const ctx = useOptionalNotes();
  const navigate = useNavigate();
  const { id, title } = node.attrs;
  const target = ctx?.notes.find((n) => n.id === id);
  const label = target ? (target.title || '').trim() || 'Untitled' : String(title || 'Untitled');
  const missing = ctx && (!target || target.isTrashed);
  if (!ctx) {
    return (
      <NodeViewWrapper as="span" className="notelink is-static">
        {label}
      </NodeViewWrapper>
    );
  }
  return (
    <NodeViewWrapper
      as="a"
      href={`/app/note/${id}`}
      className={missing ? 'notelink is-missing' : 'notelink'}
      title={missing ? 'This note was deleted or moved to the trash' : `Open ${label}`}
      onClick={(e) => {
        e.preventDefault();
        if (!missing) navigate(`/app/note/${id}`);
      }}
      contentEditable={false}
    >
      <FileText size={13} strokeWidth={1.75} />
      {label}
    </NodeViewWrapper>
  );
}

function LinkList({ items, command, selectedIndex }) {
  return (
    <div className="SlashMenu NoteLinkMenu" role="listbox">
      <div className="NoteLinkHead">Link to a note</div>
      {items.map((item, index) => (
        <button
          key={item.id}
          type="button"
          className={index === selectedIndex ? 'SlashItem isActive' : 'SlashItem'}
          onClick={() => command(item)}
          role="option"
          aria-selected={index === selectedIndex}
        >
          <div className="SlashItemTitle">
            {item.create ? <Plus size={13} strokeWidth={1.75} /> : <FileText size={13} strokeWidth={1.75} />}
            {item.label}
          </div>
        </button>
      ))}
    </div>
  );
}

const linkKey = new PluginKey('noteLinkSuggestion');

/** options.source: { getNotes(): note[], currentId(): string, createNote(title): id } */
export const NoteLink = Node.create({
  name: 'noteLink',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addOptions() {
    return { source: null };
  },

  addAttributes() {
    return {
      id: { default: null, parseHTML: (el) => el.getAttribute('data-note-link') },
      title: { default: '', parseHTML: (el) => el.textContent },
    };
  },

  parseHTML() {
    return [{ tag: 'a[data-note-link]' }, { tag: 'span[data-note-link]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { 'data-note-link': node.attrs.id, class: 'notelink' }), String(node.attrs.title || 'Untitled')];
  },

  renderText({ node }) {
    return `[[${node.attrs.title || 'Untitled'}]]`;
  },

  addNodeView() {
    return ReactNodeViewRenderer(NoteLinkView);
  },

  addProseMirrorPlugins() {
    const source = this.options.source;
    if (!source) return [];
    const editor = this.editor;
    const nodeName = this.name;

    return [
      Suggestion({
        editor,
        pluginKey: linkKey,
        char: '[[',
        allowSpaces: true,
        items: ({ query }) => {
          const q = (query || '').trim().toLowerCase();
          const current = source.currentId();
          const found = source
            .getNotes()
            .filter((n) => !n.isTrashed && n.id !== current && ((n.title || '').trim() || n.preview))
            .filter((n) => !q || (n.title || '').toLowerCase().includes(q))
            .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
            .slice(0, 7)
            .map((n) => ({ id: n.id, label: (n.title || '').trim() || 'Untitled', title: (n.title || '').trim() }));
          if (q && !found.some((f) => f.title.toLowerCase() === q)) {
            found.push({ id: '__new', create: true, label: `New note “${query.trim()}”`, title: query.trim() });
          }
          return found;
        },
        command: ({ editor: ed, range, props }) => {
          let id = props.id;
          if (props.create) id = source.createNote(props.title);
          ed.chain()
            .focus()
            .insertContentAt(range, [
              { type: nodeName, attrs: { id, title: props.title || props.label } },
              { type: 'text', text: ' ' },
            ])
            .run();
        },
        render: () => {
          let component;
          let popup;
          let selected = 0;
          let items = [];
          // Key events do not carry the command, so keep the latest one from start/update.
          let run = () => {};
          const update = () => component.updateProps({ items, selectedIndex: selected, command: (item) => run(item) });
          return {
            onStart: (props) => {
              items = props.items;
              selected = 0;
              run = props.command;
              component = new ReactRenderer(LinkList, {
                props: { items, selectedIndex: 0, command: (item) => run(item) },
                editor: props.editor,
              });
              popup = tippy('body', {
                getReferenceClientRect: props.clientRect,
                appendTo: () => document.body,
                content: component.element,
                showOnCreate: true,
                interactive: true,
                trigger: 'manual',
                placement: 'bottom-start',
                theme: 'listem',
              });
            },
            onUpdate: (props) => {
              items = props.items;
              selected = 0;
              run = props.command;
              update();
              popup[0].setProps({ getReferenceClientRect: props.clientRect });
            },
            onKeyDown: (props) => {
              const { key } = props.event;
              if (key === 'Escape') {
                popup[0].hide();
                return true;
              }
              if (!items.length) return false;
              if (key === 'ArrowDown' || key === 'ArrowUp') {
                selected = (selected + (key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
                update();
                return true;
              }
              if (key === 'Enter') {
                run(items[selected]);
                return true;
              }
              return false;
            },
            onExit: () => {
              popup?.[0]?.destroy();
              component?.destroy();
            },
          };
        },
      }),
    ];
  },
});

/** Ids of notes linked from a Tiptap document. */
export function linkedIds(doc) {
  const out = new Set();
  const walk = (n) => {
    if (!n) return;
    if (n.type === 'noteLink' && n.attrs?.id) out.add(n.attrs.id);
    (n.content || []).forEach(walk);
  };
  walk(doc);
  return out;
}
