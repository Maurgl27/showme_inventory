import { createClient } from '@supabase/supabase-js';

function cleanEnv(val: unknown): string {
  return String(val ?? '')
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .replace(/[\r\n\t\s]+/g, '');
}

const supabaseUrl = cleanEnv(import.meta.env.VITE_SUPABASE_URL);
const supabaseKey = cleanEnv(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseKey || 'placeholder-key'
);
