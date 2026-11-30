/**
 * CTAM+ repository (server only) — ตาราง ctam_items / ctam_evidence
 * สร้างตาราง + seed 17 ประเด็นอัตโนมัติเมื่อเรียกใช้ครั้งแรก (รองรับฐานข้อมูลที่ติดตั้งก่อนมีโมดูลนี้)
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ensureColumn, execute, LANDSCAPE_COLUMN, query } from '@/lib/db';
import { fileUrl } from '@/lib/storage';
import { CTAM_DEFAULT_ITEMS, summarizeCtam, type CtamItem } from '@/lib/ctam-schema';
import type { EvidenceFile } from '@/lib/types';

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

let ready: Promise<void> | null = null;

export function ensureCtam() {
  if (!ready) {
    ready = (async () => {
      const sql = readFileSync(path.join(process.cwd(), 'db/schema.sql'), 'utf8');
      for (const stmt of sql.match(/CREATE TABLE IF NOT EXISTS ctam_[\s\S]*?;/g) ?? []) await execute(stmt);
      await ensureColumn('ctam_evidence', 'landscape', LANDSCAPE_COLUMN); // v1.2: ตารางที่สร้างไว้ก่อนหน้า
      for (const [i, d] of CTAM_DEFAULT_ITEMS.entries()) {
        await execute('INSERT IGNORE INTO ctam_items (code, category, title, title_en, guide, sort_order) VALUES (?, ?, ?, ?, ?, ?)', [d.code, d.category, d.title, d.titleEn, d.guide, i + 1]);
      }
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

export const mapCtamEvidence = (r: Row): EvidenceFile => ({
  id: r.id, criterionId: r.item_id, filePath: r.file_path, url: fileUrl(r.file_path), originalName: r.original_name, mimeType: r.mime_type,
  fileSize: r.file_size, title: r.title ?? '', caption: r.caption ?? '', sortOrder: r.sort_order, showInDocument: !!r.show_in_document,
  showInSlide: false, isHighlight: false, landscape: !!r.landscape, createdAt: r.created_at,
});

export async function getCtamItems(): Promise<CtamItem[]> {
  await ensureCtam();
  const [rows, ev] = await Promise.all([
    query('SELECT * FROM ctam_items ORDER BY sort_order, id'),
    query('SELECT * FROM ctam_evidence ORDER BY sort_order, id'),
  ]);
  return rows.map((r, i) => ({
    id: r.id, no: i + 1, code: r.code, category: r.category, title: r.title, titleEn: r.title_en ?? '', guide: r.guide ?? '',
    sortOrder: r.sort_order, status: r.status, content: r.content ?? '', responsible: r.responsible ?? '', updatedBy: r.updated_by ?? '',
    updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : null,
    evidence: ev.filter((e) => e.item_id === r.id).map(mapCtamEvidence),
  }));
}

/** สรุป CTAM+ จากผลรายประเด็น (ใช้แทนค่าที่กรอกเองในหน้าตั้งค่า) — คืน null ถ้ายังใช้งานตารางไม่ได้ */
export async function getCtamSummarySafe() {
  try {
    return summarizeCtam(await getCtamItems());
  } catch {
    return null;
  }
}
