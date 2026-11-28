import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { buildDistribution } from '@/lib/distribution';
import { handle } from '@/lib/http';

export const dynamic = 'force-dynamic';

/**
 * GET /api/distribution?template=1   → ไฟล์ระบบ (.zip) + คู่มือ (+ แม่แบบการตั้งค่า)
 * GET /api/distribution?guide=1      → คู่มือติดตั้ง (.md)
 */
export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams;
  if (sp.get('guide')) {
    const md = await readFile(path.join(process.cwd(), 'docs/INSTALL-TH.md'));
    return new Response(new Uint8Array(md), {
      headers: { 'Content-Type': 'text/markdown; charset=utf-8', 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent('คู่มือติดตั้ง-Smart-Hospital.md')}` },
    });
  }
  const { buffer, version } = await buildDistribution({ includeTemplate: sp.get('template') === '1' });
  return new Response(new Uint8Array(buffer), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="smart-hospital-system-${version}.zip"`,
      'Content-Length': String(buffer.length),
    },
  });
});
