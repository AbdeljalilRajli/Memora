// Public facts about the service, used by the landing, legal and footer.
// Review these before publishing: they appear in the Privacy Policy and Terms.
export const SITE = {
  name: 'Memora',
  url: 'https://memora-notes.vercel.app',
  operator: 'Abdeljalil Rajli',
  contactEmail: 'rajli.contact@gmail.com',
  country: 'Morocco',
  legalUpdated: '2026-12-18',
  // Third parties that process data on our behalf. Keep in sync with the Privacy Policy.
  processors: [
    { name: 'Supabase', purpose: 'Database, authentication and file storage', region: 'Region chosen for the project' },
    { name: 'Vercel', purpose: 'Website hosting and delivery', region: 'Global edge network' },
    { name: 'Cloudflare', purpose: 'Checks that sign-ins come from people, not bots (Turnstile)', region: 'Global' },
    { name: 'Google', purpose: 'Optional sign-in with Google', region: 'Global' },
  ],
};
