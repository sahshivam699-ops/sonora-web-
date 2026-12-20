import { NextResponse } from 'next/server';
import { configured, setupError, db, currentUser, guestHash, rateLimit, clean } from '@/lib/server';
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!configured()) return setupError();
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const user = await currentUser(req);
  const key = user ? `u:${user.id}` : `g:${guestHash(req) || 'anon'}`;
  if (!(await rateLimit(key, 'report', 20))) return NextResponse.json({ error: 'Too many reports today' }, { status: 429 });
  const { error } = await db().from('reports').insert({
    track_id: id, reporter_id: user?.id ?? null,
    reason: clean(body.reason, 80) || 'Other', details: clean(body.details, 1000) || null,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
