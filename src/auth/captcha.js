// Cloudflare Turnstile: proves a person, not a script, is signing in. Supabase checks the token.
// The site key is public. The secret key lives only in the Supabase dashboard.
// Without a site key this does nothing, so a copy of the app without CAPTCHA still works.
import { useSyncExternalStore } from 'react';

const SITE_KEY = import.meta.env.REACT_APP_TURNSTILE_SITE_KEY || '';
const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const TIMEOUT = 20000;
const FRESH_FOR = 4 * 60 * 1000; // Cloudflare tokens last five minutes

let loading = null;

// What a button that is waiting for the check should say: null, 'checking' or 'click'.
let waiting = 0;
let needsClick = false;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const currentStep = () => {
  if (!waiting) return null;
  return needsClick ? 'click' : 'checking';
};

export function useCaptchaStep() {
  return useSyncExternalStore(subscribe, currentStep);
}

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

async function solve(signal) {
  const turnstile = await loadTurnstile();
  if (signal?.aborted) throw new Error('captcha cancelled');

  const box = document.createElement('div');
  box.className = 'captcha';
  document.body.appendChild(box);
  let widget;
  let timer;
  try {
    return await new Promise((resolve, reject) => {
      const fail = () => reject(new Error('captcha failed'));
      signal?.addEventListener('abort', fail, { once: true });
      timer = window.setTimeout(fail, TIMEOUT);
      widget = turnstile.render(box, {
        sitekey: SITE_KEY,
        appearance: 'interaction-only',
        theme: document.documentElement.classList.contains('theme-dark') ? 'dark' : 'light',
        callback: resolve,
        'error-callback': () => {
          fail();
          return true;
        },
        'unsupported-callback': fail,
        // Someone is being asked to tick the box: give them all the time they need.
        'before-interactive-callback': () => {
          window.clearTimeout(timer);
          needsClick = true;
          notify();
        },
        'after-interactive-callback': () => {
          needsClick = false;
          notify();
        },
        'timeout-callback': fail,
      });
    });
  } finally {
    window.clearTimeout(timer);
    needsClick = false;
    notify();
    if (widget !== undefined) turnstile.remove(widget);
    box.remove();
  }
}

// The check takes a few seconds, so sign-in pages run it while the person is typing.
let ready = null; // { token: Promise, solvedAt: number | null, controller }

/** Starts the check in the background. Does nothing if one is already running or still fresh. */
export function prepareCaptcha() {
  if (!SITE_KEY) return;
  if (ready && (!ready.solvedAt || Date.now() - ready.solvedAt < FRESH_FOR)) return;
  const controller = new AbortController();
  const entry = { controller, solvedAt: null, token: solve(controller.signal) };
  ready = entry;
  entry.token.then(
    () => {
      entry.solvedAt = Date.now();
    },
    () => {
      if (ready === entry) ready = null;
    }
  );
}

/** Drops a check nobody used, for example when leaving the page. */
export function cancelCaptcha() {
  ready?.controller.abort();
  ready = null;
}

/** Resolves to a single-use token, or undefined when CAPTCHA is not set up. Most people never see anything. */
export async function getCaptchaToken() {
  if (!SITE_KEY) return undefined;
  waiting += 1;
  notify();
  try {
    return await takeToken();
  } finally {
    waiting -= 1;
    notify();
  }
}

async function takeToken() {
  const held = ready;
  ready = null; // each token works once
  if (held && (!held.solvedAt || Date.now() - held.solvedAt < FRESH_FOR)) {
    try {
      return await held.token;
    } catch {
      // The early check failed: try once more now.
    }
  }
  return solve();
}

/** Opens the connection to Supabase ahead of time. Browsers drop unused ones after a few seconds, so call it again when needed. */
export function warmConnection() {
  const url = import.meta.env.REACT_APP_SUPABASE_URL;
  if (!url) return;
  const link = document.createElement('link');
  link.rel = 'preconnect';
  link.href = url;
  link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
  window.setTimeout(() => link.remove(), 10000);
}

/** Fetches the Cloudflare script only, so a later check starts sooner. */
export function warmCaptcha() {
  warmConnection();
  if (SITE_KEY) loadTurnstile().catch(() => {});
}
