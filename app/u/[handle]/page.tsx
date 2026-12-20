'use client';
import { use, useEffect, useState } from 'react';
import { api } from '@/lib/supabase-browser';
import { Track } from '@/lib/types';
import { GradientHeader, TrackTable } from '@/components/sonora';

export default function UploaderProfile({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = use(params);
  const [data, setData] = useState<any>(null);
  useEffect(() => { api(`/api/profiles/${handle}`).then(setData).catch(() => setData({ profile: null, tracks: [] })); }, [handle]);
  if (!data) return <p className="muted">Loading…</p>;
  const tracks: Track[] = data.tracks || [];
  return <>
    <GradientHeader title={data.profile?.display_name || `@${handle}`} subtitle="Uploader profile" seed={handle} tracks={tracks}
      meta={`@${handle} · ${data.stats?.uploads ?? tracks.length} public uploads · ${data.stats?.plays ?? 0} plays · ${data.stats?.downloads ?? 0} downloads`} />
    {data.profile?.bio && <p className="muted">{data.profile.bio}</p>}
    {tracks.length ? <TrackTable tracks={tracks} /> :
      <p className="emptyState">No public uploads from @{handle} yet.</p>}
  </>;
}
