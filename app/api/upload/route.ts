import { NextResponse } from 'next/server';
import { configured, setupError, db, currentProfile, guestHash, rateLimit, signedPut, headObject, uuid, clean, handleOk } from '@/lib/server';

const AUDIO: Record<string, string[]> = {
  mp3: ['audio/mpeg'], m4a: ['audio/mp4', 'audio/x-m4a'], aac: ['audio/aac'],
  ogg: ['audio/ogg'], flac: ['audio/flac', 'audio/x-flac'], wav: ['audio/wav', 'audio/x-wav'],
};
const MAX_BYTES = 50 * 1024 * 1024; // 50 MB per file on the free launch

export async function POST(req: Request) {
  if (!configured()) return setupError();
  const body = await req.json().catch(() => ({}));
  const profile = await currentProfile(req);
  const gh = guestHash(req);

  if (body.action === 'complete') {
    const { data: t } = await db().from('tracks').select('*').eq('id', body.trackId).maybeSingle();
    if (!t) return NextResponse.json({ error: 'Upload not found' }, { status: 404 });
    const mine = (profile && t.owner_id === profile.id) || (gh && t.guest_key_hash === gh);
    if (!mine) return NextResponse.json({ error: 'Not your upload' }, { status: 403 });
    const head = await headObject(t.audio_key);
    if (!head || !head.ContentLength) return NextResponse.json({ error: 'Audio file did not arrive in storage. Try again.' }, { status: 400 });
    if (head.ContentLength > MAX_BYTES) return NextResponse.json({ error: 'File is larger than 50 MB' }, { status: 400 });
    await db().from('tracks').update({ status: 'ready', file_size: head.ContentLength }).eq('id', t.id);
    return NextResponse.json({ ok: true, trackId: t.id });
  }

  // action: init — validate, create pending track, return presigned direct-to-R2 URLs.
  const fileName = clean(body.fileName, 200);
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const mime = clean(body.mimeType, 80) || AUDIO[ext]?.[0] || '';
  const size = Number(body.fileSize || 0);
  if (!AUDIO[ext]) return NextResponse.json({ error: 'Only MP3, M4A, AAC, OGG, FLAC or WAV files are allowed' }, { status: 400 });
  if (size <= 0 || size > MAX_BYTES) return NextResponse.json({ error: 'Each file must be under 50 MB on the free launch' }, { status: 400 });
  const visibility = body.visibility === 'public' ? 'public' : 'private';
  if (visibility === 'public' && body.rightsAttested !== true)
    return NextResponse.json({ error: 'Confirm you own this music or have permission to share it publicly' }, { status: 400 });

  let uploaderName = 'Guest', uploaderHandle = 'guest';
  if (profile) { uploaderName = profile.display_name; uploaderHandle = profile.handle; }
  else {
    uploaderName = clean(body.creditName, 60) || 'Guest';
    const h = clean(body.creditHandle, 30).toLowerCase().replace(/^@/, '');
    uploaderHandle = handleOk(h) ? h : 'guest';
    if (!gh) return NextResponse.json({ error: 'Guest session missing — refresh and try again' }, { status: 400 });
  }
  const limitKey = profile ? `u:${profile.id}` : `g:${gh}`;
  if (!(await rateLimit(limitKey, 'upload', profile ? 30 : 8)))
    return NextResponse.json({ error: 'Daily upload limit reached. Try again tomorrow.' }, { status: 429 });

  const id = uuid();
  const audioKey = `audio/${id}.${ext}`;
  const coverExt = clean(body.coverFileName, 200).split('.').pop()?.toLowerCase();
  const coverMime = clean(body.coverMimeType, 80);
  const hasCover = coverExt && ['jpg', 'jpeg', 'png', 'webp'].includes(coverExt) && coverMime.startsWith('image/');
  const coverKey = hasCover ? `covers/${id}.${coverExt}` : null;

  const { error } = await db().from('tracks').insert({
    id, owner_id: profile?.id ?? null, guest_key_hash: profile ? null : gh,
    title: clean(body.title, 140) || fileName.replace(/\.[^.]+$/, ''),
    artist: clean(body.artist, 120) || uploaderName,
    album: clean(body.album, 120) || null, genre: clean(body.genre, 60) || null,
    language: clean(body.language, 60) || null,
    duration_sec: Number(body.durationSec) > 0 ? Math.round(Number(body.durationSec)) : null,
    audio_key: audioKey, cover_key: coverKey, file_name: fileName, file_size: size, mime_type: mime,
    visibility, downloads_allowed: body.downloadsAllowed !== false,
    status: 'pending', source: 'upload', uploader_name: uploaderName, uploader_handle: uploaderHandle,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({
    trackId: id,
    audioUploadUrl: await signedPut(audioKey, mime),
    coverUploadUrl: coverKey ? await signedPut(coverKey, coverMime) : null,
  });
}
