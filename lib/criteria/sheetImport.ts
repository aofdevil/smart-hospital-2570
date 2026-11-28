/**
 * แปลงข้อมูลเกณฑ์จาก Google Sheet (MOPH Smart Hospital 2570) → CriteriaBundle
 *
 * โครงสร้างชีตที่รองรับ:
 *  - ชีตรายด้าน 5 ชีต (คอลัมน์: ลำดับ, เกณฑ์, คะแนนเต็ม, คะแนนจำเป็น, ข้อคิดเห็น, สรุปการประชุม,
 *    คำชี้แจง, เอกสาร/หลักฐาน, จำเป็นต้องดำเนินการ[, Security Criteria])
 *  - ชีต "02_เกณฑ์รายข้อ" = scoring specification ระดับ x.x.x (choice_type, คะแนนเต็ม, คะแนนจำเป็น ...)
 *
 * หากรูปแบบเกณฑ์เปลี่ยนในอนาคต ให้แก้เฉพาะไฟล์นี้ (หรือนำเข้า JSON ที่มีโครงสร้าง CriteriaBundle โดยตรง)
 */
import Papa from 'papaparse';
import type { ChoiceType, CriteriaBundle } from '@/lib/types';

export const DEFAULT_SHEET_ID = '1H6K-xm1MovUqP7twE4O1jDRKznMryp7qvWlGaDf8Fgg';

/** gid ของแต่ละชีตในไฟล์ต้นฉบับ (แก้ได้จากหน้าตั้งค่า) */
export const DEFAULT_SHEET_GIDS = {
  pillars: {
    '1': '1821130235',
    '2': '0',
    '3': '518359004',
    '4': '1286164020',
    '5': '2100000106',
  } as Record<string, string>,
  items: '2100000103',
};

export const PILLAR_META: Record<string, { name: string; nameEn: string; shortName: string; color: string }> = {
  '1': { name: 'โครงสร้างและความปลอดภัยทางไซเบอร์', nameEn: 'Infrastructure & Cybersecurity', shortName: 'Infrastructure', color: '#0f766e' },
  '2': { name: 'บริหารจัดการ', nameEn: 'Management', shortName: 'Management', color: '#2563eb' },
  '3': { name: 'การบริการ', nameEn: 'Service', shortName: 'Service', color: '#7c3aed' },
  '4': { name: 'บุคลากร', nameEn: 'People', shortName: 'People', color: '#ea580c' },
  '5': { name: 'ปัญญาประดิษฐ์', nameEn: 'AI Transformation', shortName: 'AI', color: '#db2777' },
};

const CHOICE_TYPE_MAP: Record<string, ChoiceType> = {
  'y/n': 'yn',
  multiple: 'multiple',
  many_select: 'many_select',
  one_select: 'one_select',
  two_select: 'two_select',
};

export function sheetCsvUrl(sheetId: string, gid: string) {
  return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
}

/** ดึง sheetId จาก URL หรือคืนค่าเดิมหากเป็น id อยู่แล้ว */
export function parseSheetId(input: string): string {
  const m = input.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return m ? m[1] : input.trim();
}

