import { NextResponse } from 'next/server';
import { configured, setupError, db, currentUser } from '@/lib/server';
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!configured()) return setupError();
  const user = await currentUser(req);
  if (!user) return NextResponse.json({ error: 'Sign in to sync likes, or like as guest on this device' }, { status: 401 });
  const { id } = await params;
  const { data: existing } = await db().from('likes').select('track_id').eq('user_id', user.id).eq('track_id', id).maybeSingle();
  const { data: t } = await db().from('tracks').select('like_count').eq('id', id).maybeSingle();
  if (!t) return NextResponse.json({ error: 'Track not found' }, { status: 404 });
  if (existing) {
    await db().from('likes').delete().eq('user_id', user.id).eq('track_id', id);
    await db().from('tracks').update({ like_count: Math.max(0, (t.like_count || 0) - 1) }).eq('id', id);
    return NextResponse.json({ liked: false });
  }
  await db().from('likes').insert({ user_id: user.id, track_id: id });
  await db().from('tracks').update({ like_count: (t.like_count || 0) + 1 }).eq('id', id);
  return NextResponse.json({ liked: true });
}
