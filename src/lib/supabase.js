import { createClient } from '@supabase/supabase-js';

const rawUrl = import.meta.env.VITE_SUPABASE_URL;
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const url = typeof rawUrl === 'string' ? rawUrl.trim() : '';
const key = typeof rawKey === 'string' ? rawKey.trim() : '';

function isHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const isPlaceholderUrl = !url || url === 'your_supabase_project_url' || url.includes('YOUR_SUPABASE_URL_HERE');
const isPlaceholderKey = !key || key === 'your_supabase_anon_key' || key.includes('YOUR_SUPABASE_ANON_KEY_HERE');

const isConfigured = Boolean(!isPlaceholderUrl && !isPlaceholderKey && isHttpUrl(url));

export const supabase = isConfigured
  ? createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export const supabaseReady = isConfigured;
