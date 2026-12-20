'use client';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { api, supabaseBrowser, isConfigured, guestKey } from '@/lib/supabase-browser';
import { Track, Playlist, Profile, fmtTime, gradientFor } from '@/lib/types';

type Ctx = {
  user: any; profile: Profile | null; configured: boolean;
  queue: Track[]; current: Track | null; playing: boolean;
  playTrack: (t: Track, list?: Track[]) => void; toggle: () => void; next: () => void; prev: () => void;
  guestLikes: string[]; toggleLike: (t: Track) => Promise<void>;
  playlists: Playlist[]; createPlaylist: (name: string) => Promise<void>;
  addToPlaylist: (pid: string, t: Track) => Promise<void>; removeFromPlaylist: (pid: string, tid: string) => Promise<void>;
  deletePlaylist: (pid: string) => Promise<void>; refreshPlaylists: () => Promise<void>;
  downloads: Track[]; recordDownload: (t: Track) => void;
  toast: (m: string) => void; openAuth: () => void; signOut: () => Promise<void>;
};
const SonoraCtx = createContext<Ctx>(null as any);
export const useSonora = () => useContext(SonoraCtx);
const ls = (k: string, d: any) => { try { return JSON.parse(localStorage.getItem(k) || '') ?? d; } catch { return d; } };