const clean = (s: string | undefined) => (s ?? '').replace(/\r/g, '').trim();
const num = (s: string | undefined) => {
  const n = parseFloat(clean(s).replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
};
const depth = (code: string) => code.split('.').length;
const firstLine = (s: string) => clean(s).split('\n').map((x) => x.trim()).filter(Boolean)[0] ?? '';
const restLines = (s: string) => clean(s).split('\n').slice(1).join('\n').trim();
const stripPrefix = (code: string, name: string) => name.replace(new RegExp(`^${code.replace(/\./g, '\\.')}\\s+`), '').trim();

function parseCsv(text: string): string[][] {
  const res = Papa.parse<string[]>(text.replace(/^﻿/, ''), { skipEmptyLines: false });
  return res.data as string[][];
}

export interface SheetSources {
  pillars: Record<string, string>; // pillarCode -> csv text
  items: string; // csv text of 02_เกณฑ์รายข้อ
  source?: string;
}

export function convertSheetsToBundle(src: SheetSources, fiscalYear = '2570'): CriteriaBundle {
  // ---- index แถวทั้งหมดของชีตรายด้าน ----
  type Row = { code: string; cells: string[]; pillar: string; order: number };
  const rows = new Map<string, Row>();
  let order = 0;
  for (const [pillarCode, text] of Object.entries(src.pillars)) {
    const data = parseCsv(text);
    for (const cells of data.slice(1)) {
      const code = clean(cells[0]).replace(/\s+/g, '');
      if (!/^\d+(\.\d+)*$/.test(code)) continue;
      if (!rows.has(code)) rows.set(code, { code, cells, pillar: pillarCode, order: order++ });
    }
  }

  // ---- scoring specification ระดับ x.x.x ----
  const itemsData = parseCsv(src.items);
  const headerIdx = itemsData.findIndex((r) => clean(r[0]) === 'ข้อ' && clean(r[3]).toLowerCase() === 'choice_type');
  if (headerIdx < 0) throw new Error('ไม่พบหัวตาราง "ข้อ / choice_type" ในชีตเกณฑ์รายข้อ (02_เกณฑ์รายข้อ)');
  const items = itemsData
    .slice(headerIdx + 1)
    .filter((r) => /^\d+(\.\d+)+$/.test(clean(r[0])))
    .map((r) => ({
      code: clean(r[0]),
      text: clean(r[1]),
      choiceType: CHOICE_TYPE_MAP[clean(r[3]).toLowerCase()] ?? 'yn',
      full: num(r[5]),
      essential: num(r[6]),
      condition: clean(r[9]),
      zeroPolicy: clean(r[10]),
      formula: clean(r[11]),
      policyClass: clean(r[12]),
      policyNote: clean(r[13]),
    }));
  if (!items.length) throw new Error('ไม่พบข้อเกณฑ์ในชีตเกณฑ์รายข้อ');

  const bundle: CriteriaBundle = {
    format: 'smart-hospital-criteria',
    version: 1,
    title: `เกณฑ์โรงพยาบาลอัจฉริยะ (Smart Hospital) ปีงบประมาณ ${fiscalYear}`,
    fiscalYear,
    source: src.source ?? 'Google Sheet',
    generatedAt: new Date().toISOString(),
    pillars: [],
    groups: [],
    criteria: [],
  };

  // ---- ด้าน ----
  for (const code of Object.keys(src.pillars).sort()) {
    const r = rows.get(code);
    const meta = PILLAR_META[code] ?? { name: `ด้านที่ ${code}`, nameEn: '', shortName: `ด้าน ${code}`, color: '#0f766e' };
    bundle.pillars.push({
      code,
      name: meta.name,
      nameEn: meta.nameEn,
      shortName: meta.shortName,
      description: r ? [clean(r.cells[6]), clean(r.cells[4])].filter(Boolean).join('\n\n') : '',
      fullScore: r ? num(r.cells[2]) : 0,
      essentialScore: r ? num(r.cells[3]) : 0,
      color: meta.color,
      sortOrder: Number(code),
    });
  }

  // ---- หมวด x.x ----
  for (const r of [...rows.values()].filter((x) => depth(x.code) === 2).sort((a, b) => a.order - b.order)) {
    bundle.groups.push({
      pillarCode: r.code.split('.')[0],
      code: r.code,
      name: stripPrefix(r.code, firstLine(r.cells[1])) || r.code,
      fullScore: num(r.cells[2]),
      essentialScore: num(r.cells[3]),
      note: [clean(r.cells[6]), clean(r.cells[4])].filter(Boolean).join('\n\n'),
      sortOrder: r.order,
    });
  }
  const groupName = new Map(bundle.groups.map((g) => [g.code, g.name]));

  // ---- ข้อเกณฑ์ x.x.x + ตัวเลือก ----
  items.forEach((it, idx) => {
    const row = rows.get(it.code);
    const pillarCode = it.code.split('.')[0];
    const gCode = it.code.split('.').slice(0, 2).join('.');
    const raw = row ? clean(row.cells[1]) : it.text;
    const fl = firstLine(raw);
    const isDomain1Level = /^ระดับ\s*\d/.test(fl);
    const title = isDomain1Level ? `${groupName.get(gCode) ?? gCode} — ${fl}` : fl;
    const description = isDomain1Level ? restLines(raw) : raw.includes('\n') ? raw : '';

    const kids = [...rows.values()]
      .filter((r) => r.code.startsWith(it.code + '.') && depth(r.code) === depth(it.code) + 1)
      .sort((a, b) => a.order - b.order);

    let choices: CriteriaBundle['criteria'][number]['choices'] = [];
    if (it.choiceType === 'yn' && kids.length === 0) {
      choices = [
        { code: `${it.code}.Y`, label: isDomain1Level ? 'ผ่านเกณฑ์ครบทุกเงื่อนไข' : 'ดำเนินการแล้ว / ผ่านเกณฑ์', value: it.full, requiredValue: it.essential, isZero: false, sortOrder: 1 },
        { code: `${it.code}.N`, label: 'ยังไม่ได้ดำเนินการ / ไม่ผ่านเกณฑ์', value: 0, requiredValue: 0, isZero: true, sortOrder: 2 },
      ];
    } else {
      choices = kids.map((k, i) => {
        const hasValue = clean(k.cells[2]) !== '';
        const value = hasValue ? num(k.cells[2]) : it.full; // one_select / two_select: ทุกตัวเลือก = คะแนนเต็มของข้อ
        const label = clean(k.cells[1]).replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ');
        return {
          code: k.code,
          label,
          value,
          requiredValue: num(k.cells[3]),
          isZero: hasValue && value === 0,
          sortOrder: i + 1,
        };
      });
      const hasZero = choices.some((c) => c.isZero);
      if (!hasZero && /implicit_zero/i.test(it.zeroPolicy)) {
        choices.push({ code: `${it.code}.0`, label: 'ไม่มีการดำเนินการ / ไม่ผ่านเกณฑ์', value: 0, requiredValue: 0, isZero: true, sortOrder: choices.length + 1 });
      }
    }

    const explanation = row ? [clean(row.cells[6]), clean(row.cells[4]), clean(row.cells[5])].filter(Boolean).join('\n\n') : '';
    const security = row && row.cells[9] ? clean(row.cells[9]) : '';
    bundle.criteria.push({
      pillarCode,
      groupCode: gCode,
      code: it.code,
      title: title || it.code,
      description,
      passCondition: it.condition || defaultCondition(it.choiceType),
      explanation,
      evidenceGuide: row ? clean(row.cells[7]) : '',
      choiceType: it.choiceType,
      fullScore: it.full,
      essentialScore: it.essential,
      isEssential: it.essential > 0,
      policyClass: it.policyClass,
      policyNote: [it.policyNote, security && security !== 'Y' ? `Security Criteria: ${security}` : ''].filter(Boolean).join('\n'),
      defaultResponsible: '',
      sortOrder: idx + 1,
      choices,
    });
  });

  return bundle;
}

function defaultCondition(t: ChoiceType) {
  switch (t) {
    case 'yn': return 'ผ่านเมื่อดำเนินการครบทุกเงื่อนไขที่ระบุในเกณฑ์ = คะแนนเต็ม; ไม่ครบ = 0 คะแนน';
    case 'multiple': return 'เลือกระดับที่ดำเนินการได้จริง ใช้คะแนนของระดับที่เลือก (สูงสุด)';
    case 'many_select': return 'เลือกได้หลายรายการ รวมคะแนนของทุกรายการที่เลือกแต่ไม่เกินคะแนนเต็มของข้อ';
    case 'one_select': return 'เลือกระบบที่ใช้งานจริงได้มากกว่า 1 ตัวเลือก แต่คิดคะแนนสูงสุดเพียงครั้งเดียว';
    case 'two_select': return 'ต้องเลือกตัวเลือกที่ดำเนินการตั้งแต่ 2 รายการขึ้นไปจึงได้คะแนน';
    default: return '';
  }
}

/** ดาวน์โหลด CSV จาก Google Sheet (ต้องตั้งค่าแชร์เป็น "ทุกคนที่มีลิงก์ดูได้") */
export async function fetchSheetSources(sheetIdOrUrl: string, gids = DEFAULT_SHEET_GIDS): Promise<SheetSources> {
  const id = parseSheetId(sheetIdOrUrl);
  const get = async (gid: string) => {
    const res = await fetch(sheetCsvUrl(id, gid), { cache: 'no-store', redirect: 'follow' });
    if (!res.ok) throw new Error(`ดาวน์โหลดชีต gid=${gid} ไม่สำเร็จ (HTTP ${res.status}) — ตรวจสอบสิทธิ์การแชร์ของ Google Sheet`);
    const text = await res.text();
    if (text.trimStart().startsWith('<')) throw new Error(`ชีต gid=${gid} ไม่ได้เปิดสิทธิ์ให้อ่านแบบสาธารณะ`);
    return text;
  };
  const pillars: Record<string, string> = {};
  for (const [code, gid] of Object.entries(gids.pillars)) pillars[code] = await get(gid);
  const items = await get(gids.items);
  return { pillars, items, source: `https://docs.google.com/spreadsheets/d/${id}` };
}
