import path from 'node:path';
import { readRelative, MIME_BY_EXT } from '@/lib/storage';

/** เสิร์ฟไฟล์จาก storage (รูปหลักฐาน / โลโก้ / ฟอนต์) */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await params;
  const rel = parts.map(decodeURIComponent).join('/');
  if (rel.includes('..') || rel === 'db-config.json' || rel.startsWith('tmp/') || rel.startsWith('backups/')) return new Response('Not found', { status: 404 });
  try {
    const buf = await readRelative(rel);
    const type = MIME_BY_EXT[path.extname(rel).toLowerCase()] ?? 'application/octet-stream';
    return new Response(new Uint8Array(buf), {
      headers: {
        'Content-Type': type,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        ...(type === 'image/svg+xml' ? { 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'" } : {}),
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
