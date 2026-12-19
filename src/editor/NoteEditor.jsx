import React, { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Heading from '@tiptap/extension-heading';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Typography from '@tiptap/extension-typography';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { createLowlight, common } from 'lowlight';
import {
  Bold,
  ChevronDown,
  Code,
  Code2,
  ImagePlus,
  Mic,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Quote,
  Redo2,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react';
import { Dialog, Menu, MenuItem, useMenu } from '../ui/primitives';
import { SlashCommand } from './slashCommand';
import { NoteLink } from './noteLink';
import Image from '@tiptap/extension-image';
import { AudioClip } from './audioClip';
import { VoiceRecorder, canRecord } from './VoiceRecorder';
import { useToast } from '../ui/ToastProvider';

const lowlight = createLowlight(common);

export function buildExtensions({ placeholder, editable = true, linkSource = null } = {}) {
  const list = [
    StarterKit.configure({ heading: false, codeBlock: false }),
    Heading.configure({ levels: [1, 2, 3] }),
    Typography,
    Underline,
    Link.configure({
      openOnClick: !editable,
      autolink: true,
      linkOnPaste: true,
      protocols: ['http', 'https', 'mailto'],
      HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
    }),
    TaskList,
    TaskItem.configure({ nested: true }),
    CodeBlockLowlight.configure({ lowlight }),
    NoteLink.configure({ source: editable ? linkSource : null }),
    Image.configure({ inline: false, allowBase64: false, HTMLAttributes: { loading: 'lazy', class: 'note-img' } }),
    AudioClip,
  ];
  if (editable) {
    list.push(Placeholder.configure({ placeholder: placeholder || 'Start writing. Type / for blocks or [[ to link a note' }));
    list.push(SlashCommand);
  }
  return list;
}

const BLOCKS = [
  { id: 'p', label: 'Text' },
  { id: 'h1', label: 'Heading 1', level: 1 },
  { id: 'h2', label: 'Heading 2', level: 2 },
  { id: 'h3', label: 'Heading 3', level: 3 },
];

function BlockSelect({ editor }) {
  const menu = useMenu();
  const current = BLOCKS.find((b) => b.level && editor.isActive('heading', { level: b.level })) || BLOCKS[0];
  return (
    <>
      <button type="button" className="tb__block" onMouseDown={(e) => e.preventDefault()} {...menu.triggerProps} aria-label="Text style">
        {current.label}
        <ChevronDown size={14} strokeWidth={1.5} />
      </button>
      <Menu anchor={menu.anchor} open={menu.open} onClose={menu.close} width={180}>
        {BLOCKS.map((b) => (
          <MenuItem
            key={b.id}
            meta={current.id === b.id ? '✓' : null}
            onSelect={() => {
              if (b.level) editor.chain().focus().setHeading({ level: b.level }).run();
              else editor.chain().focus().setParagraph().run();
            }}
          >
            {b.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

function TB({ on, active, label, children, disabled }) {
  return (
    <button
      type="button"
      className={active ? 'tb__btn is-active' : 'tb__btn'}
      onMouseDown={(e) => e.preventDefault()}
      onClick={on}
      aria-label={label}
      aria-pressed={active}
      title={label}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

function normaliseUrl(raw) {
  const v = raw.trim();
  if (!v) return '';
  if (/^(https?:|mailto:)/i.test(v)) return v;
  if (/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(v)) return `mailto:${v}`;
  return `https://${v}`;
}

function LinkDialog({ editor, open, onClose }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (open) setUrl(editor.getAttributes('link').href || '');
  }, [open, editor]);
  const apply = (e) => {
    e.preventDefault();
    const href = normaliseUrl(url);
    if (!href) editor.chain().focus().extendMarkRange('link').unsetLink().run();
    else editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Link"
      description="Paste a web address. Leave it empty to remove the link."
    >
      <form onSubmit={apply} className="dialog__form">
        <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" data-autofocus aria-label="Link address" />
        <div className="dialog__inline-actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary">
            Save link
          </button>
        </div>
      </form>
    </Dialog>
  );
}

function Toolbar({ editor, onImage, onRecord }) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [, force] = useState(0);
  useEffect(() => {
    const rerender = () => force((n) => n + 1);
    editor.on('selectionUpdate', rerender);
    editor.on('transaction', rerender);
    return () => {
      editor.off('selectionUpdate', rerender);
      editor.off('transaction', rerender);
    };
  }, [editor]);

  const c = () => editor.chain().focus();
  const s = { size: 16, strokeWidth: 1.5 };
  return (
    <div className="tb" role="toolbar" aria-label="Formatting">
      <BlockSelect editor={editor} />
      <span className="tb__sep" />
      <TB label="Bold" active={editor.isActive('bold')} on={() => c().toggleBold().run()}>
        <Bold {...s} />
      </TB>
      <TB label="Italic" active={editor.isActive('italic')} on={() => c().toggleItalic().run()}>
        <Italic {...s} />
      </TB>
      <TB label="Underline" active={editor.isActive('underline')} on={() => c().toggleUnderline().run()}>
        <UnderlineIcon {...s} />
      </TB>
      <TB label="Strikethrough" active={editor.isActive('strike')} on={() => c().toggleStrike().run()}>
        <Strikethrough {...s} />
      </TB>
      <TB label="Inline code" active={editor.isActive('code')} on={() => c().toggleCode().run()}>
        <Code {...s} />
      </TB>
      <TB label="Link" active={editor.isActive('link')} on={() => setLinkOpen(true)}>
        <Link2 {...s} />
      </TB>
      <span className="tb__sep" />
      <TB label="Bulleted list" active={editor.isActive('bulletList')} on={() => c().toggleBulletList().run()}>
        <List {...s} />
      </TB>
      <TB label="Numbered list" active={editor.isActive('orderedList')} on={() => c().toggleOrderedList().run()}>
        <ListOrdered {...s} />
      </TB>
      <TB label="Checklist" active={editor.isActive('taskList')} on={() => c().toggleTaskList().run()}>
        <ListChecks {...s} />
      </TB>
      <TB label="Quote" active={editor.isActive('blockquote')} on={() => c().toggleBlockquote().run()}>
        <Quote {...s} />
      </TB>
      <TB label="Code block" active={editor.isActive('codeBlock')} on={() => c().toggleCodeBlock().run()}>
        <Code2 {...s} />
      </TB>
      {onImage || onRecord ? <span className="tb__sep" /> : null}
      {onImage ? (
        <TB label="Add image" on={onImage}>
          <ImagePlus {...s} />
        </TB>
      ) : null}
      {onRecord ? (
        <TB label="Record a voice note" on={onRecord}>
          <Mic {...s} />
        </TB>
      ) : null}
      <span className="tb__spacer" />
      <TB label="Undo" on={() => c().undo().run()} disabled={!editor.can().undo()}>
        <Undo2 {...s} />
      </TB>
      <TB label="Redo" on={() => c().redo().run()} disabled={!editor.can().redo()}>
        <Redo2 {...s} />
      </TB>
      <LinkDialog editor={editor} open={linkOpen} onClose={() => setLinkOpen(false)} />
    </div>
  );
}

/**
 * Rich text editor for one note. Re-mount (key by note id) to switch notes.
 * onChange receives the document JSON, debounced.
 */
export function NoteEditor({ initialContent, onChange, onReady, editable = true, linkSource = null, media = null, autoRecord = false }) {
  const timer = useRef(null);
  const latest = useRef(onChange);
  latest.current = onChange;
  const toast = useToast();
  const fileRef = useRef(null);
  const [recording, setRecording] = useState(false);
  const mediaRef = useRef(media);
  mediaRef.current = media;
  const editorRef = useRef(null);

  // Upload images, then insert them where the cursor (or the drop) was.
  const insertImages = useCallback(
    async (files, pos) => {
      const m = mediaRef.current;
      const ed = editorRef.current;
      if (!m || !ed) return;
      const images = Array.from(files).filter((f) => f.type.startsWith('image/'));
      if (!images.length) return;
      const busy = toast.push(images.length === 1 ? 'Uploading image' : `Uploading ${images.length} images`, { durationMs: 60000 });
      for (const file of images) {
        try {
          const src = await m.upload(file);
          // Insert the image with an empty line after it, so typing continues below instead of replacing it.
          const nodes = [{ type: 'image', attrs: { src, alt: file.name.replace(/\.[^.]+$/, '') } }, { type: 'paragraph' }];
          const chain = ed.chain().focus();
          if (typeof pos === 'number') chain.insertContentAt(pos, nodes);
          else chain.insertContent(nodes);
          chain.run();
        } catch (err) {
          toast.push(err.message || 'Could not upload the image', { tone: 'error' });
        }
      }
      toast.dismiss(busy);
    },
    [toast]
  );

  const editor = useEditor({
    extensions: buildExtensions({ editable, linkSource }),
    content: initialContent,
    editable,
    editorProps: {
      attributes: { class: 'prose', spellcheck: 'true', 'aria-label': 'Note body' },
      handlePaste: (view, event) => {
        const files = event.clipboardData?.files;
        if (!mediaRef.current || !files?.length || !Array.from(files).some((f) => f.type.startsWith('image/'))) return false;
        event.preventDefault();
        insertImages(files);
        return true;
      },
      handleDrop: (view, event, slice, moved) => {
        const files = event.dataTransfer?.files;
        if (moved || !mediaRef.current || !files?.length || !Array.from(files).some((f) => f.type.startsWith('image/'))) return false;
        event.preventDefault();
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
        insertImages(files, at?.pos);
        return true;
      },
    },
    onUpdate: ({ editor: ed }) => {
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => latest.current?.(ed.getJSON()), 300);
    },
  });

  useEffect(() => {
    editorRef.current = editor;
    if (editor) onReady?.(editor);
  }, [editor, onReady]);

  // The slash menu asks for an image or a recording through DOM events.
  useEffect(() => {
    if (!editor || !media) return undefined;
    const dom = editor.view.dom;
    const pick = () => fileRef.current?.click();
    const rec = () => setRecording(true);
    dom.addEventListener('memora:image', pick);
    dom.addEventListener('memora:record', rec);
    return () => {
      dom.removeEventListener('memora:image', pick);
      dom.removeEventListener('memora:record', rec);
    };
  }, [editor, media]);

  const autoStarted = useRef(false);
  useEffect(() => {
    if (editor && autoRecord && media && canRecord && !autoStarted.current) {
      autoStarted.current = true;
      setRecording(true);
    }
  }, [editor, autoRecord, media]);

  const saveRecording = useCallback(
    async ({ blob, duration, peaks, transcript }) => {
      const m = mediaRef.current;
      const ed = editorRef.current;
      if (!m || !ed) throw new Error('The editor closed before the voice note was saved');
      const src = await m.upload(blob);
      const content = [{ type: 'audioClip', attrs: { src, duration: Math.round(duration * 10) / 10, peaks } }];
      if (transcript) content.push({ type: 'paragraph', content: [{ type: 'text', text: transcript }] });
      else content.push({ type: 'paragraph' });
      ed.chain().focus().insertContent(content).run();
    },
    []
  );

  // Flush the last pending change when the editor unmounts.
  useEffect(
    () => () => {
      if (timer.current && editor && !editor.isDestroyed) {
        window.clearTimeout(timer.current);
        latest.current?.(editor.getJSON());
      }
    },
    [editor]
  );

  useEffect(() => {
    if (editor && editor.isEditable !== editable) editor.setEditable(editable);
  }, [editor, editable]);

  if (!editor) return null;

  return (
    <div className="ed">
      {editable ? (
        <Toolbar
          editor={editor}
          onImage={media ? () => fileRef.current?.click() : null}
          onRecord={media && canRecord ? () => setRecording(true) : null}
        />
      ) : null}
      <EditorContent editor={editor} />
      {editable && media ? (
        <>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            multiple
            hidden
            onChange={(e) => {
              insertImages(e.target.files);
              e.target.value = '';
            }}
          />
          <VoiceRecorder open={recording} onClose={() => setRecording(false)} onSave={saveRecording} />
        </>
      ) : null}
    </div>
  );
}
