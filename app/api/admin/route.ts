import { NextResponse } from 'next/server';
import { configured, setupError, db, currentProfile, deleteObject } from '@/lib/server';
async function requireAdmin(req: Request) {
  const p = await currentProfile(req);
  return p && p.role === 'admin' ? p : null;
}
export async function GET(req: Request) {
  if (!configured()) return NextResponse.json({ reports: [], setup: true });
  if (!(await requireAdmin(req))) return NextResponse.json({ error: 'Admin only' }, { status: 403 });
  const { data: reports } = await db().from('reports').select('*').order('created_at', { ascending: false }).limit(200);
  const out = [];
  for (const r of reports || []) {
    const { data: t } = await db().from('tracks').select('id,title,artist,uploader_name,uploader_handle,status,visibility').eq('id', r.track_id).maybeSingle();
    out.push({ ...r, track: t });
  }
  return NextResponse.json({ reports: out });
}
export async function POST(req: Request) {
  if (!configured()) return setupError();
  if (!(await requireAdmin(req))) return NextResponse.json({ error: 'Admin only' }, { status: 403 });
  const { reportId, trackId, action } = await req.json().catch(() => ({}));
  if (action === 'hide') await db().from('tracks').update({ status: 'hidden' }).eq('id', trackId);
  if (action === 'restore') await db().from('tracks').update({ status: 'ready' }).eq('id', trackId);
  if (action === 'remove') {
    const { data: t } = await db().from('tracks').select('audio_key,cover_key').eq('id', trackId).maybeSingle();
    if (t) { await deleteObject(t.audio_key); if (t.cover_key) await deleteObject(t.cover_key); }
    await db().from('tracks').update({ status: 'removed' }).eq('id', trackId);
  }
  if (reportId) await db().from('reports').update({ status: action === 'dismiss' ? 'dismissed' : 'actioned' }).eq('id', reportId);
  return NextResponse.json({ ok: true });
}
