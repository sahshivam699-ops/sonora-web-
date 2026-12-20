import { createClient } from '@supabase/supabase-js';
import { S3Client, GetObjectCommand, PutObjectCommand, HeadObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createHash, randomUUID } from 'crypto';
import { NextResponse } from 'next/server';

export const configured = () => Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY &&
  process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET);

export function db() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
}
export function r2() {
  return new S3Client({
    region: 'auto',
    endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID!, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY! },
  });
}
export const bucket = () => process.env.R2_BUCKET!;
export const hashKey = (k: string) => createHash('sha256').update(k).digest('hex');
export const uuid = () => randomUUID();
export const setupError = () => NextResponse.json({ error: 'SONORA is not configured yet. Add the Supabase and Cloudflare R2 environment variables (see README).', setup: true }, { status: 503 });

export async function currentUser(req: Request) {
  const auth = req.headers.get('authorization');
  if (!auth?.startsWith('Bearer ')) return null;
  const { data } = await db().auth.getUser(auth.slice(7));
  return data.user ?? null;
}
export async function currentProfile(req: Request) {
  const user = await currentUser(req); if (!user) return null;
  const { data } = await db().from('profiles').select('*').eq('id', user.id).single();
  return data ? { ...data, email: user.email } : null;
}
export const guestHash = (req: Request) => {
  const k = req.headers.get('x-guest-key'); return k && k.length >= 16 ? hashKey(k) : null;
};
export async function rateLimit(key: string, action: string, limit: number) {
  const day = new Date().toISOString().slice(0, 10);
  const { data } = await db().from('rate_limits').select('count').eq('key', key).eq('action', action).eq('day', day).maybeSingle();
  if ((data?.count ?? 0) >= limit) return false;
  await db().from('rate_limits').upsert({ key, action, day, count: (data?.count ?? 0) + 1 }, { onConflict: 'key,action,day' });
  return true;
}
export async function signedGet(key: string, downloadName?: string) {
  return getSignedUrl(r2(), new GetObjectCommand({
    Bucket: bucket(), Key: key,
    ...(downloadName ? { ResponseContentDisposition: `attachment; filename="${downloadName.replace(/"/g, '')}"` } : {}),
  }), { expiresIn: 3600 });
}
export async function signedPut(key: string, contentType: string) {
  return getSignedUrl(r2(), new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType }), { expiresIn: 3600 });
}
export async function headObject(key: string) {
  try { return await r2().send(new HeadObjectCommand({ Bucket: bucket(), Key: key })); } catch { return null; }
}
export async function deleteObject(key: string) {
  try { await r2().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key })); } catch { /* best effort */ }
}
const TRACK_COLS = 'id,title,artist,album,genre,language,duration_sec,visibility,downloads_allowed,status,play_count,download_count,like_count,created_at,owner_id,uploader_name,uploader_handle,source,licence,licence_url,cover_key';
export async function presentTracks(rows: any[], userId?: string | null) {
  let liked = new Set<string>();
  if (userId && rows.length) {
    const { data } = await db().from('likes').select('track_id').eq('user_id', userId).in('track_id', rows.map(r => r.id));
    liked = new Set((data || []).map((l: any) => l.track_id));
  }
  return Promise.all(rows.map(async ({ cover_key, ...r }) => ({
    ...r, liked: liked.has(r.id), cover_url: cover_key ? await signedGet(cover_key) : null,
  })));
}
export { TRACK_COLS };
export const clean = (v: unknown, max = 200) => typeof v === 'string' ? v.trim().slice(0, max) : '';
export const handleOk = (h: string) => /^[a-z0-9_]{3,30}$/.test(h);
