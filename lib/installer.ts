/**
 * Installer — สร้างฐานข้อมูล/ตาราง และนำเข้าเกณฑ์ (ใช้ทั้งจาก CLI: npm run db:init และหน้า /setup)
 */
import mysql, { type RowDataPacket } from 'mysql2/promise';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { PoolConnection } from 'mysql2/promise';
import { getDbConfig, resetPool, transaction, type DbConfig } from '@/lib/db';
import type { CriteriaBundle } from '@/lib/types';

export function readSchemaSql() {
  return readFileSync(path.join(process.cwd(), 'db/schema.sql'), 'utf8');
}

export function readDefaultBundle(): CriteriaBundle {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'db/seed/criteria-2570.json'), 'utf8'));
}

/** สร้าง database (ถ้ายังไม่มี) + ตารางทั้งหมด */
export async function installSchema(cfg: DbConfig = getDbConfig()) {
  if (!/^[A-Za-z0-9_]+$/.test(cfg.database)) throw new Error('ชื่อฐานข้อมูลใช้ได้เฉพาะ A-Z, 0-9 และ _');
  const conn = await mysql.createConnection({
    host: cfg.host, port: cfg.port, user: cfg.user, password: cfg.password, multipleStatements: true, charset: 'utf8mb4',
  });
  try {
    await conn.query(`CREATE DATABASE IF NOT EXISTS \`${cfg.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await conn.query(`USE \`${cfg.database}\``);
    await conn.query(readSchemaSql());
  } finally {
    await conn.end();
  }
  await resetPool();
}

export async function countCriteria(cfg: DbConfig = getDbConfig()) {
  const conn = await mysql.createConnection({ host: cfg.host, port: cfg.port, user: cfg.user, password: cfg.password, database: cfg.database });
  try {
    const [r] = await conn.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM criteria');
    return Number(r[0].n);
  } finally {
    await conn.end();
  }
}

export function validateBundle(b: unknown): asserts b is CriteriaBundle {
  const x = b as CriteriaBundle;
  if (!x || x.format !== 'smart-hospital-criteria') throw new Error('ไฟล์เกณฑ์ไม่ถูกต้อง (format ต้องเป็น "smart-hospital-criteria")');
  if (!Array.isArray(x.pillars) || !Array.isArray(x.criteria) || !x.pillars.length) throw new Error('ไฟล์เกณฑ์ต้องมี pillars และ criteria');
  const codes = new Set<string>();
  for (const c of x.criteria) {
    if (!c.code || !c.pillarCode) throw new Error('ข้อเกณฑ์ทุกข้อต้องมี code และ pillarCode');
    if (codes.has(c.code)) throw new Error(`รหัสข้อเกณฑ์ซ้ำ: ${c.code}`);
    codes.add(c.code);
    if (!x.pillars.some((p) => p.code === c.pillarCode)) throw new Error(`ข้อ ${c.code} อ้างถึงด้าน ${c.pillarCode} ที่ไม่มีอยู่`);
  }
}

export interface ImportResult {
  pillars: number;
  groups: number;
  criteriaAdded: number;
  criteriaUpdated: number;
  criteriaDeactivated: number;
  choices: number;
}

/**
 * นำเข้า/อัปเดตเกณฑ์แบบ upsert ด้วยรหัส (code) — ผลการประเมินและหลักฐานเดิมยังอยู่ครบ
 *  - ข้อที่ไม่มีในไฟล์ใหม่ (และไม่ใช่ข้อที่เพิ่มเอง) จะถูกปิดใช้งาน (is_active = 0) ไม่ลบทิ้ง
 */
