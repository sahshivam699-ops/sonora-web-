'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/supabase-browser';
import { Track, gradientFor } from '@/lib/types';
import { Shelf, useSonora } from '@/components/sonora';

export default function Home() {
  const s = useSonora();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [licensed, setLicensed] = useState<Track[]>([]);
  const [chip, setChip] = useState('All');
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  useEffect(() => {
    api('/api/tracks?scope=public').then(d => setTracks(d.tracks)).catch(() => {});
    api('/api/tracks?scope=licensed').then(d => setLicensed(d.tracks)).catch(() => {});
  }, []);
  const byPlays = [...tracks].sort((a, b) => b.play_count - a.play_count);
  const tiles: [string, string, string][] = [
    ['♥', 'Liked Songs', '/library?tab=liked'], ['⬆', 'My uploads', '/library?tab=uploads'],
    ['⬇', 'Downloads', '/library?tab=downloads'], ['◎', 'Explore community', '/explore'],
    ...s.playlists.slice(0, 4).map(p => ['♪', p.name, `/library?playlist=${p.id}`] as [string, string, string]),
  ];
  return <>
    <h1 className="greeting">{greeting}{s.profile ? `, ${s.profile.display_name}` : ''}</h1>
    <div className="chips">{['All', 'Music', 'Community', 'Licensed'].map(c =>
      <button key={c} className={chip === c ? 'chip active' : 'chip'} onClick={() => setChip(c)}>{c}</button>)}</div>
    <div className="quickGrid">{tiles.map(([icon, label, href]) =>
      <Link key={label} href={href} className="quickTile"><span className="thumb" style={{ background: gradientFor(label) }}>{icon}</span>{label}</Link>)}</div>
    <div className="uploadStrip"><div><strong>Share your sound with everyone.</strong>
      <p className="muted" style={{ margin: '4px 0 0' }}>Upload from your device, choose Public, get “Uploaded by” credit. No account needed.</p></div>
      <Link href="/upload" className="btn primary big">⬆ Upload</Link></div>
    {(chip === 'All' || chip === 'Community' || chip === 'Music') &&
      <Shelf title="Fresh from the community" tracks={tracks.slice(0, 14)}
        empty="No public uploads yet — be the first voice on SONORA. Tap Upload and share a song you have the rights to." />}
    {(chip === 'All' || chip === 'Music') && byPlays.length > 0 &&
      <Shelf title="Most played on SONORA" tracks={byPlays.slice(0, 14)} />}
    {(chip === 'All' || chip === 'Licensed') &&
      <Shelf title="Licensed catalogue" tracks={licensed}
        empty="Licensed tracks will appear here once the owner seeds music with verified streaming/download rights." />}
  </>;
}
