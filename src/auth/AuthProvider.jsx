import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { clearSnapshot } from '../notes/offlineCache';
import { startDemo as openDemo } from '../notes/demoNotebook';

const AuthContext = createContext(null);

const origin = () => window.location.origin;

/** Only allow same-site relative paths as post-login destinations (prevents open redirects). */
export function safeNextPath(raw, fallback = '/app') {
  if (typeof raw !== 'string') return fallback;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return fallback;
  return raw;
}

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
      recovery,
      preparingDemo,
      isDemo: Boolean(session?.user?.is_anonymous),
      startDemo: async () => {
        setPreparingDemo(true);
        try {
          return await openDemo();
        } finally {
          setPreparingDemo(false);
        }
      },
      clearRecovery: () => setRecovery(false),
      signInWithPassword: async ({ email, password }) => {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        return data;
      },
      signUp: async ({ email, password }) => {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${origin()}/login` },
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
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${origin()}/reset-password`,
        });
        if (error) throw error;
      },
      updatePassword: async (password) => {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
      },
      signOut: async () => {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
        // The offline copy of the notes should not outlive the session on this device.
        await clearSnapshot(session?.user?.id);
      },
      // Deletes the user; notes, folders and share links are removed with it by the database.
      deleteAccount: async () => {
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
  if (msg.includes('invalid login credentials')) return 'Email or password is incorrect';
  if (msg.includes('email not confirmed')) return 'Confirm your email first. Check your inbox for the link';
  if (msg.includes('rate limit') || msg.includes('too many')) return 'Too many attempts. Wait a minute and try again';
  if (msg.includes('password should be') || msg.includes('weak password')) return 'Choose a stronger password: at least 8 characters';
  if (msg.includes('already registered')) return 'Check your inbox to continue';
  if (msg.includes('network') || msg.includes('fetch')) return 'Cannot reach the server. Check your connection';
  return fallback;
}
