// Locks /media/Paid/ to members. Every request (including seeks) asks /api/paid-access first.
export const config = { path: '/media/Paid/*' };

const noStore = { 'Cache-Control': 'private, no-store' };

export default async function paidMedia(request, context) {
  let status = 503;
  try {
    const check = await fetch(new URL('/api/paid-access', request.url), {
      headers: { cookie: request.headers.get('cookie') || '' },
    });
    status = check.status;
  } catch (error) {
    console.error('Paid access check could not run', error?.message);
  }
  if (status !== 204) {
    const text = status === 503 ? 'Please try again in a moment.' : 'This recording is for Divine Light members. Join or sign in at /members.';
    return new Response(text, { status: status === 503 ? 503 : 403, headers: { ...noStore, 'Content-Type': 'text/plain; charset=utf-8' } });
  }
  const response = await context.next();
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'private, no-store');
  return new Response(response.body, { status: response.status, headers });
}
