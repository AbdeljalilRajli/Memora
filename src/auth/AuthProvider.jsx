import React, { createContext, startTransition, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { getCaptchaToken } from './captcha';
import { clearSnapshot } from '../notes/offlineCache';
import { removeAllMedia } from '../notes/media';
import { startDemo as openDemo } from '../notes/demoNotebook';

const AuthContext = createContext(null);

const origin = () => window.location.origin;

/** Only allow same-site relative paths as post-login destinations (prevents open redirects). */
export function safeNextPath(raw, fallback = '/app') {
  if (typeof raw !== 'string') return fallback;
  // Browsers drop tabs and newlines and read a backslash as a slash, so "/<tab>/evil.com" would leave the site.
  // eslint-disable-next-line no-control-regex
  if (!raw.startsWith('/') || raw.startsWith('//') || /[\u0000-\u001f\\]/.test(raw)) return fallback;
  return raw;
}

// Read once at start-up: is a saved session sitting in storage? getSession() is async, so pages use this
// to show the signed-in buttons straight away instead of flashing "Log in" for a frame.
function readSavedSession() {
  try {
    const key = supabase.auth.storageKey;
    if (key) return Boolean(window.localStorage.getItem(key));
    return Object.keys(window.localStorage).some((k) => /^sb-.+-auth-token$/.test(k));
  } catch {
    return false;
  }
}
const HAD_SESSION_AT_START = readSavedSession();

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recovery, setRecovery] = useState(false);
  // True while a demo account is being created and filled, so nothing opens the app half-empty.
  const [preparingDemo, setPreparingDemo] = useState(false);

  useEffect(() => {
    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        setSession(null);
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      setSession(nextSession ?? null);
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      hadSession: HAD_SESSION_AT_START,
      recovery,
      preparingDemo,
      isDemo: Boolean(session?.user?.is_anonymous),
      // onReady is where the caller redirects. React Router runs navigation as a transition, so
      // preparingDemo clears in that same transition: one render, and the page never shows its
      // signed-in buttons on the way out.
      startDemo: async (onReady) => {
        setPreparingDemo(true);
        try {
          const result = await openDemo();
          startTransition(() => {
            onReady?.();
            setPreparingDemo(false);
          });
          return result;
        } catch (err) {
          setPreparingDemo(false);
          throw err;
        }
      },
      clearRecovery: () => setRecovery(false),
      signInWithPassword: async ({ email, password }) => {
        const captchaToken = await getCaptchaToken();
        const { data, error } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken } });
        if (error) throw error;
        return data;
      },
      signUp: async ({ email, password }) => {
        const captchaToken = await getCaptchaToken();
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${origin()}/login`, captchaToken },
        });
        if (error) throw error;
        return data;
      },
      signInWithGoogle: async () => {
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: `${origin()}/app` },
        });
        if (error) throw error;
        return data;
      },
      sendPasswordReset: async (email) => {
        const captchaToken = await getCaptchaToken();
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          captchaToken,
          redirectTo: `${origin()}/reset-password`,
        });
        if (error) throw error;
      },
      updatePassword: async (password) => {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
      },
      signOut: async () => {
        // Ask the server to end the session, but never let a slow or failing server keep someone logged in here.
        const { error } = await Promise.race([
          supabase.auth.signOut().catch((err) => ({ error: err })),
          new Promise((resolve) => {
            window.setTimeout(() => resolve({ error: new Error('Logging out took too long') }), 5000);
          }),
        ]);
        // The offline copy of the notes should not outlive the session on this device.
        await clearSnapshot(session?.user?.id);
        if (error) {
          console.error('The server did not confirm the log out:', error);
          window.localStorage.removeItem(supabase.auth.storageKey);
          // A full page load drops the copy of the session still held in memory.
          window.location.replace('/login');
        }
      },
      // Deletes the user; notes, folders and share links are removed with it by the database.
      // Uploaded files go first: once the account is gone, nobody is allowed to delete them.
      deleteAccount: async () => {
        if (session?.user?.id) await removeAllMedia(session.user.id);
        const { error } = await supabase.rpc('delete_my_account');
        if (error) throw error;
        await clearSnapshot(session?.user?.id);
        await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      },
    }),
    [session, loading, recovery, preparingDemo]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

/** Turn Supabase auth errors into short, non-revealing messages. */
export function authErrorMessage(err, fallback = 'Something went wrong. Try again') {
  const msg = String(err?.message || '').toLowerCase();
  if (msg.includes('captcha')) return 'We could not check that you are human. Turn off any ad blocker for this page and try again';
  if (msg.includes('invalid login credentials')) return 'Email or password is incorrect';
  if (msg.includes('email not confirmed')) return 'Confirm your email first. Check your inbox for the link';
  if (msg.includes('rate limit') || msg.includes('too many')) return 'Too many attempts. Wait a minute and try again';
  if (msg.includes('password should be') || msg.includes('weak password')) return 'Choose a stronger password: at least 8 characters';
  if (msg.includes('already registered')) return 'Check your inbox to continue';
  if (msg.includes('network') || msg.includes('fetch')) return 'Cannot reach the server. Check your connection';
  return fallback;
}
