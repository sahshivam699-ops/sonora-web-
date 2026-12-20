import { NextResponse } from 'next/server';
import { configured, setupError, db, currentUser, guestHash, presentTracks, TRACK_COLS } from '@/lib/server';

export async function GET(req: Request) {
  if (!configured()) return NextResponse.json({ tracks: [], setup: true });
  const url = new URL(req.url);
  const scope = url.searchParams.get('scope') || 'public';
  const q = (url.searchParams.get('q') || '').trim();
  const user = await currentUser(req);
  let query = db().from('tracks').select(TRACK_COLS).eq('status', 'ready').order('created_at', { ascending: false }).limit(200);
  if (scope === 'mine') {
    const gh = guestHash(req);
    if (user) query = query.eq('owner_id', user.id);
    else if (gh) query = query.eq('guest_key_hash', gh);
    else return NextResponse.json({ tracks: [] });
  } else if (scope === 'licensed') {
    query = query.eq('visibility', 'public').eq('source', 'licensed');
  } else {
    query = query.eq('visibility', 'public');
  }
  if (q) {
    const safe = q.replace(/[%_,()]/g, ' ');
    query = query.or(`title.ilike.%${safe}%,artist.ilike.%${safe}%,album.ilike.%${safe}%,genre.ilike.%${safe}%,uploader_name.ilike.%${safe}%,uploader_handle.ilike.%${safe}%`);
  }
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ tracks: await presentTracks(data || [], user?.id) });
}

export async function DELETE(req: Request) {
  if (!configured()) return setupError();
  const { id } = await req.json().catch(() => ({}));
  const user = await currentUser(req); const gh = guestHash(req);
  const { data: t } = await db().from('tracks').select('id,owner_id,guest_key_hash,audio_key,cover_key').eq('id', id).maybeSingle();
  if (!t) return NextResponse.json({ error: 'Track not found' }, { status: 404 });
  const mine = (user && t.owner_id === user.id) || (gh && t.guest_key_hash === gh);
  if (!mine) return NextResponse.json({ error: 'You can only delete your own uploads' }, { status: 403 });
  const { deleteObject } = await import('@/lib/server');
  await deleteObject(t.audio_key); if (t.cover_key) await deleteObject(t.cover_key);
  await db().from('tracks').delete().eq('id', id);
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: Request) {
  if (!configured()) return setupError();
  const body = await req.json().catch(() => ({}));
  const user = await currentUser(req); const gh = guestHash(req);
  const { data: t } = await db().from('tracks').select('id,owner_id,guest_key_hash').eq('id', body.id).maybeSingle();
  if (!t) return NextResponse.json({ error: 'Track not found' }, { status: 404 });
  const mine = (user && t.owner_id === user.id) || (gh && t.guest_key_hash === gh);
  if (!mine) return NextResponse.json({ error: 'You can only edit your own uploads' }, { status: 403 });
  const patch: any = {};
  if (body.visibility === 'public' || body.visibility === 'private') patch.visibility = body.visibility;
  if (typeof body.downloads_allowed === 'boolean') patch.downloads_allowed = body.downloads_allowed;
  if (body.title) patch.title = String(body.title).slice(0, 140);
  if (body.artist) patch.artist = String(body.artist).slice(0, 120);
  const { error } = await db().from('tracks').update(patch).eq('id', body.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
