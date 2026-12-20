import { NextResponse } from 'next/server';
import { configured, setupError, db, currentUser, guestHash, signedGet } from '@/lib/server';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!configured()) return setupError();
  const { id } = await params;
  const download = new URL(req.url).searchParams.get('download') === '1';
  const { data: t } = await db().from('tracks').select('*').eq('id', id).maybeSingle();
  if (!t || t.status !== 'ready') return NextResponse.json({ error: 'Track not available' }, { status: 404 });
  const user = await currentUser(req); const gh = guestHash(req);
  const mine = (user && t.owner_id === user.id) || (gh && t.guest_key_hash === gh);
  if (t.visibility !== 'public' && !mine) return NextResponse.json({ error: 'This track is private' }, { status: 403 });
  if (download && !mine && !t.downloads_allowed) return NextResponse.json({ error: 'The uploader has turned downloads off for this track' }, { status: 403 });
  if (download) await db().from('tracks').update({ download_count: (t.download_count || 0) + 1 }).eq('id', id);
  const name = t.file_name || `${t.artist} - ${t.title}.mp3`;
  return NextResponse.redirect(await signedGet(t.audio_key, download ? name : undefined), 302);
}
