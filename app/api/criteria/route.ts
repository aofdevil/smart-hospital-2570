import { z } from 'zod';
import { query, transaction } from '@/lib/db';
import { handle, ok } from '@/lib/http';
import { logActivity } from '@/lib/repo';
import type { ResultSetHeader } from 'mysql2';

const ChoiceInput = z.object({
  code: z.string().min(1).max(40),
  label: z.string().min(1),
  value: z.number().min(0),
  requiredValue: z.number().min(0).default(0),
  isZero: z.boolean().default(false),
});

const Create = z.object({
  pillarCode: z.string().min(1),
  groupCode: z.string().default(''),
  code: z.string().regex(/^[0-9A-Za-z.\-_]+$/, 'รหัสข้อใช้ได้เฉพาะตัวเลข ตัวอักษร และ . - _'),
  title: z.string().min(2),
  description: z.string().default(''),
  passCondition: z.string().default(''),
  evidenceGuide: z.string().default(''),
  choiceType: z.enum(['yn', 'multiple', 'many_select', 'one_select', 'two_select', 'manual']),
  fullScore: z.number().min(0),
  essentialScore: z.number().min(0),
  defaultResponsible: z.string().default(''),
  choices: z.array(ChoiceInput).default([]),
});

/** เพิ่มเกณฑ์ใหม่ (Extensible) */
export const POST = handle(async (req: Request) => {
  const b = Create.parse(await req.json());
  if (b.essentialScore > b.fullScore) throw new Error('คะแนนจำเป็นต้องไม่เกินคะแนนเต็ม');
  const [p] = await query('SELECT id FROM pillars WHERE code = ?', [b.pillarCode]);
  if (!p) throw new Error('ไม่พบด้านที่เลือก');
  if ((await query('SELECT id FROM criteria WHERE code = ?', [b.code])).length) throw new Error(`รหัสข้อ ${b.code} มีอยู่แล้ว`);
  const [g] = b.groupCode ? await query('SELECT id FROM criteria_groups WHERE code = ?', [b.groupCode]) : [];
  let choices = b.choices;
  if (b.choiceType === 'yn' && !choices.length) {
    choices = [
      { code: `${b.code}.Y`, label: 'ดำเนินการแล้ว / ผ่านเกณฑ์', value: b.fullScore, requiredValue: b.essentialScore, isZero: false },
      { code: `${b.code}.N`, label: 'ยังไม่ได้ดำเนินการ / ไม่ผ่านเกณฑ์', value: 0, requiredValue: 0, isZero: true },
    ];
  }
  if (b.choiceType !== 'manual' && !choices.length) throw new Error('กรุณาเพิ่มตัวเลือกการประเมินอย่างน้อย 1 รายการ');
  const id = await transaction(async (c) => {
    const [[mx]] = (await c.query('SELECT COALESCE(MAX(sort_order),0) AS m FROM criteria WHERE pillar_id = ?', [p.id])) as unknown as [[{ m: number }]];
    const [res] = await c.query<ResultSetHeader>(
      `INSERT INTO criteria (pillar_id, group_id, code, title, description, pass_condition, evidence_guide, choice_type, full_score, essential_score, is_essential, default_responsible, is_custom, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [p.id, g?.id ?? null, b.code, b.title, b.description, b.passCondition, b.evidenceGuide, b.choiceType, b.fullScore, b.essentialScore, b.essentialScore > 0 ? 1 : 0, b.defaultResponsible, Number(mx.m) + 1],
    );
    for (const [i, ch] of choices.entries()) {
      await c.query('INSERT INTO criterion_choices (criterion_id, code, label, value, required_value, is_zero, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [res.insertId, ch.code, ch.label, ch.value, ch.requiredValue, ch.isZero ? 1 : 0, i + 1]);
    }
    await c.query('INSERT INTO assessments (criterion_id, responsible) VALUES (?, ?)', [res.insertId, b.defaultResponsible]);
    return res.insertId;
  });
  await logActivity(id, 'criterion', `เพิ่มเกณฑ์ใหม่ ${b.code}`);
  return ok({ id });
});

/** รายการเกณฑ์แบบย่อ (ใช้ในหน้าจัดการเกณฑ์) */
export const GET = handle(async () => {
  const rows = await query(
    `SELECT c.id, c.code, c.title, c.choice_type, c.full_score, c.essential_score, c.is_custom, c.is_active, p.code AS pillar_code
       FROM criteria c JOIN pillars p ON p.id = c.pillar_id ORDER BY p.sort_order, c.sort_order, c.id`,
  );
  return ok(rows);
});
