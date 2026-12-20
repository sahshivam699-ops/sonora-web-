import { NextResponse } from 'next/server';
import { configured, setupError, db, currentUser, clean } from '@/lib/server';

export async function GET(req: Request) {
  if (!configured()) return NextResponse.json({ playlists: [], setup: true });
  const user = await currentUser(req);
  if (!user) return NextResponse.json({ playlists: [] });
  const { data: pls } = await db().from('playlists').select('*').eq('owner_id', user.id).order('created_at');
  const out = [];
  for (const p of pls || []) {
    const { data: pts } = await db().from('playlist_tracks').select('track_id,position').eq('playlist_id', p.id).order('position');
    out.push({ ...p, track_ids: (pts || []).map((x: any) => x.track_id) });
  }
  return NextResponse.json({ playlists: out });
}
export async function POST(req: Request) {
  if (!configured()) return setupError();
  const user = await currentUser(req);
  if (!user) return NextResponse.json({ error: 'Sign in to sync playlists' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const { data, error } = await db().from('playlists')
    .insert({ owner_id: user.id, name: clean(body.name, 80) || 'My playlist', description: clean(body.description, 300) || null })
    .select('*').single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ playlist: { ...data, track_ids: [] } });
}
export async function DELETE(req: Request) {
  if (!configured()) return setupError();
  const user = await currentUser(req);
  const { id } = await req.json().catch(() => ({}));
  if (!user) return NextResponse.json({ error: 'Sign in first' }, { status: 401 });
  await db().from('playlists').delete().eq('id', id).eq('owner_id', user.id);
  return NextResponse.json({ ok: true });
}
