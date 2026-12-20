import { NextResponse } from 'next/server';
import { configured, db, currentUser, presentTracks, TRACK_COLS } from '@/lib/server';
export async function GET(req: Request, { params }: { params: Promise<{ handle: string }> }) {
  if (!configured()) return NextResponse.json({ profile: null, tracks: [], setup: true });
  const { handle } = await params;
  const { data: profile } = await db().from('profiles').select('id,display_name,handle,bio,role,created_at').eq('handle', handle.toLowerCase()).maybeSingle();
  const { data: rows } = await db().from('tracks').select(TRACK_COLS)
    .eq('uploader_handle', handle.toLowerCase()).eq('visibility', 'public').eq('status', 'ready')
    .order('created_at', { ascending: false }).limit(200);
  const user = await currentUser(req);
  const tracks = await presentTracks(rows || [], user?.id);
  const fallback = tracks[0] ? { display_name: tracks[0].uploader_name, handle: handle.toLowerCase(), bio: null } : null;
  return NextResponse.json({
    profile: profile || fallback, tracks,
    stats: {
      uploads: tracks.length,
      plays: tracks.reduce((a, t) => a + (t.play_count || 0), 0),
      downloads: tracks.reduce((a, t) => a + (t.download_count || 0), 0),
    },
  });
}
