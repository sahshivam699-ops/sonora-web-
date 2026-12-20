'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/supabase-browser';
import { useSonora } from '@/components/sonora';

export default function Admin() {
  const s = useSonora();
  const [reports, setReports] = useState<any[]>([]);
  const [err, setErr] = useState('');
  const load = () => api('/api/admin').then(d => setReports(d.reports)).catch(e => setErr(e.message));
  useEffect(() => { if (s.profile) load(); }, [s.profile]);
  const act = async (r: any, action: string) => {
    try { await api('/api/admin', { method: 'POST', body: JSON.stringify({ reportId: r.id, trackId: r.track_id, action }) }); s.toast('Done'); load(); }
    catch (e: any) { s.toast(e.message); }
  };
  if (!s.profile) return <><h1 className="pageTitle">Admin</h1><p className="emptyState">Sign in with the admin account.</p></>;
  if (s.profile.role !== 'admin') return <><h1 className="pageTitle">Admin</h1>
    <p className="emptyState">This account is not an admin. The owner can promote it in Supabase (see README).</p></>;
  return <>
    <h1 className="pageTitle">Moderation</h1>
    <p className="muted">Reports from listeners. Hide first, remove for clear copyright/abuse, restore if it was a mistake.</p>
    {err && <p className="error">{err}</p>}
    {reports.length ? reports.map(r => <div key={r.id} className="adminCard">
      <strong>{r.track?.title || 'Deleted track'}</strong> — {r.track?.artist}
      <div className="muted">Uploaded by {r.track?.uploader_name} @{r.track?.uploader_handle} · status: {r.track?.status} · {r.track?.visibility}</div>
      <div>Report: <strong>{r.reason}</strong>{r.details ? ` — ${r.details}` : ''} <span className="muted">({r.status}, {new Date(r.created_at).toLocaleString()})</span></div>
      <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap' }}>
        <button className="btn ghost" onClick={() => act(r, 'hide')}>Hide track</button>
        <button className="btn ghost" onClick={() => act(r, 'remove')}>Remove + delete file</button>
        <button className="btn ghost" onClick={() => act(r, 'restore')}>Restore</button>
        <button className="btn ghost" onClick={() => act(r, 'dismiss')}>Dismiss report</button>
      </div></div>)
      : <p className="emptyState">No reports. The community is behaving.</p>}
  </>;
}
