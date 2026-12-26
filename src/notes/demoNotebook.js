import { v4 as uuidv4 } from 'uuid';
import { supabase } from '../lib/supabaseClient';
import { getCaptchaToken } from '../auth/captcha';

// The live demo: every visitor gets a private, throwaway account (Supabase anonymous sign-in)
// with this sample notebook already in it. Demo accounts are deleted by a daily database job.

const text = (t, marks) => (marks ? { type: 'text', text: t, marks } : { type: 'text', text: t });
const p = (...parts) => {
  const content = parts.filter((x) => x !== '' && x != null).map((x) => (typeof x === 'string' ? text(x) : x));
  return content.length ? { type: 'paragraph', content } : { type: 'paragraph' };
};
const h = (level, t) => ({ type: 'heading', attrs: { level }, content: [text(t)] });
const b = (t) => text(t, [{ type: 'bold' }]);
const i = (t) => text(t, [{ type: 'italic' }]);
const code = (t) => text(t, [{ type: 'code' }]);
const link = (t, href) => text(t, [{ type: 'link', attrs: { href, target: '_blank', rel: 'noopener noreferrer nofollow' } }]);
const tasks = (...items) => ({
  type: 'taskList',
  content: items.map(([t, checked]) => ({ type: 'taskItem', attrs: { checked: Boolean(checked) }, content: [p(t)] })),
});
const bullets = (...items) => ({ type: 'bulletList', content: items.map((t) => ({ type: 'listItem', content: [p(...[].concat(t))] })) });
const numbered = (...items) => ({ type: 'orderedList', attrs: { start: 1 }, content: items.map((t) => ({ type: 'listItem', content: [p(t)] })) });
const quote = (...lines) => ({ type: 'blockquote', content: lines.map((l) => p(l)) });
const codeBlock = (language, t) => ({ type: 'codeBlock', attrs: { language }, content: [text(t)] });
const noteLink = (id, title) => ({ type: 'noteLink', attrs: { id, title } });
const doc = (...content) => ({ type: 'doc', content });

function plainText(node) {
  if (!node) return '';
  if (Array.isArray(node)) return node.map(plainText).join(' ');
  if (node.type === 'text') return node.text || '';
  if (node.type === 'noteLink') return node.attrs?.title || '';
  return node.content ? node.content.map(plainText).join(' ') : '';
}

const ago = (hours) => new Date(Date.now() - hours * 3600 * 1000).toISOString();

