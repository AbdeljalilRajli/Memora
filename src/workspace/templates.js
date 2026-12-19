// Starter templates. Each builds a fresh Tiptap document so dates are current.

const text = (t, marks) => (marks ? { type: 'text', text: t, marks } : { type: 'text', text: t });
// Tiptap rejects empty text nodes, so empty strings become an empty paragraph.
const p = (...parts) => {
  const content = parts.filter((x) => x !== '' && x != null).map((x) => (typeof x === 'string' ? text(x) : x));
  return content.length ? { type: 'paragraph', content } : { type: 'paragraph' };
};
const h = (level, t) => ({ type: 'heading', attrs: { level }, content: [text(t)] });
const bold = (t) => text(t, [{ type: 'bold' }]);
const tasks = (...items) => ({
  type: 'taskList',
  content: items.map((t) => ({ type: 'taskItem', attrs: { checked: false }, content: [p(t)] })),
});
const bullets = (...items) => ({
  type: 'bulletList',
  content: items.map((t) => ({ type: 'listItem', content: [p(t)] })),
});
const quote = (t) => ({ type: 'blockquote', content: [p(t)] });
const doc = (...content) => ({ type: 'doc', content });

const today = () => new Date().toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDay = () => new Date().toLocaleDateString('en', { day: 'numeric', month: 'short' });

function weekLabel() {
  const d = new Date();
  const monday = new Date(d);
  monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return monday.toLocaleDateString('en', { day: 'numeric', month: 'short' });
}

export const TEMPLATES = [
  {
    id: 'meeting',
    name: 'Meeting notes',
    blurb: 'Agenda, notes, decisions and next steps',
    color: 'sky',
    tags: ['meeting'],
    title: () => `Meeting, ${shortDay()}`,
    build: () =>
      doc(
        p(bold('Attendees: ')),
        h(2, 'Agenda'),
        bullets('', ''),
        h(2, 'Notes'),
        p(),
        h(2, 'Decisions'),
        bullets(''),
        h(2, 'Next steps'),
        tasks('', '')
      ),
  },
  {
    id: 'journal',
    name: 'Daily journal',
    blurb: 'Three priorities, a log and one good thing',
    color: 'sun',
    tags: ['journal'],
    title: () => today(),
    build: () =>
      doc(
        h(2, 'Top three today'),
        tasks('', '', ''),
        h(2, 'Log'),
        p(),
        h(2, 'One good thing'),
        p()
      ),
  },
  {
    id: 'reading',
    name: 'Reading notes',
    blurb: 'Summary, quotes and what to do with it',
    color: 'lavender',
    tags: ['reading'],
    title: () => 'Book title',
    build: () =>
      doc(
        p(bold('Author: ')),
        p(bold('Finished: ')),
        h(2, 'In one paragraph'),
        p(),
        h(2, 'Passages worth keeping'),
        quote(''),
        h(2, 'What I will do differently'),
        bullets('')
      ),
  },
  {
    id: 'recipe',
    name: 'Recipe',
    blurb: 'Ingredients as a checklist, then the method',
    color: 'orange',
    tags: ['recipe'],
    title: () => 'Recipe name',
    build: () =>
      doc(
        p(bold('Serves: ')),
        p(bold('Time: ')),
        h(2, 'Ingredients'),
        tasks('', '', ''),
        h(2, 'Method'),
        { type: 'orderedList', content: [{ type: 'listItem', content: [p()] }, { type: 'listItem', content: [p()] }] },
        h(2, 'Next time'),
        p()
      ),
  },
  {
    id: 'project',
    name: 'Project plan',
    blurb: 'Goal, scope, milestones and open questions',
    color: 'mint',
    tags: ['project'],
    title: () => 'Project name',
    build: () =>
      doc(
        h(2, 'Goal'),
        p(),
        h(2, 'In scope'),
        bullets(''),
        h(2, 'Out of scope'),
        bullets(''),
        h(2, 'Milestones'),
        tasks('', '', ''),
        h(2, 'Open questions'),
        bullets('')
      ),
  },
  {
    id: 'weekly',
    name: 'Weekly review',
    blurb: 'What shipped, what stalled, what is next',
    color: 'pink',
    tags: ['review'],
    title: () => `Week of ${weekLabel()}`,
    build: () =>
      doc(
        h(2, 'What went well'),
        bullets(''),
        h(2, 'What got stuck'),
        bullets(''),
        h(2, 'Next week'),
        tasks('', '', '')
      ),
  },
];

/** Overrides for createNote. */
export function fromTemplate(template, extra = {}) {
  return {
    title: template.title(),
    content: template.build(),
    colorId: template.color,
    tags: [...template.tags],
    ...extra,
  };
}
