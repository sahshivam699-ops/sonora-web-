import { NextResponse } from 'next/server';
import { configured, db } from '@/lib/server';
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!configured()) return NextResponse.json({ ok: false });
  const { id } = await params;
  const { data: t } = await db().from('tracks').select('play_count').eq('id', id).maybeSingle();
  if (t) await db().from('tracks').update({ play_count: (t.play_count || 0) + 1 }).eq('id', id);
  return NextResponse.json({ ok: true });
}
