import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

const looksValid = /^https?:\/\/.+/.test(url) && !url.includes('your-project-ref') && key.length > 20 && !key.startsWith('your-');

export const supabase: SupabaseClient | null = looksValid ? createClient(url, key) : null;
export const supabaseHost = looksValid ? new URL(url).host : '';
