'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '@/lib/supabase-browser';
import { Track } from '@/lib/types';
import { TrackTable } from '@/components/sonora';

function SearchInner() {
  const params = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const [tracks, setTracks] = useState<Track[]>([]);
  useEffect(() => { setQ(params.get('q') || ''); }, [params]);
  useEffect(() => {
    const t = setTimeout(() => {
      api(`/api/tracks?scope=public&q=${encodeURIComponent(q)}`).then(d => setTracks(d.tracks)).catch(() => setTracks([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  return <>
    <h1 className="pageTitle">Search</h1>
    <input value={q} onChange={e => setQ(e.target.value)} placeholder="Songs, artists, albums, genres, @handles…" autoFocus />
    <p className="muted">{q ? `${tracks.length} result${tracks.length === 1 ? '' : 's'} for “${q}”` : 'Everything public on SONORA'}</p>
    {tracks.length ? <TrackTable tracks={tracks} /> :
      <p className="emptyState">No matches yet. Try another name — or upload it yourself and give it a home.</p>}
  </>;
}
export default function Search() { return <Suspense><SearchInner /></Suspense>; }
