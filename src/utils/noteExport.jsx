import TurndownService from 'turndown';
import { generateHTML, generateJSON, generateText } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Typography from '@tiptap/extension-typography';
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight';
import { createLowlight, common } from 'lowlight';

const lowlight = createLowlight(common);

function downloadBlob({ blob, filename }) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

function getExportExtensions() {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4] },
      codeBlock: false,
    }),
    Typography,
    Underline,
    Link.configure({
      openOnClick: true,
      autolink: true,
      linkOnPaste: true,
      protocols: ['http', 'https', 'mailto'],
    }),
    TaskList,
    TaskItem.configure({
      nested: true,
    }),
    CodeBlockLowlight.configure({
      lowlight,
    }),
  ];
}

function fallbackTextFromJson(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(fallbackTextFromJson).join('');

  if (node.type === 'text') return node.text || '';

  const blockTypes = new Set(['paragraph', 'heading', 'blockquote', 'listItem', 'codeBlock']);
  const needsBreakBefore = blockTypes.has(node.type);

  const inner = node.content ? node.content.map(fallbackTextFromJson).join('') : '';
  if (!inner) return '';

  if (needsBreakBefore) {
    return `${inner}\n`;
  }

  return inner;
}

// Always render through the editor schema, so legacy HTML strings are reduced to known-safe markup.
function ensureHtml(editorContent) {
  if (!editorContent) return '';
  try {
    const exts = getExportExtensions();
    const json = typeof editorContent === 'string' ? generateJSON(editorContent, exts) : editorContent;
    return generateHTML(json, exts);
  } catch {
    return '';
  }
}

function ensureText(editorContent) {
  if (!editorContent) return '';
  if (typeof editorContent === 'string') {
    // DOMParser builds an inert document: no scripts or event handlers run.
    const doc = new DOMParser().parseFromString(editorContent, 'text/html');
    return doc.body.textContent || '';
  }
  try {
    const text = generateText(editorContent, getExportExtensions());
    if (text && text.trim()) return text;
    const fallback = fallbackTextFromJson(editorContent);
    return fallback.replace(/\n{3,}/g, '\n\n').trim();
  } catch {
    const fallback = fallbackTextFromJson(editorContent);
    return fallback.replace(/\n{3,}/g, '\n\n').trim();
  }
}

export function printViaIframe({ html }) {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.opacity = '0';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.tabIndex = -1;

  const cleanup = () => {
    try {
      iframe.remove();
    } catch {
      // ignore
    }
  };

  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) {
      cleanup();
      return;
    }

    const afterPrint = () => {
      win.removeEventListener('afterprint', afterPrint);
      cleanup();
    };

    win.addEventListener('afterprint', afterPrint);

    // Allow layout/fonts to settle before print.
    window.setTimeout(() => {
      try {
        win.focus();
        win.print();
      } catch {
        cleanup();
      }
    }, 50);
  };

  document.body.appendChild(iframe);
  iframe.srcdoc = html;
}

