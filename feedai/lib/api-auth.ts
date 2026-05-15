import { getSupabase } from '@/lib/supabase';

/** En-têtes Authorization si session Supabase (quand REQUIRE_API_AUTH côté backend). */
export async function getApiAuthHeaders(): Promise<Record<string, string>> {
  const supabase = getSupabase();
  if (!supabase) return {};

  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return {};

  return { Authorization: `Bearer ${token}` };
}