export async function importBundle(bundle: CriteriaBundle, conn?: PoolConnection): Promise<ImportResult> {
  validateBundle(bundle);
  const run = async (c: PoolConnection) => {
    const res: ImportResult = { pillars: 0, groups: 0, criteriaAdded: 0, criteriaUpdated: 0, criteriaDeactivated: 0, choices: 0 };
    const pillarId = new Map<string, number>();
    for (const p of bundle.pillars) {
      await c.query(
        `INSERT INTO pillars (code, name, name_en, short_name, description, full_score, essential_score, color, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name=VALUES(name), name_en=VALUES(name_en), short_name=VALUES(short_name), description=VALUES(description),
           full_score=VALUES(full_score), essential_score=VALUES(essential_score), sort_order=VALUES(sort_order)`,
        [p.code, p.name, p.nameEn ?? '', p.shortName ?? '', p.description ?? '', p.fullScore, p.essentialScore, p.color || '#0f766e', p.sortOrder ?? 0],
      );
      const [r] = await c.query<RowDataPacket[]>('SELECT id FROM pillars WHERE code = ?', [p.code]);
      pillarId.set(p.code, r[0].id);
      res.pillars++;
    }
    const groupId = new Map<string, number>();
    for (const g of bundle.groups ?? []) {
      const pid = pillarId.get(g.pillarCode);
      if (!pid) continue;
      await c.query(
        `INSERT INTO criteria_groups (pillar_id, code, name, full_score, essential_score, note, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE pillar_id=VALUES(pillar_id), name=VALUES(name), full_score=VALUES(full_score),
           essential_score=VALUES(essential_score), note=VALUES(note), sort_order=VALUES(sort_order)`,
        [pid, g.code, g.name, g.fullScore ?? 0, g.essentialScore ?? 0, g.note ?? '', g.sortOrder ?? 0],
      );
      const [r] = await c.query<RowDataPacket[]>('SELECT id FROM criteria_groups WHERE code = ?', [g.code]);
      groupId.set(g.code, r[0].id);
      res.groups++;
    }
    const [existing] = await c.query<RowDataPacket[]>('SELECT id, code, is_custom FROM criteria');
    const existingByCode = new Map(existing.map((e) => [e.code as string, e]));
    const seen = new Set<string>();
    for (const cr of bundle.criteria) {
      seen.add(cr.code);
      const pid = pillarId.get(cr.pillarCode)!;
      const gid = groupId.get(cr.groupCode) ?? null;
      const vals = [
        pid, gid, cr.title, cr.description ?? '', cr.passCondition ?? '', cr.explanation ?? '', cr.evidenceGuide ?? '', cr.choiceType,
        cr.fullScore, cr.essentialScore, cr.essentialScore > 0 ? 1 : 0, cr.policyClass ?? '', cr.policyNote ?? '', cr.defaultResponsible ?? '', cr.sortOrder ?? 0,
      ];
      let id: number;
      const ex = existingByCode.get(cr.code);
      if (ex) {
        await c.query(
          `UPDATE criteria SET pillar_id=?, group_id=?, title=?, description=?, pass_condition=?, explanation=?, evidence_guide=?, choice_type=?,
             full_score=?, essential_score=?, is_essential=?, policy_class=?, policy_note=?, default_responsible=?, sort_order=?, is_active=1
           WHERE id=?`,
          [...vals, ex.id],
        );
        id = ex.id;
        res.criteriaUpdated++;
      } else {
        const [ins] = await c.query<mysql.ResultSetHeader>(
          `INSERT INTO criteria (pillar_id, group_id, title, description, pass_condition, explanation, evidence_guide, choice_type,
             full_score, essential_score, is_essential, policy_class, policy_note, default_responsible, sort_order, code)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [...vals, cr.code],
        );
        id = ins.insertId;
        res.criteriaAdded++;
      }
      // ตัวเลือก
      const keep: string[] = [];
      for (const ch of cr.choices ?? []) {
        keep.push(ch.code);
        await c.query(
          `INSERT INTO criterion_choices (criterion_id, code, label, value, required_value, is_zero, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE label=VALUES(label), value=VALUES(value), required_value=VALUES(required_value), is_zero=VALUES(is_zero), sort_order=VALUES(sort_order)`,
          [id, ch.code, ch.label, ch.value, ch.requiredValue ?? 0, ch.isZero ? 1 : 0, ch.sortOrder ?? 0],
        );
        res.choices++;
      }
      if (keep.length) {
        await c.query(`DELETE FROM criterion_choices WHERE criterion_id = ? AND code NOT IN (${keep.map(() => '?').join(',')})`, [id, ...keep]);
      } else {
        await c.query('DELETE FROM criterion_choices WHERE criterion_id = ?', [id]);
      }
      await c.query('INSERT IGNORE INTO assessments (criterion_id, responsible) VALUES (?, ?)', [id, cr.defaultResponsible ?? '']);
    }
    for (const e of existing) {
      if (!seen.has(e.code) && !e.is_custom) {
        await c.query('UPDATE criteria SET is_active = 0 WHERE id = ?', [e.id]);
        res.criteriaDeactivated++;
      }
    }
    return res;
  };
  return conn ? run(conn) : transaction(run);
}
