import { NextResponse } from 'next/server';
import { configured, setupError, db, currentUser } from '@/lib/server';
async function ownPlaylist(req: Request, id: string) {
  const user = await currentUser(req); if (!user) return null;
  const { data } = await db().from('playlists').select('id').eq('id', id).eq('owner_id', user.id).maybeSingle();
  return data;
}
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!configured()) return setupError();
  const { id } = await params;
  if (!(await ownPlaylist(req, id))) return NextResponse.json({ error: 'Playlist not found' }, { status: 404 });
  const { trackId } = await req.json().catch(() => ({}));
  const { count } = await db().from('playlist_tracks').select('*', { count: 'exact', head: true }).eq('playlist_id', id);
  const { error } = await db().from('playlist_tracks').upsert({ playlist_id: id, track_id: trackId, position: count || 0 });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!configured()) return setupError();
  const { id } = await params;
  if (!(await ownPlaylist(req, id))) return NextResponse.json({ error: 'Playlist not found' }, { status: 404 });
  const { trackId } = await req.json().catch(() => ({}));
  await db().from('playlist_tracks').delete().eq('playlist_id', id).eq('track_id', trackId);
  return NextResponse.json({ ok: true });
}
