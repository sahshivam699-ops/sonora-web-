'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/supabase-browser';
import { Track } from '@/lib/types';
import { Shelf, TrackTable } from '@/components/sonora';

export default function Explore() {
  const [tracks, setTracks] = useState<Track[]>([]);
  useEffect(() => { api('/api/tracks?scope=public').then(d => setTracks(d.tracks)).catch(() => {}); }, []);
  const genres = [...new Set(tracks.map(t => t.genre).filter(Boolean))] as string[];
  const languages = [...new Set(tracks.map(t => t.language).filter(Boolean))] as string[];
  return <>
    <h1 className="pageTitle">Explore</h1>
    <p className="muted">Community music from everywhere — Nepali, Hindi, Maithili, English and beyond.</p>
    {genres.map(g => <Shelf key={g} title={g} tracks={tracks.filter(t => t.genre === g)} />)}
    {languages.map(l => <Shelf key={l} title={`${l} on SONORA`} tracks={tracks.filter(t => t.language === l)} />)}
    <h2>All public uploads</h2>
    {tracks.length ? <TrackTable tracks={tracks} /> :
      <p className="emptyState">The community shelf is empty. Upload the first public track and set the tone.</p>}
  </>;
}