export function buildStandaloneHtml({ title, bodyHtml, background }) {
  const safeTitle = title?.trim() ? title.trim() : 'Untitled';
  const bg = /^#[0-9a-f]{3,8}$/i.test(background?.trim() || '') ? background.trim() : '#ffffff';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(safeTitle)}</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; padding: 56px 24px; background: ${escapeHtml(bg)}; color: #191917; font: 16px/1.7 ui-serif, Georgia, 'Times New Roman', serif; }
  .Doc { max-width: 680px; margin: 0 auto; }
  .Title { font-size: 36px; line-height: 1.15; font-weight: 500; letter-spacing: -0.015em; margin: 0 0 12px; }
  .Rule { width: 40px; height: 2px; background: #c8442c; margin: 0 0 28px; }
  .Body p { margin: 0 0 14px; }
  .Body h1, .Body h2, .Body h3, .Body h4 { font-family: ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif; font-weight: 600; line-height: 1.3; margin: 28px 0 10px; }
  .Body h1 { font-size: 24px; } .Body h2 { font-size: 20px; } .Body h3 { font-size: 17px; } .Body h4 { font-size: 15px; }
  .Body ul, .Body ol { padding-left: 24px; margin: 0 0 14px; }
  .Body blockquote { border-left: 2px solid #c8442c; padding-left: 16px; color: #55534f; margin: 18px 0; }
  .Body a { color: #b23a24; }
  .Body code { font: 0.88em ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; background: #f2f2f0; padding: 2px 5px; border-radius: 4px; }
  .Body pre { margin: 18px 0; padding: 14px 16px; border-radius: 10px; background: #f2f2f0; overflow: auto; }
  .Body pre code { background: none; padding: 0; }
  .Body ul[data-type="taskList"] { list-style: none; padding-left: 4px; }
  .Body ul[data-type="taskList"] li { display: flex; gap: 10px; }
  .Body ul[data-type="taskList"] li > label { flex: none; }
  .Body ul[data-type="taskList"] li > div > p { margin: 0 0 6px; }
  @media print { * { -webkit-print-color-adjust: exact; print-color-adjust: exact; } body { padding: 0; } }
</style>
</head>
<body>
  <main class="Doc">
    <h1 class="Title">${escapeHtml(safeTitle)}</h1>
    <div class="Rule"></div>
    <div class="Body">${bodyHtml || ''}</div>
  </main>
</body>
</html>`;
}

export function exportHtml({ title, editorHtml }) {
  const html = ensureHtml(editorHtml);
  const doc = buildStandaloneHtml({ title, bodyHtml: html });
  downloadBlob({ blob: new Blob([doc], { type: 'text/html;charset=utf-8' }), filename: `${safeFilename(title)}.html` });
}

export function exportMarkdown({ title, editorHtml }) {
  const html = ensureHtml(editorHtml);
  const service = new TurndownService({
    codeBlockStyle: 'fenced',
    headingStyle: 'atx',
  });

  const md = service.turndown(html || '');
  downloadBlob({ blob: new Blob([md], { type: 'text/markdown;charset=utf-8' }), filename: `${safeFilename(title)}.md` });
}

export function exportPdfViaPrint({ title, editorHtml, background }) {
  const html = ensureHtml(editorHtml);
  const doc = buildStandaloneHtml({ title, bodyHtml: html, background });
  printViaIframe({ html: doc });
}

export function exportTxt({ title, editorContent }) {
  const text = ensureText(editorContent);
  downloadBlob({ blob: new Blob([text], { type: 'text/plain;charset=utf-8' }), filename: `${safeFilename(title)}.txt` });
}

function safeFilename(title) {
  const base = title?.trim() ? title.trim() : 'Untitled';
  const cleaned = base.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80);
  return cleaned || 'Untitled';
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/** All notes as one Markdown document, grouped by folder. */
export function notesToMarkdownBundle(notes, folders) {
  const service = new TurndownService({ codeBlockStyle: 'fenced', headingStyle: 'atx' });
  const byId = new Map((folders || []).map((f) => [f.id, f.name]));
  const groups = new Map();
  notes.forEach((n) => {
    const key = n.folderId && byId.has(n.folderId) ? byId.get(n.folderId) : 'Unfiled';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(n);
  });
  const out = [];
  [...groups.keys()].sort().forEach((folder) => {
    out.push(`# ${folder}\n`);
    groups.get(folder).forEach((n) => {
      const title = (n.title || '').trim() || 'Untitled';
      out.push(`## ${title}\n\n_Updated ${new Date(n.updatedAt).toISOString().slice(0, 10)}_\n\n${service.turndown(ensureHtml(n.content) || '').replace(/^(#{1,4}) /gm, (m, h) => `${'#'.repeat(Math.min(6, h.length + 2))} `)}\n`);
    });
  });
  return out.join('\n');
}
