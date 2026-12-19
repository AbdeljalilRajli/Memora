# Memora

A notes app for people who think in writing. Write on a blank page, sort notes into coloured folders, and get any note back with Ctrl K.

## Features

- Rich text editor (Tiptap): headings, lists, checklists, quotes, code blocks, `/` commands and Markdown shortcuts
- Home with starred notes, recent notes and folders
- Command palette (Ctrl K / ⌘K) that searches titles and note text and runs actions
- Focus mode (Ctrl \\) and an outline built from headings
- Coloured folders, note colours, stars, trash with undo
- Read-only share links that can be turned off at any time
- Export a note as Markdown, HTML, plain text or PDF, or everything as a Markdown bundle or JSON backup
- Light and dark themes

## Stack

React 18, Vite, React Router, Tiptap, Supabase (auth, Postgres with row-level security), deployed on Vercel.

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in your Supabase URL and anon key
npm run dev                  # http://localhost:3000
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build into `build/` |
| `npm run preview` | Serve the production build |
| `npm run lint` | ESLint |

## Database

SQL lives in `supabase/migrations`. Run the files in order in the Supabase SQL Editor (or with `supabase db push`).

## Security notes

- Every table uses row-level security; the browser only holds the public anon key.
- Shared notes are read through a `SECURITY DEFINER` function that returns only the title, content, colour and date of notes whose link is still on.
- `vercel.json` sets a strict Content Security Policy and other security headers.
- Notes are encrypted in transit and at rest by Supabase, but are not end-to-end encrypted.
