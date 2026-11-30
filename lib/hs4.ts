/**
 * HS4 ด้านที่ 9 (ไซเบอร์) repository (server only) — ตาราง hs4_items / hs4_evidence
 * สร้างตาราง + seed 28 ข้อ อัตโนมัติเมื่อเรียกใช้ครั้งแรก (รองรับฐานข้อมูลที่ติดตั้งก่อนมีโมดูลนี้)
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ensureColumn, execute, LANDSCAPE_COLUMN, query } from '@/lib/db';
import { fileUrl } from '@/lib/storage';
import { HS4_ITEMS, summarizeHs4, type Hs4Item } from '@/lib/hs4-schema';
import type { EvidenceFile } from '@/lib/types';

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

let ready: Promise<void> | null = null;

export function ensureHs4() {
  if (!ready) {
    ready = (async () => {
      const sql = readFileSync(path.join(process.cwd(), 'db/schema.sql'), 'utf8');
      for (const stmt of sql.match(/CREATE TABLE IF NOT EXISTS hs4_[\s\S]*?;/g) ?? []) await execute(stmt);
      await ensureColumn('hs4_evidence', 'landscape', LANDSCAPE_COLUMN); // v1.2: ตารางที่สร้างไว้ก่อนหน้า
      for (const [i, d] of HS4_ITEMS.entries()) {
        await execute('INSERT INTO hs4_items (code, sort_order) VALUES (?, ?) ON DUPLICATE KEY UPDATE sort_order = VALUES(sort_order)', [d.code, i + 1]);
      }
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

export const mapHs4Evidence = (r: Row): EvidenceFile => ({
  id: r.id, criterionId: r.item_id, filePath: r.file_path, url: fileUrl(r.file_path), originalName: r.original_name, mimeType: r.mime_type,
  fileSize: r.file_size, title: r.title ?? '', caption: r.caption ?? '', sortOrder: r.sort_order, showInDocument: !!r.show_in_document,
  showInSlide: false, isHighlight: false, landscape: !!r.landscape, createdAt: r.created_at,
});

/** รายการ 28 ข้อ เรียงตามนิยามเกณฑ์ (ข้อที่ไม่มีในนิยามแล้วจะไม่แสดง) */
export async function getHs4Items(): Promise<Hs4Item[]> {
  await ensureHs4();
  const [rows, ev] = await Promise.all([
    query('SELECT * FROM hs4_items'),
    query('SELECT * FROM hs4_evidence ORDER BY sort_order, id'),
  ]);
  const byCode = new Map(rows.map((r) => [r.code as string, r]));
  return HS4_ITEMS.flatMap((d, i) => {
    const r = byCode.get(d.code);
    if (!r) return [];
    return [{
      ...d, id: r.id, no: i + 1,
      score: r.score === null || r.score === undefined ? null : Number(r.score),
      status: r.status, content: r.content ?? '', suggestion: r.suggestion ?? '', responsible: r.responsible ?? '', updatedBy: r.updated_by ?? '',
      updatedAt: r.updated_at ? new Date(r.updated_at).toISOString() : null,
      evidence: ev.filter((e) => e.item_id === r.id).map(mapHs4Evidence),
    }];
  });
}

export async function getHs4SummarySafe() {
  try {
    return summarizeHs4(await getHs4Items());
  } catch {
    return null;
  }
}
