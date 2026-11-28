import { execute, query } from '@/lib/db';
import { ensureCtam, mapCtamEvidence } from '@/lib/ctam';
import { logActivity } from '@/lib/repo';
import { handle, ok } from '@/lib/http';
import { IMAGE_MIME, MAX_UPLOAD_BYTES, sanitizeSvg, saveBuffer, sniffImage } from '@/lib/storage';

/** อัปโหลดรูปหลักฐาน CTAM+ (หลายไฟล์) — multipart: itemId, files[], title, caption, showInDocument */
export const POST = handle(async (req: Request) => {
  await ensureCtam();
  const fd = await req.formData();
  const itemId = Number(fd.get('itemId'));
  const [item] = await query('SELECT id, code FROM ctam_items WHERE id = ?', [itemId]);
  if (!item) throw new Error('ไม่พบประเด็น CTAM+');
  const files = fd.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) throw new Error('กรุณาเลือกไฟล์รูปภาพ');
  const title = String(fd.get('title') ?? '').slice(0, 255);
  const caption = String(fd.get('caption') ?? '');
  const showInDocument = fd.get('showInDocument') === '0' ? 0 : 1;

  const [{ maxOrder }] = await query<{ maxOrder: number | null }>('SELECT MAX(sort_order) AS maxOrder FROM ctam_evidence WHERE item_id = ?', [itemId]);
  let order = Number(maxOrder ?? 0);
  const saved = [];
  const errors: string[] = [];
  for (const f of files) {
    if (f.size > MAX_UPLOAD_BYTES) { errors.push(`${f.name}: ไฟล์ใหญ่เกิน ${MAX_UPLOAD_BYTES / 1024 / 1024} MB`); continue; }
    let buf = Buffer.from(await f.arrayBuffer());
    const mime = sniffImage(buf);
    if (!mime) { errors.push(`${f.name}: ไม่ใช่ไฟล์รูปภาพที่รองรับ (PNG, JPG, WebP, GIF, SVG)`); continue; }
    if (mime === 'image/svg+xml') buf = sanitizeSvg(buf);
    const rel = await saveBuffer(`evidence/ctam/${item.code}`, buf, IMAGE_MIME[mime]);
    order++;
    const res = await execute(
      `INSERT INTO ctam_evidence (item_id, file_path, original_name, mime_type, file_size, title, caption, sort_order, show_in_document)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [itemId, rel, f.name.slice(0, 255), mime, buf.length, title || f.name.replace(/\.[^.]+$/, ''), caption, order, showInDocument],
    );
    const [row] = await query('SELECT * FROM ctam_evidence WHERE id = ?', [res.insertId]);
    saved.push(mapCtamEvidence(row));
  }
  if (!saved.length) throw new Error(errors.join('\n') || 'อัปโหลดไม่สำเร็จ');
  await logActivity(null, 'ctam_upload', `CTAM+ ${item.code}: แนบหลักฐาน ${saved.length} ไฟล์`);
  return ok({ saved, errors });
});
