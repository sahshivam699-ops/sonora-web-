// Seed ONLY music you have verified rights to stream AND offer as downloads.
// Usage: fill TRACKS below with direct audio URLs you are licensed to redistribute,
// set the env vars (see .env.example), then run: npm run seed:licensed
// NOTE: Creative Commons credit alone is NOT enough if the artist prohibits
// standalone re-upload/streaming redistribution (e.g. Scott Buckley's library
// terms) — check each artist's terms before adding anything here.
import { createClient } from '@supabase/supabase-js';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';

const TRACKS = [
  // { title: '', artist: '', album: '', genre: '', language: '',
  //   audioUrl: 'https://…/track.mp3', licence: 'CC BY 4.0',
  //   licenceUrl: 'https://creativecommons.org/licenses/by/4.0/' },
];

const need = ['NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'R2_ACCOUNT_ID', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'R2_BUCKET'];
for (const k of need) if (!process.env[k]) { console.error(`Missing env var ${k}`); process.exit(1); }
if (!TRACKS.length) { console.log('No tracks configured in scripts/seed-licensed.mjs — nothing seeded.'); process.exit(0); }

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const r2 = new S3Client({ region: 'auto', endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY } });

for (const t of TRACKS) {
  const res = await fetch(t.audioUrl);
  if (!res.ok) { console.error('Download failed', t.title, res.status); continue; }
  const buf = Buffer.from(await res.arrayBuffer());
  const id = randomUUID(); const key = `audio/${id}.mp3`;
  await r2.send(new PutObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key, Body: buf, ContentType: 'audio/mpeg' }));
  const { error } = await db.from('tracks').insert({
    id, title: t.title, artist: t.artist, album: t.album || null, genre: t.genre || null,
    language: t.language || null, audio_key: key, file_size: buf.length, mime_type: 'audio/mpeg',
    visibility: 'public', downloads_allowed: true, status: 'ready', source: 'licensed',
    licence: t.licence, licence_url: t.licenceUrl, external_url: t.audioUrl,
    uploader_name: 'SONORA', uploader_handle: 'sonora',
  });
  console.log(error ? `Failed ${t.title}: ${error.message}` : `Seeded ${t.title}`);
}
