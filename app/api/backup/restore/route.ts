import { applyRestore, inspectBackup, readTemp, removeTemp, saveTemp, type RestoreOptions } from '@/lib/backup';
import { handle, ok } from '@/lib/http';

export const dynamic = 'force-dynamic';

/**
 * ขั้นที่ 1: multipart (file) → ตรวจสอบไฟล์แล้วคืนข้อมูลสรุป + token
 * ขั้นที่ 2: JSON { token, options } → กู้คืนจริง
 */
export const POST = handle(async (req: Request) => {
  const ct = req.headers.get('content-type') ?? '';
  if (ct.includes('multipart/form-data')) {
    const fd = await req.formData();
    const file = fd.get('file');
    if (!(file instanceof File) || !file.size) throw new Error('กรุณาเลือกไฟล์ Backup (.zip)');
    const buf = Buffer.from(await file.arrayBuffer());
    const { manifest, data, files } = await inspectBackup(buf);
    const token = await saveTemp(buf);
    return ok({
      token,
      manifest,
      hospital: data.settings.hospital ?? null,
      pillars: data.criteria.pillars.map((p) => `${p.code}. ${p.name}`),
      files: files.length,
    });
  }
  const { token, options } = (await req.json()) as { token: string; options: RestoreOptions };
  const buf = await readTemp(token);
  try {
    const r = await applyRestore(buf, options);
    return ok(r);
  } finally {
    await removeTemp(token);
  }
});
