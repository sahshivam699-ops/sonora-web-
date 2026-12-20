'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/supabase-browser';
import { useSonora } from '@/components/sonora';

type Item = { file: File; title: string; status: string; progress: number };
const putWithProgress = (url: string, file: File, type: string, onP: (n: number) => void) => new Promise<void>((resolve, reject) => {
  const xhr = new XMLHttpRequest();
  xhr.open('PUT', url); xhr.setRequestHeader('Content-Type', type);
  xhr.upload.onprogress = e => { if (e.lengthComputable) onP(Math.round((e.loaded / e.total) * 100)); };
  xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Storage upload failed (${xhr.status}). Check R2 CORS in README.`)));
  xhr.onerror = () => reject(new Error('Network error during upload — check R2 CORS settings.'));
  xhr.send(file);
});
const durationOf = (file: File) => new Promise<number>(resolve => {
  const a = document.createElement('audio'); a.preload = 'metadata';
  a.onloadedmetadata = () => { resolve(Math.round(a.duration || 0)); URL.revokeObjectURL(a.src); };
  a.onerror = () => resolve(0); a.src = URL.createObjectURL(file);
});

export default function Upload() {
  const s = useSonora(); const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [cover, setCover] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const pick = (files: FileList | null) => {
    if (!files) return;
    setItems([...files].map(f => ({ file: f, title: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), status: 'Ready', progress: 0 })));
  };
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!items.length) { s.toast('Choose at least one audio file'); return; }
    const f = new FormData(e.currentTarget);
    setBusy(true);
    let done = 0;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const set = (patch: Partial<Item>) => setItems(prev => prev.map((x, j) => j === i ? { ...x, ...patch } : x));
      try {
        set({ status: 'Preparing…' });
        const init = await api('/api/upload', { method: 'POST', body: JSON.stringify({
          fileName: it.file.name, mimeType: it.file.type, fileSize: it.file.size,
          title: items.length === 1 ? String(f.get('title') || it.title) : it.title,
          artist: String(f.get('artist') || ''), album: String(f.get('album') || ''),
          genre: String(f.get('genre') || ''), language: String(f.get('language') || ''),
          durationSec: await durationOf(it.file),
          visibility: String(f.get('visibility')), downloadsAllowed: f.get('downloads') === 'on',
          rightsAttested: f.get('rights') === 'on',
          creditName: String(f.get('creditName') || ''), creditHandle: String(f.get('creditHandle') || ''),
          coverFileName: cover?.name || '', coverMimeType: cover?.type || '',
        }) });
        set({ status: 'Uploading…' });
        await putWithProgress(init.audioUploadUrl, it.file, it.file.type || 'audio/mpeg', n => set({ progress: n }));
        if (cover && init.coverUploadUrl) await putWithProgress(init.coverUploadUrl, cover, cover.type, () => {});
        await api('/api/upload', { method: 'POST', body: JSON.stringify({ action: 'complete', trackId: init.trackId }) });
        set({ status: '✓ Done', progress: 100 }); done++;
      } catch (err: any) { set({ status: `✕ ${err.message}` }); }
    }
    setBusy(false);
    if (done) { s.toast(`${done} track${done === 1 ? '' : 's'} uploaded to SONORA`); router.push('/library?tab=uploads'); }
  };

  return <>
    <h1 className="pageTitle">Upload music</h1>
    <p className="muted">MP3, M4A, AAC, OGG, FLAC or WAV · up to 50 MB each on the free launch · files go straight from your device to cloud storage.</p>
    <form ref={formRef} onSubmit={submit} className="form" style={{ maxWidth: 760 }}>
      <label>Audio files (bulk supported)
        <input type="file" accept=".mp3,.m4a,.aac,.ogg,.flac,.wav,audio/*" multiple onChange={e => pick(e.target.files)} /></label>
      {items.map((it, i) => <div key={i} className="fileRow"><div style={{ flex: 1 }}>
        <strong>{it.title}</strong> <span className="muted">({(it.file.size / 1048576).toFixed(1)} MB)</span>
        <div className="progress"><i style={{ width: `${it.progress}%` }} /></div></div><span className="muted">{it.status}</span></div>)}
      <div className="twoCol">
        <label>Title {items.length > 1 && '(bulk: taken from file names)'}<input name="title" placeholder="Song title" /></label>
        <label>Artist<input name="artist" placeholder="Performer name" /></label>
        <label>Album<input name="album" /></label>
        <label>Genre<input name="genre" placeholder="Bollywood, Nepali folk, Hip-hop…" /></label>
        <label>Language<input name="language" placeholder="Hindi, Nepali, Maithili, English…" /></label>
        <label>Cover image (optional)<input type="file" accept="image/*" onChange={e => setCover(e.target.files?.[0] || null)} /></label>
      </div>
      {!s.profile && <div className="twoCol">
        <label>Your credit name<input name="creditName" placeholder="Clutchy" /></label>
        <label>Your @handle<input name="creditHandle" placeholder="clutchy_fx" /></label>
      </div>}
      {s.profile && <p className="muted">Credit will show as <strong>Uploaded by {s.profile.display_name} @{s.profile.handle}</strong></p>}
      <label>Visibility
        <select name="visibility" defaultValue="private">
          <option value="private">🔒 Private — only me</option>
          <option value="public">🌍 Public — everyone can listen</option>
        </select></label>
      <label className="checkRow"><input type="checkbox" name="downloads" defaultChecked />
        Allow downloads (public listeners can download the original file)</label>
      <label className="checkRow"><input type="checkbox" name="rights" />
        I own this music or have permission to share it publicly. (Required for Public uploads)</label>
      <button className="btn primary big" disabled={busy || !items.length}>
        {busy ? 'Uploading…' : `Upload ${items.length || ''} track${items.length === 1 ? '' : 's'}`}</button>
      {!s.profile && <p className="muted">Uploading as guest — <button type="button" className="linkBtn" style={{ margin: 0 }} onClick={s.openAuth}>sign in</button> to keep credit and uploads across devices.</p>}
    </form>
  </>;
}
