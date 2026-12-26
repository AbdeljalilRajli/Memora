# Memora

A notes app for people who think in writing. You write on a blank page, sort notes into folders and tags when you get round to it, and pull any note back up with Ctrl K.

**Live:** [memora-notes.vercel.app](https://memora-notes.vercel.app). The "Try the live demo" button opens a throwaway account with sample notes, no sign-up needed.

![Memora on desktop and phone](docs/preview.png)

## What's in it

**Writing**
- Tiptap editor with headings, lists, checklists, quotes, code blocks with highlighting, images and links
- `/` on an empty line opens a block menu, and Markdown shortcuts work as you type
- Voice notes recorded straight into a note
- Links between notes, so one note can point to another
- Templates for meeting notes, project plans, weekly reviews, a daily journal and more
- Focus mode (Ctrl \\) hides everything but the page

**Finding things**
- Command palette (Ctrl K, or ⌘K on a Mac) that searches titles and note text and runs actions
- Coloured folders, tags, stars and note colours
- Tabs for keeping a few notes open at once

**Keeping things safe**
- Version history: go back to an earlier copy of a note
- Trash with undo
- Read-only share links you can switch off at any time
- Export a note as Markdown, HTML, plain text or PDF, or everything as a Markdown bundle or JSON backup
- Import from Markdown, HTML, plain text and Evernote (.enex) files
- Works offline after the first visit and can be installed as an app

Light and dark themes, a sidebar that folds into an icon rail, and a drawer menu on phones.

## Stack

React 18, Vite, React Router 7 and Tiptap 2 on the front end. Supabase for auth, Postgres, storage and scheduled jobs. Hosted on Vercel.

## Running it locally

You need Node 18 or newer and a Supabase project.

```bash
npm install
cp .env.example .env.local
npm run dev
```

Put your project's URL and anon key in `.env.local`, then open http://localhost:3000.

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 3000 |
| `npm run build` | Production build into `build/` |
| `npm run preview` | Serves the production build |
| `npm run lint` | ESLint |

## Setting up Supabase

1. Run the files in `supabase/migrations` in order, in the SQL Editor or with `supabase db push`. They add share links, account sync and deletion, tags, version history, media storage, the demo rules and per-account limits.
2. The `notes`, `folders` and `contact_messages` tables were created in the dashboard and are not in the migrations yet. A fresh project needs them first.
3. For the live demo, turn on **Anonymous sign-ins** under Authentication, and enable the `pg_cron` extension. The demo migration schedules an hourly job that deletes demo accounts older than 24 hours.
4. Under Authentication, set the Site URL and redirect URLs to your own domain.
5. `vercel.json` allows connections to one Supabase project only. Replace the host in its Content Security Policy with your own.

On Vercel, add `REACT_APP_SUPABASE_URL` and `REACT_APP_SUPABASE_ANON_KEY` as environment variables. For CAPTCHA, also add `REACT_APP_TURNSTILE_SITE_KEY` (Cloudflare Turnstile), deploy, and only then turn on CAPTCHA protection in Supabase with the secret key.

## Where things live

```
src/
  auth/        sign-in, sign-up and the route guard
  editor/      Tiptap setup, slash menu, voice notes, note links
  notes/       data layer, offline cache, import, demo notebook
  workspace/   sidebar, views, dialogs, command palette
  pages/       landing page, auth pages, legal pages, shared notes
  styles/      plain CSS, split by area
supabase/      migrations and the contact edge function
```

## Security

- Every table has row-level security, so people only ever reach their own rows. The browser holds only the public anon key.
- Shared notes are read through one `security definer` function. It returns the title, content, colour and date of a note, and only while its link is switched on.
- Demo accounts can't create share links or upload files, are capped at 60 notes, and are deleted after a day.
- `vercel.json` sets a strict Content Security Policy, HSTS and the usual security headers.
- Supabase encrypts notes in transit and at rest. They are not end-to-end encrypted.

## Author

Built by [Abdeljalil Rajli](https://github.com/AbdeljalilRajli).
