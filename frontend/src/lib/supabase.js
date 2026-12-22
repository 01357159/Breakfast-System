import { reportRead } from './serviceNotice';
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase = url && key ? createClient(url, key, {
  auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true },
}) : null;

export async function rpc(name, args) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error, status } = await supabase.rpc(name, args);
  reportRead(window, name, status);
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data;
}
