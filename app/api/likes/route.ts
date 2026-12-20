import { NextResponse } from 'next/server';
import { configured, db, currentUser, presentTracks, TRACK_COLS } from '@/lib/server';
export async function GET(req: Request) {
  if (!configured()) return NextResponse.json({ tracks: [], setup: true });
  const user = await currentUser(req);
  if (!user) return NextResponse.json({ tracks: [] });
  const { data: likes } = await db().from('likes').select('track_id').eq('user_id', user.id).order('created_at', { ascending: false });
  const ids = (likes || []).map((l: any) => l.track_id);
  if (!ids.length) return NextResponse.json({ tracks: [] });
  const { data } = await db().from('tracks').select(TRACK_COLS).in('id', ids).eq('status', 'ready');
  const byId = new Map((data || []).map((t: any) => [t.id, t]));
  return NextResponse.json({ tracks: await presentTracks(ids.map(id => byId.get(id)).filter(Boolean), user.id) });
}