export function SonoraProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [idx, setIdx] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<0 | 1 | 2>(0);
  const [time, setTime] = useState(0); const [dur, setDur] = useState(0); const [vol, setVol] = useState(0.9);
  const [guestLikes, setGuestLikes] = useState<string[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [downloads, setDownloads] = useState<Track[]>([]);
  const [toastMsg, setToastMsg] = useState('');
  const [authOpen, setAuthOpen] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const audioRef = useRef<HTMLAudioElement>(null);
  const current = idx >= 0 ? queue[idx] : null;
  const pathname = usePathname(); const router = useRouter();

  const toast = useCallback((m: string) => { setToastMsg(m); setTimeout(() => setToastMsg(''), 3200); }, []);

  useEffect(() => {
    setGuestLikes(ls('sonora_guest_likes', []));
    setDownloads(ls('sonora_downloads', []));
    const t = localStorage.getItem('sonora_theme') as any; if (t) setTheme(t);
    guestKey();
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('sonora_theme', theme); }, [theme]);

  const refreshPlaylists = useCallback(async () => {
    if (user) { try { const d = await api('/api/playlists'); setPlaylists(d.playlists); return; } catch { /* fall through */ } }
    setPlaylists(ls('sonora_guest_playlists', []));
  }, [user]);

  useEffect(() => {
    const sb = supabaseBrowser(); if (!sb) { refreshPlaylists(); return; }
    const load = async (u: any) => {
      setUser(u);
      if (u) { const { data } = await sb.from('profiles').select('*').eq('id', u.id).single(); setProfile(data); }
      else setProfile(null);
    };
    sb.auth.getUser().then(({ data }) => load(data.user));
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => load(s?.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);
  useEffect(() => { refreshPlaylists(); }, [user]);

  const playTrack = useCallback((t: Track, list?: Track[]) => {
    const q = list && list.length ? list : [t];
    setQueue(q); setIdx(Math.max(0, q.findIndex(x => x.id === t.id)));
  }, []);
  useEffect(() => {
    const a = audioRef.current; if (!a || !current) return;
    a.src = `/api/tracks/${current.id}/stream`;
    a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    api(`/api/tracks/${current.id}/play`, { method: 'POST', body: '{}' }).catch(() => {});
  }, [current?.id]);
  const toggle = () => { const a = audioRef.current; if (!a || !current) return; playing ? a.pause() : a.play(); setPlaying(!playing); };
  const step = (d: number) => {
    if (!queue.length) return;
    if (shuffle && d > 0) { setIdx(Math.floor(Math.random() * queue.length)); return; }
    let n = idx + d;
    if (n >= queue.length) { if (repeat === 1) n = 0; else { setPlaying(false); return; } }
    if (n < 0) n = 0;
    setIdx(n);
  };
  const onEnded = () => { if (repeat === 2 && audioRef.current) { audioRef.current.currentTime = 0; audioRef.current.play(); } else step(1); };

  const toggleLike = async (t: Track) => {
    if (user) { try { await api(`/api/tracks/${t.id}/like`, { method: 'POST', body: '{}' }); toast('Liked Songs updated'); } catch (e: any) { toast(e.message); } return; }
    const nextLikes = guestLikes.includes(t.id) ? guestLikes.filter(x => x !== t.id) : [...guestLikes, t.id];
    setGuestLikes(nextLikes); localStorage.setItem('sonora_guest_likes', JSON.stringify(nextLikes));
    const likedTracks = ls('sonora_guest_liked_tracks', []) as Track[];
    const nt = nextLikes.includes(t.id) ? [t, ...likedTracks.filter(x => x.id !== t.id)] : likedTracks.filter(x => x.id !== t.id);
    localStorage.setItem('sonora_guest_liked_tracks', JSON.stringify(nt));
    toast(nextLikes.includes(t.id) ? 'Added to Liked Songs (this device)' : 'Removed from Liked Songs');
  };
  const saveGuestPlaylists = (p: Playlist[]) => { setPlaylists(p); localStorage.setItem('sonora_guest_playlists', JSON.stringify(p)); };
  const createPlaylist = async (name: string) => {
    if (user) { const d = await api('/api/playlists', { method: 'POST', body: JSON.stringify({ name }) }); setPlaylists([...playlists, d.playlist]); }
    else saveGuestPlaylists([...playlists, { id: 'local-' + Date.now(), name, description: null, track_ids: [], local: true }]);
    toast('Playlist created');
  };
  const addToPlaylist = async (pid: string, t: Track) => {
    if (user && !pid.startsWith('local-')) await api(`/api/playlists/${pid}/tracks`, { method: 'POST', body: JSON.stringify({ trackId: t.id }) });
    const p = playlists.map(x => x.id === pid ? { ...x, track_ids: [...new Set([...x.track_ids, t.id])] } : x);
    if (user) setPlaylists(p); else saveGuestPlaylists(p);
    const cache = ls('sonora_track_cache', {}); cache[t.id] = t; localStorage.setItem('sonora_track_cache', JSON.stringify(cache));
    toast('Added to playlist');
  };
  const removeFromPlaylist = async (pid: string, tid: string) => {
    if (user && !pid.startsWith('local-')) await api(`/api/playlists/${pid}/tracks`, { method: 'DELETE', body: JSON.stringify({ trackId: tid }) });
    const p = playlists.map(x => x.id === pid ? { ...x, track_ids: x.track_ids.filter(i => i !== tid) } : x);
    if (user) setPlaylists(p); else saveGuestPlaylists(p);
  };
  const deletePlaylist = async (pid: string) => {
    if (user && !pid.startsWith('local-')) await api('/api/playlists', { method: 'DELETE', body: JSON.stringify({ id: pid }) });
    const p = playlists.filter(x => x.id !== pid);
    if (user) setPlaylists(p); else saveGuestPlaylists(p);
  };
  const recordDownload = (t: Track) => {
    const d = [t, ...downloads.filter(x => x.id !== t.id)]; setDownloads(d);
    localStorage.setItem('sonora_downloads', JSON.stringify(d));
  };
  const signOut = async () => { await supabaseBrowser()?.auth.signOut(); toast('Signed out — guest mode on'); };

  const ctx: Ctx = {
    user, profile, configured: isConfigured(), queue, current, playing, playTrack, toggle,
    next: () => step(1), prev: () => step(-1), guestLikes, toggleLike, playlists, createPlaylist,
    addToPlaylist, removeFromPlaylist, deletePlaylist, refreshPlaylists, downloads, recordDownload,
    toast, openAuth: () => setAuthOpen(true), signOut,
  };
  const nav = [['/', 'Home', '⌂'], ['/search', 'Search', '⌕'], ['/explore', 'Explore', '◎'], ['/library', 'Your Library', '▤']];
  return (
    <SonoraCtx.Provider value={ctx}>
      <div className="shell">
        <aside className="sidebar">
          <Link href="/" className="logo"><span className="logoMark">◉</span> SONORA</Link>
          <nav>{nav.map(([href, label, icon]) => (
            <Link key={href} href={href} className={pathname === href ? 'navItem active' : 'navItem'}><span>{icon}</span>{label}</Link>
          ))}</nav>
          <div className="sideLibrary">
            <div className="sideHead"><span>Your Library</span>
              <button className="iconBtn" title="Create playlist" onClick={() => { const n = prompt('Playlist name'); if (n) createPlaylist(n); }}>+</button></div>
            <Link href="/library?tab=liked" className="sideItem"><span className="thumb likedThumb">♥</span>Liked Songs</Link>
            <Link href="/library?tab=uploads" className="sideItem"><span className="thumb">⬆</span>My uploads</Link>
            <Link href="/library?tab=downloads" className="sideItem"><span className="thumb">⬇</span>Downloads</Link>
            {playlists.map(p => <Link key={p.id} href={`/library?playlist=${p.id}`} className="sideItem">
              <span className="thumb" style={{ background: gradientFor(p.name) }}>♪</span>{p.name}</Link>)}
          </div>
          <div className="sideFoot">
            <Link href="/about">About</Link><Link href="/terms">Terms</Link><Link href="/privacy">Privacy</Link><Link href="/copyright">Copyright</Link>
            <p>Designed &amp; Conceptualized by <a href="https://www.instagram.com/clutchy_fx/" target="_blank" rel="noreferrer">@clutchy_fx</a></p>
          </div>
        </aside>
        <main className="main">
          <header className="topbar">
            <div className="topNav">
              <button className="iconBtn" onClick={() => router.back()}>‹</button>
              <button className="iconBtn" onClick={() => router.forward()}>›</button>
            </div>
            <form className="searchPill" onSubmit={e => { e.preventDefault(); const q = new FormData(e.currentTarget).get('q'); router.push(`/search?q=${encodeURIComponent(String(q || ''))}`); }}>
              <span>⌕</span><input name="q" placeholder="Search songs, artists, uploaders…" />
            </form>
            <div className="topActions">
              <button className="iconBtn" title="Toggle light/dark" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? '☀' : '☾'}</button>
              <Link href="/upload" className="btn ghost">⬆ Upload</Link>
              {profile ? <>
                {profile.role === 'admin' && <Link href="/admin" className="btn ghost">Admin</Link>}
                <Link href={`/u/${profile.handle}`} className="avatar" title={`${profile.display_name} @${profile.handle}`}>{profile.display_name.slice(0, 1).toUpperCase()}</Link>
                <button className="btn ghost" onClick={signOut}>Sign out</button>
              </> : <button className="btn primary" onClick={() => setAuthOpen(true)}>Sign in</button>}
            </div>
          </header>
          {!isConfigured() && <div className="setupBanner"><strong>Setup needed:</strong> SONORA is running without its database/storage keys, so uploads and accounts are paused. The owner can finish the free setup in the README (Supabase + Cloudflare R2 + Vercel env vars).</div>}
          <div className="content">{children}</div>
        </main>
      </div>
      <nav className="mobileTabs">
        {[['/', '⌂', 'Home'], ['/search', '⌕', 'Search'], ['/upload', '⬆', 'Upload'], ['/library', '▤', 'Library'], [profile ? `/u/${profile.handle}` : '/library', '◉', 'Profile']].map(([href, icon, label]) => (
          <Link key={label} href={href} className={pathname === href ? 'tab active' : 'tab'}><span>{icon}</span>{label}</Link>))}
      </nav>
      <footer className="player">
        <div className="nowPlaying">
          {current ? <><Cover track={current} size={52} /><div className="npText">
            <strong>{current.title}</strong><span>{current.artist} · Uploaded by {current.uploader_name} @{current.uploader_handle}</span></div>
            <button className="iconBtn" onClick={() => toggleLike(current)}>{(current.liked || guestLikes.includes(current.id)) ? '♥' : '♡'}</button></>
            : <span className="muted">Pick a song — SONORA is ad-free, always.</span>}
        </div>
        <div className="controls">
          <div className="controlRow">
            <button className={shuffle ? 'iconBtn on' : 'iconBtn'} title="Shuffle" onClick={() => setShuffle(!shuffle)}>⇄</button>
            <button className="iconBtn" onClick={() => step(-1)}>⏮</button>
            <button className="playBtn" onClick={toggle}>{playing ? '⏸' : '▶'}</button>
            <button className="iconBtn" onClick={() => step(1)}>⏭</button>
            <button className={repeat ? 'iconBtn on' : 'iconBtn'} title="Repeat" onClick={() => setRepeat(((repeat + 1) % 3) as any)}>↻{repeat === 2 ? '¹' : ''}</button>
          </div>
          <div className="seekRow"><span>{fmtTime(time)}</span>
            <input type="range" min={0} max={dur || 0} step={0.1} value={time}
              onChange={e => { if (audioRef.current) audioRef.current.currentTime = Number(e.target.value); }} />
            <span>{fmtTime(dur)}</span></div>
        </div>
        <div className="playerRight">
          <button className="iconBtn" title="Queue" onClick={() => setShowQueue(!showQueue)}>☰</button>
          <span>🔊</span><input type="range" min={0} max={1} step={0.01} value={vol}
            onChange={e => { setVol(Number(e.target.value)); if (audioRef.current) audioRef.current.volume = Number(e.target.value); }} />
        </div>
        <audio ref={audioRef} onTimeUpdate={e => setTime(e.currentTarget.currentTime)}
          onLoadedMetadata={e => setDur(e.currentTarget.duration)}
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={onEnded} />
      </footer>
      {showQueue && <div className="queueDrawer"><div className="sideHead"><strong>Queue</strong>
        <button className="iconBtn" onClick={() => setShowQueue(false)}>✕</button></div>
        {queue.length ? queue.map((t, i) => <button key={t.id + i} className={i === idx ? 'queueItem active' : 'queueItem'}
          onClick={() => setIdx(i)}><Cover track={t} size={40} /><span><strong>{t.title}</strong><small>{t.artist}</small></span></button>)
          : <p className="muted">Queue is empty.</p>}</div>}
      {authOpen && <AuthModal close={() => setAuthOpen(false)} />}
      {toastMsg && <div className="toast">{toastMsg}</div>}
    </SonoraCtx.Provider>
  );
}

export function Cover({ track, size = 56 }: { track: Track; size?: number }) {
  return track.cover_url
    ? <img src={track.cover_url} alt="" className="cover" style={{ width: size, height: size }} />
    : <span className="cover coverFallback" style={{ width: size, height: size, background: gradientFor(track.title + track.artist) }}>♪</span>;
}

export function TrackRow({ track, list, index, onRemove }: { track: Track; list: Track[]; index?: number; onRemove?: () => void }) {
  const s = useSonora();
  const liked = track.liked || s.guestLikes.includes(track.id);
  const download = async () => {
    const res = await fetch(`/api/tracks/${track.id}/stream?download=1`, { headers: { 'x-guest-key': guestKey() } });
    if (!res.ok) { const d = await res.json().catch(() => ({})); s.toast(d.error || 'Download not available'); return; }
    const blob = await res.blob(); const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `${track.artist} - ${track.title}`; a.click();
    URL.revokeObjectURL(a.href); s.recordDownload(track); s.toast('Download started');
  };
  const report = async () => {
    const reason = prompt('Report reason (e.g. Copyright, Spam, Abuse)');
    if (!reason) return;
    try { await api(`/api/tracks/${track.id}/report`, { method: 'POST', body: JSON.stringify({ reason }) }); s.toast('Report sent to admin'); }
    catch (e: any) { s.toast(e.message); }
  };
  const addTo = async () => {
    if (!s.playlists.length) { const n = prompt('New playlist name'); if (n) { await s.createPlaylist(n); s.toast('Playlist created — tap + again to add'); } return; }
    const names = s.playlists.map((p, i) => `${i + 1}. ${p.name}`).join('\n');
    const pick = prompt(`Add to which playlist?\n${names}`); const p = s.playlists[Number(pick) - 1];
    if (p) await s.addToPlaylist(p.id, track);
  };
  return (
    <div className={`trackRow ${s.current?.id === track.id ? 'playing' : ''}`}>
      <button className="rowIndex" onClick={() => s.playTrack(track, list)}>{s.current?.id === track.id && s.playing ? '❚❚' : (index !== undefined ? index + 1 : '▶')}</button>
      <Cover track={track} size={44} />
      <div className="rowMain" onClick={() => s.playTrack(track, list)}>
        <strong>{track.title}</strong>
        <span>{track.artist} · <Link href={`/u/${track.uploader_handle}`} onClick={e => e.stopPropagation()}>Uploaded by {track.uploader_name} @{track.uploader_handle}</Link>
          {track.licence ? ` · ${track.licence}` : ''}{track.visibility === 'private' ? ' · Private' : ''}</span>
      </div>
      <span className="rowAlbum">{track.album || '—'}</span>
      <span className="rowStat" title="Plays">▶ {track.play_count}</span>
      <span className="rowTime">{fmtTime(track.duration_sec)}</span>
      <div className="rowActions">
        <button className="iconBtn" title="Like" onClick={() => s.toggleLike(track)}>{liked ? '♥' : '♡'}</button>
        <button className="iconBtn" title="Add to playlist" onClick={addTo}>+</button>
        {(track.downloads_allowed || track.visibility === 'private') &&
          <button className="iconBtn" title="Download" onClick={download}>⬇</button>}
        <button className="iconBtn" title="Report" onClick={report}>⚑</button>
        {onRemove && <button className="iconBtn" title="Remove" onClick={onRemove}>✕</button>}
      </div>
    </div>
  );
}

export function TrackTable({ tracks, onRemove }: { tracks: Track[]; onRemove?: (t: Track) => void }) {
  if (!tracks.length) return null;
  return <div className="trackTable">
    <div className="trackRow head"><span>#</span><span /><span>Title</span><span className="rowAlbum">Album</span><span className="rowStat">Plays</span><span>Time</span><span /></div>
    {tracks.map((t, i) => <TrackRow key={t.id} track={t} list={tracks} index={i} onRemove={onRemove ? () => onRemove(t) : undefined} />)}
  </div>;
}

export function TrackCard({ track, list }: { track: Track; list: Track[] }) {
  const s = useSonora();
  return <div className="card" onClick={() => s.playTrack(track, list)}>
    <div className="cardCover"><Cover track={track} size={150} /><span className="cardPlay">▶</span></div>
    <strong>{track.title}</strong><span>{track.artist}</span>
    <small>Uploaded by {track.uploader_name} @{track.uploader_handle}</small>
  </div>;
}

export function Shelf({ title, tracks, empty }: { title: string; tracks: Track[]; empty?: string }) {
  return <section className="shelf"><h2>{title}</h2>
    {tracks.length ? <div className="shelfRow">{tracks.map(t => <TrackCard key={t.id} track={t} list={tracks} />)}</div>
      : <p className="emptyState">{empty || 'Nothing here yet.'}</p>}</section>;
}

export function GradientHeader({ title, subtitle, meta, seed, tracks }: { title: string; subtitle: string; meta: string; seed: string; tracks: Track[] }) {
  const s = useSonora();
  return <div className="gradHeader" style={{ background: gradientFor(seed) }}>
    <span className="gradThumb">♪</span>
    <div><small>{subtitle}</small><h1>{title}</h1><p>{meta}</p>
      <button className="btn primary big" disabled={!tracks.length} onClick={() => tracks[0] && s.playTrack(tracks[0], tracks)}>▶ Play</button></div>
  </div>;
}

function AuthModal({ close }: { close: () => void }) {
  const s = useSonora();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setBusy(true); setErr('');
    const f = new FormData(e.currentTarget);
    const sb = supabaseBrowser();
    if (!sb) { setErr('Accounts are not configured yet (see README setup).'); setBusy(false); return; }
    try {
      if (mode === 'up') {
        const handle = String(f.get('handle') || '').toLowerCase().replace(/^@/, '');
        if (!/^[a-z0-9_]{3,30}$/.test(handle)) throw new Error('Handle must be 3–30 lowercase letters, numbers or _');
        const { error } = await sb.auth.signUp({
          email: String(f.get('email')), password: String(f.get('password')),
          options: { data: { display_name: String(f.get('name')), handle } },
        });
        if (error) throw error;
        s.toast('Account created — check email if confirmation is on, then sign in. Your uploads will credit @' + handle);
      } else {
        const { error } = await sb.auth.signInWithPassword({ email: String(f.get('email')), password: String(f.get('password')) });
        if (error) throw error;
        s.toast('Welcome back to SONORA');
      }
      close();
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };
  return <div className="modalWrap" onClick={close}><div className="modal" onClick={e => e.stopPropagation()}>
    <h2>{mode === 'in' ? 'Sign in to SONORA' : 'Create your SONORA account'}</h2>
    <p className="muted">Optional — guests can listen, upload and download. An account keeps your credit, likes and playlists everywhere.</p>
    <form onSubmit={submit} className="form">
      {mode === 'up' && <><label>Display name<input name="name" required placeholder="Clutchy" /></label>
        <label>@handle<input name="handle" required placeholder="clutchy_fx" /></label></>}
      <label>Email<input name="email" type="email" required /></label>
      <label>Password<input name="password" type="password" required minLength={6} /></label>
      {err && <p className="error">{err}</p>}
      <button className="btn primary big" disabled={busy}>{busy ? 'Working…' : mode === 'in' ? 'Sign in' : 'Create account'}</button>
    </form>
    <button className="linkBtn" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
      {mode === 'in' ? 'New here? Create an account for upload credit' : 'Already have an account? Sign in'}</button>
  </div></div>;
}
