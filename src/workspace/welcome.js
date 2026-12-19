// Content for the optional quick-tour note offered to new users.
const p = (text) => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] });
const h = (level, text) => ({ type: 'heading', attrs: { level }, content: [{ type: 'text', text }] });
const task = (text, checked = false) => ({
  type: 'taskItem',
  attrs: { checked },
  content: [p(text)],
});

export const WELCOME_NOTE = () => ({
  title: 'A quick tour of Memora',
  colorId: 'sun',
  content: {
    type: 'doc',
    content: [
      p('This note shows the basics. Edit it, tick the boxes, or move it to the trash when you are done.'),
      h(2, 'Writing'),
      p('Type / at the start of a line to add a heading, a list, a checklist, a quote or a code block. Markdown shortcuts work too: # for a heading, - for a list, [ ] for a task.'),
      { type: 'taskList', content: [task('Write a note', true), task('Try / to add a checklist'), task('Star a note you open often')] },
      h(2, 'Finding'),
      p('Press Ctrl K (⌘K on a Mac) from anywhere and type a few letters of a title or a sentence inside a note. Arrow keys move, Enter opens.'),
      h(2, 'Organising'),
      p('Open a note’s menu to star it, give it a colour, move it into a folder, share a read-only link or export it.'),
      h(2, 'Focus'),
      p('Ctrl \\ hides the sidebar. Long notes show an outline of their headings on the right.'),
    ],
  },
});