function buildNotebook() {
  const F = {
    research: uuidv4(),
    writing: uuidv4(),
    work: uuidv4(),
    home: uuidv4(),
  };
  const N = {
    tour: uuidv4(),
    interviews: uuidv4(),
    synthesis: uuidv4(),
    reading: uuidv4(),
    essay: uuidv4(),
    ideas: uuidv4(),
    launch: uuidv4(),
    standup: uuidv4(),
    snippets: uuidv4(),
    trip: uuidv4(),
    recipes: uuidv4(),
  };

  const folders = [
    { id: F.research, name: 'Research', color: 'blue' },
    { id: F.writing, name: 'Writing', color: 'peach' },
    { id: F.work, name: 'Work', color: 'green' },
    { id: F.home, name: 'Home', color: 'lavender' },
  ];

  const notes = [
    {
      id: N.tour,
      title: 'Start here: a two minute tour',
      color: 'sun',
      starred: true,
      tags: ['guide'],
      hours: 0.1,
      content: doc(
        p('This is a demo notebook with a few sample notes and folders. Change anything you like: it is your own copy, and it is deleted after 24 hours.'),
        h(2, 'Try these'),
        tasks(
          ['Open a sample note', true],
          ['Press Ctrl K (⌘K on a Mac) and type “interview” to find a note by a word inside it'],
          ['Type / on an empty line to add a checklist, a heading or a code block'],
          ['Drag a note card onto a folder in the sidebar'],
          ['Collapse the sidebar with the button next to the logo'],
          ['Open a note’s history from its menu to see older versions']
        ),
        h(2, 'Linked notes'),
        p('Type [[ to link to another note. This one points at ', noteLink(N.synthesis, 'Interview synthesis'), ', and that note lists this one under “Linked from”.'),
        quote('Sharing links, images and voice clips need a free account, so they are switched off in the demo.')
      ),
    },
    {
      id: N.interviews,
      title: 'Interview notes, round 2',
      color: 'pink',
      folder: F.research,
      starred: true,
      tags: ['interviews', 'research'],
      hours: 2,
      content: doc(
        p(b('Who: '), 'seven people who take notes every day: two students, three product people, a nurse and a lawyer.'),
        h(2, 'What we heard'),
        bullets(
          'Five of seven keep a second app only for quick capture, then forget to move things over',
          'Everyone searches by a phrase they remember, never by folder',
          ['“I don’t organise, I ', i('dig'), '.” (P4)'],
          'Folders feel like homework when you have to choose one before writing'
        ),
        h(2, 'Follow-ups'),
        tasks(['Send thank-you notes', true], ['Tag every quote by theme'], ['Book round 3 with two more nurses'])
      ),
    },
    {
      id: N.synthesis,
      title: 'Interview synthesis',
      color: 'lavender',
      folder: F.research,
      tags: ['research'],
      hours: 5,
      content: doc(
        p('Built from ', noteLink(N.interviews, 'Interview notes, round 2'), '. Three themes came up in almost every conversation.'),
        numbered('Capture has to be instant. Any choice before typing loses the thought', 'Search is the real filing system', 'People trust a tool that never loses a word'),
        h(2, 'What this means for us'),
        p('Let people write first and file later. Make search reach into the text of every note, not only titles.'),
        quote('“If I can find it in two seconds, I don’t care where it lives.”')
      ),
    },
    {
      id: N.reading,
      title: 'Reading list',
      color: 'sky',
      folder: F.research,
      tags: ['reading'],
      hours: 26,
      content: doc(
        p('Things to read before the next planning cycle.'),
        tasks(
          ['How to Take Smart Notes, Sönke Ahrens', true],
          ['The Shape of Design, Frank Chimero'],
          ['Working in Public, Nadia Eghbal'],
          ['Four Thousand Weeks, Oliver Burkeman']
        ),
        p('Articles: ', link('Evergreen notes', 'https://notes.andymatuschak.org/Evergreen_notes'), '.')
      ),
    },
    {
      id: N.essay,
      title: 'Draft: on keeping a commonplace book',
      color: 'cream',
      folder: F.writing,
      tags: ['essay', 'draft'],
      hours: 20,
      content: doc(
        h(1, 'On keeping a commonplace book'),
        p('For a few hundred years, readers copied the lines that struck them into a single notebook. Not to file them, but to meet them again.'),
        p('The habit worked because the book was always at hand and never asked where something belonged. You wrote, and later you leafed.'),
        h(2, 'Outline'),
        bullets('Where the habit came from', 'Why it faded', 'What a digital version gets wrong', 'A small proposal'),
        p(i('Next: find two good examples for section two.'))
      ),
    },
    {
      id: N.ideas,
      title: 'Essay ideas',
      color: 'orange',
      folder: F.writing,
      tags: ['ideas'],
      hours: 72,
      content: doc(
        bullets(
          'Why we re-read the same five books',
          'Notes as conversations with a past self',
          'The case for writing by hand once a week',
          ['Follow-up to ', noteLink(N.essay, 'Draft: on keeping a commonplace book')]
        )
      ),
    },
    {
      id: N.launch,
      title: 'Launch checklist',
      color: 'mint',
      folder: F.work,
      starred: true,
      tags: ['launch', 'work'],
      hours: 8,
      content: doc(
        p(b('Target: '), 'Thursday, 10:00'),
        h(2, 'Before'),
        tasks(['Freeze copy on the landing page', true], ['Final pass on onboarding emails', true], ['Load test the sync endpoint'], ['Write the changelog post']),
        h(2, 'On the day'),
        tasks(['Flip the feature flag'], ['Post in the community'], ['Watch error rates for an hour']),
        h(2, 'After'),
        tasks(['Retro on Monday'])
      ),
    },
    {
      id: N.standup,
      title: 'Weekly standup',
      color: 'cream',
      folder: F.work,
      tags: ['meeting', 'work'],
      hours: 30,
      content: doc(
        h(2, 'Done'),
        bullets('Shipped tag filters', 'Fixed the offline save bug on Safari'),
        h(2, 'Next'),
        bullets('Version history polish', 'Start on the import flow'),
        h(2, 'Blocked'),
        p('Waiting on copy for the pricing page.')
      ),
    },
    {
      id: N.snippets,
      title: 'Useful snippets',
      color: 'cream',
      folder: F.work,
      tags: ['code'],
      hours: 100,
      content: doc(
        p('Small things I keep looking up.'),
        h(3, 'Undo the last commit but keep the changes'),
        codeBlock('bash', 'git reset --soft HEAD~1'),
        h(3, 'Debounce'),
        codeBlock(
          'javascript',
          'export function debounce(fn, ms = 300) {\n  let t;\n  return (...args) => {\n    clearTimeout(t);\n    t = setTimeout(() => fn(...args), ms);\n  };\n}'
        ),
        p('Inline code works too: ', code('npm run build'), '.')
      ),
    },
    {
      id: N.trip,
      title: 'Lisbon, long weekend',
      color: 'sun',
      folder: F.home,
      tags: ['travel'],
      hours: 50,
      content: doc(
        h(2, 'Packing'),
        tasks(['Passport', true], ['Charger and adapter'], ['Light jacket'], ['Walking shoes']),
        h(2, 'Places'),
        bullets('Miradouro da Senhora do Monte at sunset', 'LX Factory on Sunday morning', 'Tram 28, early, before the queues'),
        h(2, 'Budget'),
        p('Flights 180, stay 3 nights 320, food and trams about 200.')
      ),
    },
    {
      id: N.recipes,
      title: 'Weeknight dinners',
      color: 'pink',
      folder: F.home,
      tags: ['recipes'],
      hours: 140,
      content: doc(
        h(2, 'Lemon pasta, 15 minutes'),
        numbered('Boil spaghetti, keep a cup of the water', 'Melt butter with lemon zest and black pepper', 'Toss with the pasta, parmesan and a splash of the water'),
        h(2, 'To try'),
        bullets('Miso aubergine', 'Chickpea curry with spinach')
      ),
    },
  ];

  return { folders, notes };
}

