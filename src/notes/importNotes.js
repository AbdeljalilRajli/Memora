import { marked } from 'marked';
import { getSchema } from '@tiptap/core';
import { DOMParser as PMDOMParser } from '@tiptap/pm/model';
import { buildExtensions } from '../editor/NoteEditor';
import { normalizeTags } from './NotesProvider';

// Turns Markdown, plain text, HTML and Evernote (.enex) files into Memora notes.
// Everything goes through the editor's own schema, so only the blocks Memora supports survive:
// scripts, styles, iframes and unknown attributes are dropped on the way in.

export const IMPORT_ACCEPT = '.md,.markdown,.mdown,.txt,.html,.htm,.enex';
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

let schema = null;
const getNoteSchema = () => {
  if (!schema) schema = getSchema(buildExtensions({ editable: false }));
  return schema;
};

const SAFE_URL = /^(https?:|mailto:)/i;

function cleanDom(root) {
  root.querySelectorAll('script, style, iframe, object, embed, form, link, meta, noscript').forEach((el) => el.remove());

  // Links and images must point at the web. Local paths from an export cannot be reached, so they go.
  root.querySelectorAll('a[href]').forEach((a) => {
    if (!SAFE_URL.test(a.getAttribute('href') || '')) a.removeAttribute('href');
  });
  root.querySelectorAll('img').forEach((img) => {
    if (!/^https:/i.test(img.getAttribute('src') || '')) img.remove();
  });
  // A paragraph that only held a removed picture would leave a blank line.
  root.querySelectorAll('p').forEach((p) => {
    if (!p.textContent.trim() && !p.querySelector('img, br')) p.remove();
  });
  // Markdown code blocks end with a newline the editor would show as an empty line.
  root.querySelectorAll('pre code').forEach((code) => {
    code.textContent = code.textContent.replace(/\n$/, '');
  });

  // Markdown task lists ("- [ ] item") arrive as list items with a checkbox; make them Memora task lists.
  root.querySelectorAll('ul').forEach((ul) => {
    const items = Array.from(ul.children).filter((li) => li.tagName === 'LI');
    if (!items.length || !items.every((li) => li.querySelector(':scope > input[type="checkbox"], :scope > p > input[type="checkbox"]'))) return;
    ul.setAttribute('data-type', 'taskList');
    items.forEach((li) => {
      const box = li.querySelector('input[type="checkbox"]');
      li.setAttribute('data-type', 'taskItem');
      li.setAttribute('data-checked', box.checked || box.hasAttribute('checked') ? 'true' : 'false');
      box.remove();
      if (!li.querySelector(':scope > p')) {
        const p = li.ownerDocument.createElement('p');
        while (li.firstChild && !(li.firstChild.nodeType === 1 && /^(UL|OL)$/.test(li.firstChild.tagName))) p.appendChild(li.firstChild);
        li.insertBefore(p, li.firstChild);
      }
    });
  });

  // Evernote's own checkboxes.
  root.querySelectorAll('en-todo').forEach((todo) => {
    const box = todo.ownerDocument.createElement('span');
    box.textContent = todo.getAttribute('checked') === 'true' ? '[x] ' : '[ ] ';
    todo.replaceWith(box);
  });
  root.querySelectorAll('en-media, en-crypt').forEach((el) => el.remove());
}

// Parsed into a separate document with no window, so nothing in the file loads or runs, not even an onerror handler.
const inertBody = (html) => new window.DOMParser().parseFromString(`<!doctype html><body>${html}`, 'text/html');

function htmlToDoc(html) {
  const container = inertBody(html).body;
  cleanDom(container);
  const doc = PMDOMParser.fromSchema(getNoteSchema()).parse(container).toJSON();
  if (!doc.content?.length) doc.content = [{ type: 'paragraph' }];
  return doc;
}

function splitFrontMatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
  if (!m) return { body: text, tags: [], title: '' };
  const meta = m[1];
  const tags = [];
  let title = '';
  const inline = /^tags:\s*\[(.*)\]\s*$/m.exec(meta);
  if (inline) tags.push(...inline[1].split(',').map((t) => t.trim().replace(/^['"]|['"]$/g, '')));
  else {
    const block = /^tags:\s*\n((?:\s*-\s*.+\n?)+)/m.exec(meta);
    if (block) tags.push(...block[1].split('\n').map((l) => l.replace(/^\s*-\s*/, '').trim().replace(/^['"]|['"]$/g, '')));
    const single = /^tags:\s*([^\n[]+)$/m.exec(meta);
    if (!block && single) tags.push(...single[1].split(/[,\s]+/));
  }
  const t = /^title:\s*(.+)$/m.exec(meta);
  if (t) title = t[1].trim().replace(/^['"]|['"]$/g, '');
  return { body: text.slice(m[0].length), tags: tags.filter(Boolean), title };
}

// Notion adds a 32-character id to exported file names: "Trip plan 1a2b3c….md".
const titleFromName = (name) =>
  name
    .replace(/\.[^.]+$/, '')
    .replace(/\s+[0-9a-f]{32}$/i, '')
    .replace(/[_]+/g, ' ')
    .trim();

/** Pulls a leading H1 out of the document and uses it as the title. */
function liftTitle(doc, fallback) {
  const first = doc.content?.[0];
  if (first?.type === 'heading' && first.attrs?.level === 1) {
    const text = (first.content || []).map((n) => n.text || '').join('').trim();
    if (text) {
      const rest = doc.content.slice(1);
      return { title: text, content: { ...doc, content: rest.length ? rest : [{ type: 'paragraph' }] } };
    }
  }
  return { title: fallback, content: doc };
}

function fromMarkdown(text, name) {
  const { body, tags, title } = splitFrontMatter(text);
  const html = marked.parse(body, { gfm: true, breaks: false, async: false });
  const lifted = liftTitle(htmlToDoc(html), title || titleFromName(name));
  return [{ ...lifted, tags: normalizeTags(tags) }];
}

function fromPlainText(text, name) {
  const paras = text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => ({ type: 'paragraph', content: [{ type: 'text', text: p.replace(/\n/g, ' ') }] }));
  return [{ title: titleFromName(name), content: { type: 'doc', content: paras.length ? paras : [{ type: 'paragraph' }] }, tags: [] }];
}

function fromHtml(text, name) {
  const parsed = new window.DOMParser().parseFromString(text, 'text/html');
  const h1 = parsed.querySelector('title')?.textContent?.trim();
  const body = parsed.body?.innerHTML ?? text;
  const lifted = liftTitle(htmlToDoc(body), h1 || titleFromName(name));
  return [{ ...lifted, tags: [] }];
}

function fromEnex(text) {
  const xml = new window.DOMParser().parseFromString(text, 'application/xml');
  if (xml.querySelector('parsererror')) throw new Error('This Evernote file could not be read');
  return Array.from(xml.querySelectorAll('note')).map((n) => {
    const title = n.querySelector('title')?.textContent?.trim() || 'Untitled';
    const tags = Array.from(n.querySelectorAll('tag')).map((t) => t.textContent);
    const enml = n.querySelector('content')?.textContent || '';
    const inner = /<en-note[^>]*>([\s\S]*)<\/en-note>/i.exec(enml)?.[1] ?? enml;
    const created = n.querySelector('created')?.textContent;
    return { title, content: htmlToDoc(inner), tags: normalizeTags(tags), created };
  });
}

/** Reads the files and returns [{ title, content, tags, source }] ready for createNote. */
export async function parseImportFiles(files) {
  const notes = [];
  const skipped = [];
  for (const file of Array.from(files)) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (file.size > MAX_IMPORT_BYTES) {
      skipped.push(`${file.name} is over 5 MB`);
      continue;
    }
    try {
      const text = await file.text();
      let parsed;
      if (['md', 'markdown', 'mdown'].includes(ext)) parsed = fromMarkdown(text, file.name);
      else if (ext === 'txt') parsed = fromPlainText(text, file.name);
      else if (ext === 'html' || ext === 'htm') parsed = fromHtml(text, file.name);
      else if (ext === 'enex') parsed = fromEnex(text);
      else {
        skipped.push(`${file.name} is not a supported file`);
        continue;
      }
      parsed.forEach((p) => notes.push({ ...p, title: (p.title || 'Untitled').slice(0, 200), source: file.name }));
    } catch (err) {
      skipped.push(`${file.name}: ${err.message || 'could not be read'}`);
    }
  }
  return { notes, skipped };
}
