import { API_BASE } from '@/lib/api';
import { getApiAuthHeaders } from '@/lib/api-auth';

export async function deleteMyAccount(options?: {
  appleAuthorizationCode?: string | null;
}): Promise<void> {
  const authHeaders = await getApiAuthHeaders();
  const res = await fetch(`${API_BASE}/api/account/delete`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify({
      apple_authorization_code: options?.appleAuthorizationCode ?? null,
    }),
  });

  if (!res.ok) {
    const message = await res.text();
    throw new Error(message || 'Suppression de compte impossible.');
  }
}