/** Puts the sample folders and notes into a fresh demo account. */
export async function seedDemoNotebook(userId) {
  const { folders, notes } = buildNotebook();

  const { error: folderError } = await supabase.from('folders').insert(folders.map((f) => ({ ...f, user_id: userId })));
  if (folderError) throw folderError;

  const rows = notes.map((n) => ({
    id: n.id,
    user_id: userId,
    title: n.title,
    description: plainText(n.content).replace(/\s+/g, ' ').trim().slice(0, 1000),
    content: n.content,
    color: n.color,
    folder_id: n.folder || null,
    starred: Boolean(n.starred),
    tags: n.tags,
    created_at: ago(n.hours + 24),
    updated_at: ago(n.hours),
  }));
  let { error } = await supabase.from('notes').insert(rows);
  // Before the tags migration has run, insert without tags.
  if (error && ['42703', 'PGRST204'].includes(error.code)) {
    ({ error } = await supabase.from('notes').insert(rows.map((r) => { const { tags: _tags, ...rest } = r; return rest; })));
  }
  if (error) throw error;
}

/** Signs the visitor into a fresh demo account and fills it with the sample notebook. */
export async function startDemo() {
  const notHuman = 'We could not check that you are human. Turn off any ad blocker for this page and try again';
  let captchaToken;
  try {
    captchaToken = await getCaptchaToken();
  } catch {
    throw new Error(notHuman);
  }
  const { data, error } = await supabase.auth.signInAnonymously({ options: { data: { demo: true }, captchaToken } });
  if (error) {
    const msg = String(error.message || '').toLowerCase();
    if (msg.includes('captcha')) throw new Error(notHuman);
    if (msg.includes('anonymous') && msg.includes('disabled')) throw new Error('The live demo is not switched on yet');
    if (msg.includes('rate limit') || msg.includes('too many')) throw new Error('A lot of people are trying the demo. Wait a minute and try again');
    throw new Error('Could not start the demo. Try again');
  }
  try {
    await seedDemoNotebook(data.user.id);
  } catch (err) {
    // The demo still works with an empty notebook.
    console.error('Could not add the sample notes:', err);
  }
  return data.user;
}

export const isDemoUser = (user) => Boolean(user?.is_anonymous);
