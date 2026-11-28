import { execute, query } from '@/lib/db';
import { logActivity, mapEvidence } from '@/lib/repo';
import { handle, ok } from '@/lib/http';
import { IMAGE_MIME, MAX_UPLOAD_BYTES, sanitizeSvg, saveBuffer, sniffImage } from '@/lib/storage';

/** อัปโหลดรูปหลักฐาน (หลายไฟล์พร้อมกัน) — multipart/form-data */
export const POST = handle(async (req: Request) => {
  const fd = await req.formData();
  const criterionId = Number(fd.get('criterionId'));
  const crit = await query('SELECT id, code FROM criteria WHERE id = ?', [criterionId]);
  if (!crit.length) throw new Error('ไม่พบข้อเกณฑ์');
  const files = fd.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) throw new Error('กรุณาเลือกไฟล์รูปภาพ');
  const title = String(fd.get('title') ?? '').slice(0, 255);
  const caption = String(fd.get('caption') ?? '');
  const showInDocument = fd.get('showInDocument') === '0' ? 0 : 1;
  const showInSlide = fd.get('showInSlide') === '0' ? 0 : 1;

  const [{ maxOrder }] = await query<{ maxOrder: number | null }>('SELECT MAX(sort_order) AS maxOrder FROM evidence_files WHERE criterion_id = ?', [criterionId]);
  let order = Number(maxOrder ?? 0);
  const saved = [];
  const errors: string[] = [];
  for (const f of files) {
    if (f.size > MAX_UPLOAD_BYTES) { errors.push(`${f.name}: ไฟล์ใหญ่เกิน ${MAX_UPLOAD_BYTES / 1024 / 1024} MB`); continue; }
    let buf = Buffer.from(await f.arrayBuffer());
    const mime = sniffImage(buf);
    if (!mime) { errors.push(`${f.name}: ไม่ใช่ไฟล์รูปภาพที่รองรับ (PNG, JPG, WebP, GIF, SVG)`); continue; }
    if (mime === 'image/svg+xml') buf = sanitizeSvg(buf);
    const rel = await saveBuffer(`evidence/${crit[0].code}`, buf, IMAGE_MIME[mime]);
    order++;
    const baseName = f.name.replace(/\.[^.]+$/, '');
    const res = await execute(
      `INSERT INTO evidence_files (criterion_id, file_path, original_name, mime_type, file_size, title, caption, sort_order, show_in_document, show_in_slide)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [criterionId, rel, f.name.slice(0, 255), mime, buf.length, title || baseName, caption, order, showInDocument, showInSlide],
    );
    const [row] = await query('SELECT * FROM evidence_files WHERE id = ?', [res.insertId]);
    saved.push(mapEvidence(row));
  }
  if (saved.length) await logActivity(criterionId, 'upload', `แนบหลักฐาน ${saved.length} ไฟล์`);
  if (!saved.length) throw new Error(errors.join('\n') || 'อัปโหลดไม่สำเร็จ');
  return ok({ saved, errors });
});
