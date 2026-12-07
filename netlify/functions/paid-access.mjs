import { getMember } from '../lib/member-session.mjs';
import { hasPaidAccess } from '../lib/paid-access.mjs';

// Asked by the paid-media edge function: 204 = let the file through, 401/403 = members only.
export const config = { path: '/api/paid-access' };
const headers = { 'Cache-Control': 'private, no-store' };

export default async function paidAccess(request) {
  try {
    const user = await getMember(request);
    if (!user) return new Response(null, { status: 401, headers });
    return new Response(null, { status: (await hasPaidAccess(user)) ? 204 : 403, headers });
  } catch (error) {
    console.error('Paid access check failed', error?.name, error?.message);
    return new Response(null, { status: 503, headers });
  }
}
