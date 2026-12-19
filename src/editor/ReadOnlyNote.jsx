import React, { useMemo } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import { buildExtensions } from './NoteEditor';

export function ReadOnlyNote({ content }) {
  const extensions = useMemo(() => buildExtensions({ editable: false }), []);
  const editor = useEditor({
    extensions,
    editable: false,
    content,
    editorProps: { attributes: { class: 'prose is-readonly' } },
  });
  if (!editor) return null;
  return <EditorContent editor={editor} />;
}
