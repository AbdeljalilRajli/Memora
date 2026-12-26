// Cloudflare Turnstile: proves a person, not a script, is signing in. Supabase checks the token.
// The site key is public. The secret key lives only in the Supabase dashboard.
// Without a site key this does nothing, so a copy of the app without CAPTCHA still works.
const SITE_KEY = import.meta.env.REACT_APP_TURNSTILE_SITE_KEY || '';
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const TIMEOUT = 20000;

let loading = null;

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT;
      script.async = true;
      script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('captcha unavailable')));
      script.onerror = () => reject(new Error('captcha unavailable'));
      document.head.appendChild(script);
    }).catch((err) => {
      loading = null; // let the next attempt try again
      throw err;
    });
  }
  return loading;
}

/** Resolves to a single-use token, or undefined when CAPTCHA is not set up. Most people never see anything. */
export async function getCaptchaToken(siteKey = SITE_KEY) {
  if (!siteKey) return undefined;
  const turnstile = await loadTurnstile();

  const box = document.createElement('div');
  box.className = 'captcha';
  document.body.appendChild(box);
  let widget;
  let timer;
  try {
    return await new Promise((resolve, reject) => {
      const fail = () => reject(new Error('captcha failed'));
      timer = window.setTimeout(fail, TIMEOUT);
      widget = turnstile.render(box, {
        sitekey: siteKey,
        appearance: 'interaction-only',
        theme: document.documentElement.classList.contains('theme-dark') ? 'dark' : 'light',
        callback: resolve,
        'error-callback': () => {
          fail();
          return true;
        },
        'unsupported-callback': fail,
        // Someone is being asked to tick the box: give them all the time they need.
        'before-interactive-callback': () => window.clearTimeout(timer),
        'timeout-callback': fail,
      });
    });
  } finally {
    window.clearTimeout(timer);
    if (widget !== undefined) turnstile.remove(widget);
    box.remove();
  }
}
