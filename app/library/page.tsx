'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/supabase-browser';
import { Track } from '@/lib/types';
import { GradientHeader, TrackTable, useSonora } from '@/components/sonora';

function LibraryInner() {
  const s = useSonora();
  const params = useSearchParams();
  const tab = params.get('tab') || (params.get('playlist') ? 'playlist' : 'liked');
  const [liked, setLiked] = useState<Track[]>([]);
  const [mine, setMine] = useState<Track[]>([]);
  const [allPublic, setAllPublic] = useState<Track[]>([]);
  const playlist = s.playlists.find(p => p.id === params.get('playlist'));

  const load = () => {
    if (s.user) api('/api/likes').then(d => setLiked(d.tracks)).catch(() => {});
    else { try { setLiked(JSON.parse(localStorage.getItem('sonora_guest_liked_tracks') || '[]')); } catch { setLiked([]); } }
    api('/api/tracks?scope=mine').then(d => setMine(d.tracks)).catch(() => {});
    api('/api/tracks?scope=public').then(d => setAllPublic(d.tracks)).catch(() => {});
  };
  useEffect(load, [s.user, s.guestLikes.join(',')]);

  const playlistTracks = playlist ? playlist.track_ids.map(id =>
    allPublic.find(t => t.id === id) || mine.find(t => t.id === id) ||
    (JSON.parse(localStorage.getItem('sonora_track_cache') || '{}')[id] as Track)).filter(Boolean) : [];

  const flip = async (t: Track, patch: any) => {
    try { await api('/api/tracks', { method: 'PATCH', body: JSON.stringify({ id: t.id, ...patch }) }); s.toast('Updated'); load(); }
    catch (e: any) { s.toast(e.message); }
  };
  const del = async (t: Track) => {
    if (!confirm(`Delete “${t.title}” permanently?`)) return;
    try { await api('/api/tracks', { method: 'DELETE', body: JSON.stringify({ id: t.id }) }); s.toast('Deleted'); load(); }
    catch (e: any) { s.toast(e.message); }
  };

  if (tab === 'playlist' && playlist) return <>
    <GradientHeader title={playlist.name} subtitle="Playlist" seed={playlist.name} tracks={playlistTracks}
      meta={`${playlistTracks.length} songs${playlist.local ? ' · saved on this device — sign in to sync' : ''}`} />
    {playlistTracks.length
      ? <TrackTable tracks={playlistTracks} onRemove={t => s.removeFromPlaylist(playlist.id, t.id)} />
      : <p className="emptyState">No songs yet. Find a track and tap + to add it here.</p>}
    <button className="btn ghost" style={{ marginTop: 18 }} onClick={() => { if (confirm('Delete this playlist?')) s.deletePlaylist(playlist.id); }}>Delete playlist</button>
  </>;

  const tabs: [string, string][] = [['liked', 'Liked Songs'], ['uploads', 'My uploads'], ['downloads', 'Downloads']];
  return <>
    <h1 className="pageTitle">Your Library</h1>
    <div className="chips">{tabs.map(([k, label]) =>
      <Link key={k} href={`/library?tab=${k}`} className={tab === k ? 'chip active' : 'chip'}>{label}</Link>)}
      <button className="chip" onClick={() => { const n = prompt('Playlist name'); if (n) s.createPlaylist(n); }}>+ New playlist</button></div>
    {s.playlists.length > 0 && <div className="chips">{s.playlists.map(p =>
      <Link key={p.id} href={`/library?playlist=${p.id}`} className="chip">♪ {p.name} ({p.track_ids.length})</Link>)}</div>}

    {tab === 'liked' && <>
      <GradientHeader title="Liked Songs" subtitle="Playlist" seed="liked" tracks={liked}
        meta={`${liked.length} songs${s.user ? '' : ' · saved on this device — sign in to sync everywhere'}`} />
      {liked.length ? <TrackTable tracks={liked} /> : <p className="emptyState">Tap ♥ on any song and it lands here.</p>}</>}

    {tab === 'uploads' && <>
      <div className="uploadStrip"><div><strong>Your cloud library</strong>
        <p className="muted" style={{ margin: '4px 0 0' }}>Private stays yours. Flip a track Public and everyone can listen.</p></div>
        <Link href="/upload" className="btn primary">⬆ Upload music</Link></div>
      {mine.length ? mine.map(t => <div key={t.id} className="adminCard">
        <TrackTable tracks={[t]} />
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 8 }}>
          <span className="muted">{t.visibility === 'public' ? '🌍 Public' : '🔒 Private'} · ▶ {t.play_count} · ⬇ {t.download_count} · ♥ {t.like_count}</span>
          <button className="btn ghost" onClick={() => flip(t, { visibility: t.visibility === 'public' ? 'private' : 'public' })}>
            Make {t.visibility === 'public' ? 'private' : 'public'}</button>
          <button className="btn ghost" onClick={() => flip(t, { downloads_allowed: !t.downloads_allowed })}>
            Downloads: {t.downloads_allowed ? 'on' : 'off'}</button>
          <button className="btn ghost" onClick={() => del(t)}>Delete</button>
        </div></div>)
        : <p className="emptyState">No uploads yet. Your private cloud library starts with one file.</p>}</>}

    {tab === 'downloads' && <>
      <GradientHeader title="Downloads" subtitle="On this device" seed="downloads" tracks={s.downloads}
        meta={`${s.downloads.length} downloaded tracks`} />
      {s.downloads.length ? <TrackTable tracks={s.downloads} /> :
        <p className="emptyState">Tracks you download from SONORA will be listed here.</p>}</>}
  </>;
}
export default function Library() { return <Suspense><LibraryInner /></Suspense>; }
