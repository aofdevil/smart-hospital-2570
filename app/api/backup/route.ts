import { createBackup, listStoredBackups } from '@/lib/backup';
import { handle, ok } from '@/lib/http';
import { getSettings } from '@/lib/settings';
import { readRelative } from '@/lib/storage';

export const dynamic = 'force-dynamic';

/**
 * GET /api/backup?kind=full|template&files=1      → ดาวน์โหลดไฟล์ Backup (.zip)
 * GET /api/backup?list=1                          → รายการ auto-backup ที่เก็บไว้ในเครื่อง
 * GET /api/backup?stored=backups/xxx.zip          → ดาวน์โหลด auto-backup
 */
export const GET = handle(async (req: Request) => {
  const sp = new URL(req.url).searchParams;
  if (sp.get('list')) return ok(await listStoredBackups());
  const stored = sp.get('stored');
  if (stored) {
    if (!/^backups\/[\w.-]+\.zip$/.test(stored)) throw new Error('ไฟล์ไม่ถูกต้อง');
    const buf = await readRelative(stored);
    return new Response(new Uint8Array(buf), { headers: { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${stored.split('/')[1]}"` } });
  }
  const kind = sp.get('kind') === 'template' ? 'template' : 'full';
  const includeFiles = sp.get('files') !== '0';
  const { buffer } = await createBackup({ kind, includeFiles });
  const s = await getSettings();
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  const name = `smart-hospital-${kind === 'template' ? 'template' : s.hospital.code || 'backup'}-${stamp}.zip`;
  return new Response(new Uint8Array(buffer), {
    headers: { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${name}"`, 'Content-Length': String(buffer.length) },
  });
});
