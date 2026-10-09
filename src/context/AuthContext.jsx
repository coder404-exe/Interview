import { useState, useEffect } from 'react';
import { supabase, supabaseReady } from '../lib/supabase';
import { storageService } from '../services/storageService';
import { AuthContext } from './useAuth';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function stripSensitive(user) {
  const copy = { ...user };
  delete copy.password;
  delete copy.passwordHash;
  delete copy.passwordSalt;
  return copy;
}

async function hashPassword(password, existingSalt = null) {
  const salt = existingSalt || Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  const encoded = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  return { hash, salt };
}

function isRecoveryUrl() {
  if (typeof window === 'undefined') return false;
  const search = new URLSearchParams(window.location.search);
  return window.location.hash.includes('type=recovery') || search.get('type') === 'recovery';
}

function formatAuthError(error, fallback = 'Authentication request failed.') {
  const raw = typeof error === 'string' ? error : error?.message || fallback;
  const lower = raw.toLowerCase();
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('load failed') || lower.includes('fetch')) {
    return 'Unable to reach the authentication server. Please verify VITE_SUPABASE_URL in .env and your internet connection.';
  }
  if (lower.includes('rate limit') || lower.includes('limit exceeded')) {
    return 'Too many attempts. Supabase free tier limits email requests. Please wait a bit and try again.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Please confirm your email address before signing in.';
  }
  return raw;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (supabaseReady ? null : storageService.getUser()));
  const [loading, setLoading] = useState(() => supabaseReady);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(() => isRecoveryUrl());

  useEffect(() => {
    if (!supabaseReady) return;
    let active = true;

    // Clear any legacy local session so Supabase auth remains the single source of truth
    storageService.clearCurrentUser();

    supabase.auth.getSession()
      .then(({ data: { session }, error }) => {
        if (!active) return;
        if (!error && session?.user) {
          setUser(formatUser(session.user));
        } else {
          setUser(null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          setUser(null);
          setLoading(false);
        }
      });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
      } else if (event === 'SIGNED_OUT') {
        setIsPasswordRecovery(false);
      }
      setUser(session?.user ? formatUser(session.user) : null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const loginWithGoogle = async () => {
    if (!supabaseReady) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/dashboard` },
    });
    if (error) throw new Error(formatAuthError(error));
  };

  const register = async (name, email, password) => {
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanName) throw new Error('Please enter your full name.');
    if (!cleanEmail) throw new Error('Please enter your email address.');
    if (!EMAIL_REGEX.test(cleanEmail)) throw new Error('Please enter a valid email address.');
    if (!cleanPassword) throw new Error('Please enter a password.');
    if (cleanPassword.length < 6) throw new Error('Password must be at least 6 characters.');

    if (supabaseReady) {
      let data;
      let error;
      try {
        ({ data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: cleanPassword,
          options: {
            data: { name: cleanName },
            emailRedirectTo: `${window.location.origin}/dashboard`,
          },
        }));
      } catch (err) {
        throw new Error(formatAuthError(err), { cause: err });
      }

      if (error) throw new Error(formatAuthError(error));

      if (data.user && !data.session && data.user.identities?.length === 0) {
        throw new Error('This email is already in use. Please sign in instead.');
      }
      if (data.user && !data.session) {
        return {
          user: null,
          needsEmailConfirmation: true,
          message: 'Registration successful! Please check your email to confirm your account before signing in.',
        };
      }
      if (!data.user || !data.session) throw new Error('Registration failed.');

      const u = formatUser(data.user, cleanName);
      setUser(u);
      return { user: u, needsEmailConfirmation: false };
    }

    const existing = storageService.getUserByEmail(cleanEmail);
    if (existing) throw new Error('Email already registered.');
    const { hash, salt } = await hashPassword(cleanPassword);
    const newUser = {
      id: crypto.randomUUID(),
      name: cleanName,
      email: cleanEmail,
      passwordHash: hash,
      passwordSalt: salt,
      createdAt: new Date().toISOString(),
    };
    storageService.saveUser(newUser);
    const pub = stripSensitive(newUser);
    storageService.setCurrentUser(pub);
    setUser(pub);
    return { user: pub, needsEmailConfirmation: false };
  };

  const login = async (email, password) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanEmail) throw new Error('Please enter your email address.');
    if (!EMAIL_REGEX.test(cleanEmail)) throw new Error('Please enter a valid email address.');
    if (!cleanPassword) throw new Error('Please enter your password.');

    if (supabaseReady) {
      let data;
      let error;
      try {
        ({ data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: cleanPassword,
        }));
      } catch (err) {
        throw new Error(formatAuthError(err), { cause: err });
      }
      if (error) throw new Error(formatAuthError(error));
      if (!data?.user || !data?.session) throw new Error('Login failed: no active session returned.');

      const u = formatUser(data.user);
      setIsPasswordRecovery(false);
      setUser(u);
      return u;
    }

    const found = storageService.getUserByEmail(cleanEmail);
    if (!found) throw new Error('No account found with that email.');

    if (found.passwordHash && found.passwordSalt) {
      const { hash } = await hashPassword(cleanPassword, found.passwordSalt);
      if (found.passwordHash !== hash) throw new Error('Incorrect password.');
    } else if (found.password !== undefined) {
      if (found.password !== cleanPassword) throw new Error('Incorrect password.');
      const { hash, salt } = await hashPassword(cleanPassword);
      storageService.updateUserPassword(cleanEmail, hash, salt);
    } else {
      throw new Error('Incorrect password.');
    }

    const pub = stripSensitive(found);
    storageService.setCurrentUser(pub);
    setUser(pub);
    return pub;
  };

  const resetPassword = async (email) => {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) throw new Error('Please enter your email address.');
    if (!EMAIL_REGEX.test(cleanEmail)) throw new Error('Please enter a valid email address.');

    if (supabaseReady) {
      let error;
      try {
        ({ error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: `${window.location.origin}/auth?type=recovery`,
        }));
      } catch (err) {
        throw new Error(formatAuthError(err), { cause: err });
      }
      if (error) throw new Error(formatAuthError(error));
    } else {
      const found = storageService.getUserByEmail(cleanEmail);
      if (!found) throw new Error('No account found with that email.');
    }
  };

  const updatePassword = async (newPassword) => {
    const cleanPassword = String(newPassword || '');
    if (!cleanPassword || cleanPassword.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    if (supabaseReady) {
      let error;
      try {
        ({ error } = await supabase.auth.updateUser({ password: cleanPassword }));
      } catch (err) {
        throw new Error(formatAuthError(err), { cause: err });
      }
      if (error) throw new Error(formatAuthError(error));
      setIsPasswordRecovery(false);
    } else {
      if (!user) throw new Error('You must be logged in to update your password.');
      const { hash, salt } = await hashPassword(cleanPassword);
      storageService.updateUserPassword(user.email, hash, salt);
      setIsPasswordRecovery(false);
    }
  };

  const logout = async () => {
    try {
      if (supabaseReady) {
        await supabase.auth.signOut();
      }
    } finally {
      storageService.clearCurrentUser();
      setIsPasswordRecovery(false);
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      isPasswordRecovery,
      register,
      login,
      logout,
      loginWithGoogle,
      resetPassword,
      updatePassword,
      usingSupabase: supabaseReady,
    }}>
      {loading ? (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span className="spinner spinner-lg" />
        </div>
      ) : children}
    </AuthContext.Provider>
  );
}

function formatUser(user, nameOverride) {
  return {
    id: user.id,
    email: user.email,
    name: nameOverride || user.user_metadata?.name || user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
    avatar: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
    createdAt: user.created_at,
  };
}
