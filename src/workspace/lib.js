// Shared helpers for the workspace UI.

// Note paper colours. Any palette name or a #rrggbb colour can be stored.
export const NOTE_COLORS = [
  { id: 'cream', label: 'Paper', tint: null },
  { id: 'sun', label: 'Butter', tint: 'var(--note-sun)' },
  { id: 'orange', label: 'Apricot', tint: 'var(--note-orange)' },
  { id: 'pink', label: 'Rose', tint: 'var(--note-pink)' },
  { id: 'lavender', label: 'Lilac', tint: 'var(--note-lavender)' },
  { id: 'sky', label: 'Sky', tint: 'var(--note-sky)' },
  { id: 'mint', label: 'Mint', tint: 'var(--note-mint)' },
];

const EXTRA_TINTS = {
  red: 'var(--note-red)',
  cyan: 'var(--note-cyan)',
  teal: 'var(--note-teal)',
  green: 'var(--note-green)',
  indigo: 'var(--note-indigo)',
  white: null,
};

export function noteTint(colorId) {
  if (!colorId) return null;
  if (/^#[0-9a-f]{6}$/i.test(colorId)) return colorId;
  const found = NOTE_COLORS.find((c) => c.id === colorId);
  if (found) return found.tint;
  return EXTRA_TINTS[colorId] ?? null;
}

// Folder colours: 'paper' is the folder body, 'dot' marks it in lists.
export const FOLDER_COLORS = [
  { id: 'peach', label: 'Coral', paper: '#f8c3ae', dot: '#e8795a' },
  { id: 'yellow', label: 'Butter', paper: '#f5e1a0', dot: '#c9a23a' },
  { id: 'green', label: 'Sage', paper: '#cfe3b8', dot: '#6a9a4a' },
  { id: 'mint', label: 'Mint', paper: '#bfe9d3', dot: '#4fa880' },
  { id: 'teal', label: 'Teal', paper: '#b5e0d6', dot: '#3f9a85' },
  { id: 'cyan', label: 'Pool', paper: '#b6e2ee', dot: '#3f99b0' },
  { id: 'blue', label: 'Sky', paper: '#c0d6f1', dot: '#5b8fc7' },
  { id: 'indigo', label: 'Iris', paper: '#c9ccf1', dot: '#5e68b8' },
  { id: 'lavender', label: 'Lilac', paper: '#dccff3', dot: '#8a78c2' },
  { id: 'pink', label: 'Rose', paper: '#f4c6d6', dot: '#c66f8c' },
  { id: 'red', label: 'Brick', paper: '#f1b7ad', dot: '#c2574a' },
];

export function folderDot(color) {
  return FOLDER_COLORS.find((c) => c.id === color)?.dot || '#a8978c';
}

export function folderPaper(color) {
  return FOLDER_COLORS.find((c) => c.id === color)?.paper || '#e6dccf';
}

const rtf = typeof Intl !== 'undefined' && Intl.RelativeTimeFormat ? new Intl.RelativeTimeFormat('en', { numeric: 'auto' }) : null;

export function relativeTime(iso) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const diff = (Date.now() - t) / 1000;
  if (diff < 45) return 'Just now';
  if (diff < 3600) return `${Math.round(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.round(diff / 3600)}h ago`;
  if (diff < 86400 * 2) return rtf ? capitalize(rtf.format(-1, 'day')) : 'Yesterday';
  if (diff < 86400 * 6) return new Date(t).toLocaleDateString('en', { weekday: 'short' });
  const d = new Date(t);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString('en', { day: 'numeric', month: 'short', year: sameYear ? undefined : 'numeric' });
}

/** relativeTime for use mid-sentence: "edited just now", "edited 3 Dec". */
export function inlineTime(iso) {
  const r = relativeTime(iso);
  return /^(Just now|Yesterday)$/.test(r) ? r.toLowerCase() : r;
}

export function fullDate(iso) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' });
}

function capitalize(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

export function textOf(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(textOf).join(' ');
  if (node.type === 'text') return node.text || '';
  if (node.type === 'noteLink') return node.attrs?.title || '';
  if (node.content) return node.content.map(textOf).join(node.type === 'doc' ? '\n' : ' ');
  return '';
}

export function wordCount(content) {
  const t = textOf(content).trim();
  return t ? t.split(/\s+/).length : 0;
}

// First few tasks in a note, for card previews.
export function firstTasks(content, max = 3) {
  const out = [];
  const walk = (n) => {
    if (!n || out.length >= max) return;
    if (n.type === 'taskItem') {
      out.push({ text: textOf(n).trim(), done: Boolean(n.attrs?.checked) });
      return;
    }
    (n.content || []).forEach(walk);
  };
  walk(content);
  return out.filter((t) => t.text);
}

export function displayTitle(note) {
  return (note?.title || '').trim() || 'Untitled';
}

/** Rank notes against a query: title prefix > title contains > body contains. */
export function searchNotes(notes, query, limit = 20) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const terms = q.split(/\s+/).filter(Boolean);
  const scored = [];
  for (const n of notes) {
    const title = (n.title || '').toLowerCase();
    const hay = n.searchText || title;
    if (!terms.every((t) => hay.includes(t))) continue;
    let score = 0;
    if (title.startsWith(q)) score += 100;
    else if (title.includes(q)) score += 60;
    terms.forEach((t) => {
      if (title.includes(t)) score += 10;
    });
    score += Math.max(0, 10 - (Date.now() - new Date(n.updatedAt).getTime()) / 86400000 / 3);
    scored.push({ n, score });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.n);
}

/** A short excerpt around the first match of the query in the note text. */
export function matchSnippet(note, query, radius = 48) {
  const q = query.trim().toLowerCase().split(/\s+/)[0];
  const text = textOf(note.content).replace(/\s+/g, ' ').trim();
  if (!q || !text) return '';
  const i = text.toLowerCase().indexOf(q);
  if (i < 0) return '';
  const start = Math.max(0, i - radius);
  const end = Math.min(text.length, i + q.length + radius);
  return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`;
}

export function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}
