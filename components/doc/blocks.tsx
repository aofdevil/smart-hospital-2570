/* eslint-disable @next/next/no-img-element */
/**
 * แปลงข้อมูลเกณฑ์ → รายการ "บล็อก" ของเอกสาร แล้วให้ Paginator จัดลงหน้า A4 อัตโนมัติ
 * ปรับรูปแบบเนื้อหาเอกสาร (เมื่อได้รูปแบบมาตรฐานเพิ่มเติม) ได้ที่ไฟล์นี้ไฟล์เดียว
 */
import type { ReactNode } from 'react';
import { RadarSvg } from '@/components/charts/svg';
import { chunk, num, thaiDate, thaiDateTime } from '@/lib/format';
import { STATUS_LABEL, type AssessmentStatus, type CriterionFull, type Pillar } from '@/lib/types';
import type { OverallSummary, PillarSummary } from '@/lib/scoring';
import { effectiveDocColors, type AppSettings } from '@/lib/settings-schema';
import { buildPalette } from '@/lib/theme';
import { CHOICE_TYPE_LABEL } from '@/lib/types';

export interface Block {
  key: string;
  el: ReactNode;
  breakBefore?: boolean;
  keepWithNext?: boolean;
  /** บล็อกนี้เป็นแถวของตาราง group → ถ้าขึ้นหน้าใหม่ให้ใส่หัวตาราง group ซ้ำ */
  rowOf?: string;
  /** บล็อกนี้เป็นหัวตารางของ group */
  headerOf?: string;
  /** ปกเต็มหน้า (ไม่มีกรอบ header/footer) */
  cover?: boolean;
  gap?: number;
  toc?: { level: number; label: string };
}

export interface DocOptions {
  scope: 'all' | 'pillar' | 'criterion';
  code: string;
  detail: 'full' | 'summary';
  statusFilter: 'all' | 'passed' | 'not_passed';
  includeCover: boolean;
  includeSummary: boolean;
  includeToc: boolean;
  newPagePerCriterion: boolean;
  onlyWithEvidence: boolean;
  includeChoices: boolean;
  includeGuide: boolean;
  imagesPerRow: 1 | 2 | 3;
}

const STATUS_COLOR: Record<AssessmentStatus, string> = {
  passed: '#047857', failed: '#dc2626', in_progress: '#0369a1', pending_review: '#b45309', not_started: '#64748b',
};

const Status = ({ s }: { s: AssessmentStatus }) => <b style={{ color: STATUS_COLOR[s] }}>{STATUS_LABEL[s]}</b>;

export function paragraphs(text: string, keyPrefix: string, linesPerBlock = 6): Block[] {
  const lines = (text || '').replace(/\r/g, '').split('\n');
  return chunk(lines, linesPerBlock)
    .map((ls) => ls.join('\n').replace(/^\n+|\n+$/g, ''))
    .filter((t) => t.trim())
    .map((t, i) => ({ key: `${keyPrefix}-p${i}`, el: <div className="doc-p">{t}</div>, gap: 2 }));
}

export function SectionTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div style={{ borderLeft: '5px solid var(--dp-700)', paddingLeft: 12, background: 'linear-gradient(90deg, var(--dp-50), transparent)', padding: '6px 12px' }}>
      <div className="doc-h2">{children}</div>
      {sub && <div style={{ color: '#475569', fontSize: '0.9em' }}>{sub}</div>}
    </div>
  );
}

export function SubTitle({ children }: { children: ReactNode }) {
  return <div className="doc-h3" style={{ borderBottom: '1px solid var(--dp-200)', paddingBottom: 2, marginTop: 6 }}>{children}</div>;
}

/** ตารางแบบแยกแถว: header + rows (แต่ละแถวเป็นบล็อกแยก เพื่อให้ตัดหน้าได้) */
export function tableBlocks(key: string, cols: Array<{ label: string; width: string; align?: 'left' | 'center' | 'right' }>, rows: ReactNode[][], light = false): Block[] {
  const colgroup = <colgroup>{cols.map((c, i) => <col key={i} style={{ width: c.width }} />)}</colgroup>;
  const header: Block = {
    key: `${key}-h`,
    headerOf: key,
    keepWithNext: true,
    gap: 0,
    el: (
      <table className={`doc-table${light ? ' light' : ''}`}>{colgroup}
        <thead><tr>{cols.map((c, i) => <th key={i} style={{ textAlign: c.align ?? 'left' }}>{c.label}</th>)}</tr></thead>
      </table>
    ),
  };
  const body: Block[] = rows.map((r, ri) => ({
    key: `${key}-r${ri}`,
    rowOf: key,
    gap: ri === rows.length - 1 ? 10 : 0,
    el: (
      <table className="doc-table doc-row">{colgroup}
        <tbody><tr style={{ background: ri % 2 ? '#f8fafc' : '#fff' }}>{r.map((cell, i) => <td key={i} style={{ textAlign: cols[i].align ?? 'left' }}>{cell}</td>)}</tr></tbody>
      </table>
    ),
  }));
  return [header, ...body];
}

function StatCards({ items }: { items: Array<{ label: string; value: ReactNode; color?: string; sub?: ReactNode }> }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${items.length}, 1fr)`, gap: 8 }}>
      {items.map((it, i) => (
        <div key={i} style={{ border: '1px solid var(--dp-200)', borderRadius: 8, padding: '6px 8px', background: 'var(--dp-50)' }}>
          <div style={{ fontSize: '0.8em', color: '#475569' }}>{it.label}</div>
          <div style={{ fontSize: '1.35em', fontWeight: 700, color: it.color ?? 'var(--dp-800)', lineHeight: 1.3 }}>{it.value}</div>
          {it.sub && <div style={{ fontSize: '0.75em', color: '#64748b' }}>{it.sub}</div>}
        </div>
      ))}
    </div>
  );
}

// ============================================================================

export function buildDocBlocks(args: {
  settings: AppSettings;
  pillars: Pillar[];
  criteria: CriterionFull[];
  summary: OverallSummary;
  opt: DocOptions;
  tocPages?: Record<string, number>;
}): Block[] {
  const { settings, summary, opt } = args;
  const blocks: Block[] = [];
  const h = settings.hospital;
  const dc = effectiveDocColors(settings);
  const hex = { p: buildPalette(dc.primary), a: buildPalette(dc.accent) };

  const filterCrit = (list: CriterionFull[]) =>
    list.filter((c) =>
      (opt.statusFilter === 'all' || (opt.statusFilter === 'passed' ? c.assessment.status === 'passed' : c.assessment.status !== 'passed')) &&
      (!opt.onlyWithEvidence || c.evidence.length > 0));

  let pillarList = summary.pillars;
  let criteriaList = args.criteria;
  if (opt.scope === 'pillar') {
    pillarList = summary.pillars.filter((p) => p.pillar.code === opt.code);
    criteriaList = criteriaList.filter((c) => c.pillarCode === opt.code);
  } else if (opt.scope === 'criterion') {
    criteriaList = criteriaList.filter((c) => c.code === opt.code);
    pillarList = summary.pillars.filter((p) => criteriaList.some((c) => c.pillarId === p.pillar.id));
  }

  if (opt.includeCover) blocks.push({ key: 'cover', cover: true, el: null });

  // ---------- สารบัญ ----------
  if (opt.includeToc && opt.scope !== 'criterion') {
    blocks.push({ key: 'toc-title', breakBefore: true, keepWithNext: true, el: <SectionTitle>สารบัญ</SectionTitle>, gap: 10 });
    const entries: Array<{ key: string; label: string; level: number }> = [];
    if (opt.includeSummary) entries.push({ key: 'sum-title', label: 'สรุปผลการประเมินตนเอง (Executive Summary)', level: 0 });
    for (const ps of pillarList) {
      entries.push({ key: `pillar-${ps.pillar.code}`, label: `ด้านที่ ${ps.pillar.code}: ${ps.pillar.name}`, level: 0 });
      if (opt.detail === 'full') {
        for (const c of filterCrit(criteriaList.filter((x) => x.pillarId === ps.pillar.id))) {
          entries.push({ key: `c-${c.code}`, label: `ข้อ ${c.code} ${c.title}`, level: 1 });
        }
      }
    }
    if (settings.document.showSignature) entries.push({ key: 'sign', label: 'การรับรองข้อมูล', level: 0 });
    entries.forEach((e, i) =>
      blocks.push({
        key: `toc-${i}`,
        gap: 1,
        el: (
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, paddingLeft: e.level * 22, fontWeight: e.level ? 400 : 700, color: e.level ? '#334155' : 'var(--dp-900)' }}>
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 560 }}>{e.label}</span>
            <span style={{ flex: 1, borderBottom: '1px dotted #94a3b8', transform: 'translateY(-4px)' }} />
            <span style={{ width: 32, textAlign: 'right' }}>{args.tocPages?.[e.key] ?? '–'}</span>
          </div>
        ),
      }),
    );
  }

  // ---------- Executive summary ----------
  if (opt.includeSummary && opt.scope !== 'criterion') {
    const s = summary;
    blocks.push({ key: 'sum-title', breakBefore: true, keepWithNext: true, toc: { level: 0, label: 'สรุปผล' }, el: <SectionTitle sub={`${h.nameTh} (${h.code}) — ปีงบประมาณ ${h.fiscalYear} • ข้อมูล ณ ${thaiDate()}`}>สรุปผลการประเมินตนเอง (Executive Summary)</SectionTitle>, gap: 12 });
    blocks.push({
      key: 'sum-cards',
      gap: 12,
      el: (
        <StatCards items={[
          { label: 'คะแนนรวมจริง', value: `${num(s.score)} / ${num(s.fullScore)}`, sub: `${s.scorePercent}%` },
          { label: 'คะแนนจำเป็น', value: `${num(s.essentialEarned)} / ${num(s.essentialScore)}`, color: 'var(--da-600)', sub: `ผ่าน ${s.essentialPassed}/${s.essentialCount} ข้อ` },
          { label: 'ผ่านเกณฑ์รายข้อ', value: `${s.status.passed} / ${s.count}`, sub: `${s.passPercent}%` },
          { label: 'ระดับการรับรอง', value: s.level.name, color: s.level.passed ? s.level.color : '#dc2626', sub: `CTAM+ ${s.ctam.passed ? 'ผ่าน' : 'ไม่ผ่าน'} (${s.ctam.passedItems}/${s.ctam.totalItems})` },
          { label: 'AI Maturity', value: s.ai.band, sub: `ด้านที่ 5 = ${num(s.ai.score)} คะแนน` },
        ]} />
      ),
    });
    blocks.push({
      key: 'sum-radar',
      gap: 10,
      el: (
        <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
          <RadarSvg
            size={300}
            font="inherit"
            fontSize={13}
            axes={s.pillars.map((p) => `ด้าน ${p.pillar.code}`)}
            series={[
              { label: 'คะแนนที่ได้ (%)', color: hex.p[600], values: s.pillars.map((p) => p.scorePercent) },
              { label: 'ข้อที่ผ่าน (%)', color: hex.a[500], values: s.pillars.map((p) => p.passPercent), dashed: true, fillOpacity: 0.08 },
            ]}
          />
          <div style={{ flex: 1, fontSize: '0.95em' }}>
            <div className="doc-h3">ผลการประเมินโดยสรุป</div>
            <ul style={{ margin: '4px 0 0 18px', listStyle: 'disc' }}>
              <li>ประเมินแล้ว {s.count - s.status.not_started} จาก {s.count} ข้อ • ผ่าน {s.status.passed} ข้อ • ไม่ผ่าน {s.status.failed} ข้อ</li>
              <li>กำลังดำเนินการ {s.status.in_progress} ข้อ • รอตรวจสอบ {s.status.pending_review} ข้อ</li>
              <li>หลักฐานแนบ {s.evidenceCount} ไฟล์ ครอบคลุม {s.withEvidence} ข้อ</li>
              <li>ระดับการรับรองปัจจุบัน: <b>{s.level.name}</b>{s.level.next && <> — เป้าหมาย{s.level.next.name}: {s.level.next.missing.join(', ') || 'พร้อม'}</>}</li>
            </ul>
          </div>
        </div>
      ),
    });
    blocks.push({ key: 'sum-tbl-title', keepWithNext: true, el: <SubTitle>สรุปคะแนนรายด้าน</SubTitle>, gap: 4 });
    blocks.push(
      ...tableBlocks(
        'sum-tbl',
        [
          { label: 'ด้านการประเมิน', width: '34%' }, { label: 'จำนวนข้อ', width: '10%', align: 'center' }, { label: 'ผ่าน', width: '9%', align: 'center' },
          { label: 'คะแนนเต็ม', width: '11%', align: 'center' }, { label: 'คะแนนที่ได้', width: '13%', align: 'center' }, { label: 'จำเป็น/ได้', width: '13%', align: 'center' },
          { label: 'หลักฐาน', width: '10%', align: 'center' },
        ],
        [
          ...s.pillars.map((p) => [
            `ด้านที่ ${p.pillar.code}: ${p.pillar.name}`, p.count, p.status.passed, num(p.fullScore), <b key="s">{num(p.score)}</b>,
            `${num(p.essentialEarned)}/${num(p.essentialScore)}`, `${p.evidenceCount} ไฟล์`,
          ]),
          [<b key="t">รวมทั้ง 5 ด้าน</b>, <b key="c">{s.count}</b>, <b key="p">{s.status.passed}</b>, <b key="f">{num(s.fullScore)}</b>, <b key="sc">{num(s.score)}</b>, <b key="e">{num(s.essentialEarned)}/{num(s.essentialScore)}</b>, <b key="ev">{s.evidenceCount}</b>],
        ],
      ),
    );
  }

  // ---------- รายด้าน ----------
  for (const ps of pillarList) {
    const plist = filterCrit(criteriaList.filter((c) => c.pillarId === ps.pillar.id));
    if (opt.scope !== 'criterion') {
      blocks.push(...pillarBlocks(ps, opt));
      blocks.push(...(plist.length ? pillarCriteriaTable(ps, plist) : [{ key: `pc-${ps.pillar.code}-empty`, el: <div style={{ color: '#94a3b8' }}>- ไม่มีข้อตามเงื่อนไขที่เลือก -</div> }]));
    }
    if (opt.detail === 'full' || opt.scope === 'criterion') {
      plist.forEach((c, i) => blocks.push(...criterionBlocks(c, ps.pillar, opt, opt.newPagePerCriterion || i === 0)));
    }
  }

  // ---------- ลงนามรับรอง ----------
  if (settings.document.showSignature) {
    blocks.push({
      key: 'sign',
      gap: 0,
      el: (
        <div style={{ marginTop: 26, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, textAlign: 'center' }}>
          {[
            { role: 'ผู้จัดทำข้อมูล', name: h.coordinator, pos: h.coordinatorPosition },
            { role: settings.document.signatureTitle || 'ผู้รับรองข้อมูล', name: h.director, pos: h.directorPosition },
          ].map((x) => (
            <div key={x.role}>
              <div style={{ marginBottom: 34 }}>{x.role}</div>
              <div>ลงชื่อ ....................................................</div>
              <div>( {x.name || '....................................................'} )</div>
              <div>{x.pos || 'ตำแหน่ง ..............................................'}</div>
              <div>วันที่ ........ / ................ / ............</div>
            </div>
          ))}
        </div>
      ),
    });
  }
  return blocks;
}

function pillarBlocks(ps: PillarSummary, opt: DocOptions): Block[] {
  const p = ps.pillar;
  const out: Block[] = [];
  out.push({
    key: `pillar-${p.code}`,
    breakBefore: true,
    keepWithNext: true,
    gap: 10,
    el: (
      <div style={{ background: 'var(--dp-800)', color: '#fff', borderRadius: 10, padding: '12px 16px' }}>
        <div style={{ fontSize: '0.9em', opacity: 0.85 }}>ด้านที่ {p.code} • {p.nameEn}</div>
        <div style={{ fontSize: '1.45em', fontWeight: 700, lineHeight: 1.3 }}>{p.name}</div>
      </div>
    ),
  });
  out.push({
    key: `pillar-${p.code}-cards`,
    gap: 10,
    el: (
      <StatCards items={[
        { label: 'จำนวนข้อ / ผ่าน', value: `${ps.status.passed} / ${ps.count}`, sub: `${ps.passPercent}%` },
        { label: 'คะแนนที่ได้', value: `${num(ps.score)} / ${num(ps.fullScore)}`, sub: `${ps.scorePercent}%` },
        { label: 'คะแนนจำเป็น', value: `${num(ps.essentialEarned)} / ${num(ps.essentialScore)}`, color: 'var(--da-600)', sub: `ผ่าน ${ps.essentialPassed}/${ps.essentialCount} ข้อ` },
        { label: 'ยังไม่ผ่าน', value: `${ps.count - ps.status.passed} ข้อ`, color: '#dc2626', sub: `จำเป็นค้าง ${ps.essentialPending.length} ข้อ` },
        { label: 'หลักฐาน', value: `${ps.evidenceCount} ไฟล์`, sub: `${ps.withEvidence} ข้อ` },
      ]} />
    ),
  });
  if (ps.pillar.description) out.push(...paragraphs(ps.pillar.description, `pillar-${p.code}-desc`, 8));
  out.push({ key: `pillar-${p.code}-gt`, keepWithNext: true, gap: 4, el: <SubTitle>คะแนนรายหมวด</SubTitle> });
  out.push(
    ...tableBlocks(
      `pg-${p.code}`,
      [{ label: 'หมวด', width: '50%' }, { label: 'ข้อ', width: '8%', align: 'center' }, { label: 'ผ่าน', width: '9%', align: 'center' }, { label: 'คะแนน', width: '17%', align: 'center' }, { label: 'จำเป็น', width: '16%', align: 'center' }],
      ps.groups.map((g) => [`${g.code} ${g.name}`, g.count, g.passed, `${num(g.score)} / ${num(g.fullScore)}`, `${num(g.essentialEarned)} / ${num(g.essentialScore)}`]),
      true,
    ),
  );
  out.push({ key: `pillar-${p.code}-ct`, keepWithNext: true, gap: 4, el: <SubTitle>สถานะรายข้อ{opt.statusFilter !== 'all' ? ` (${opt.statusFilter === 'passed' ? 'เฉพาะข้อที่ผ่าน' : 'เฉพาะข้อที่ยังไม่ผ่าน'})` : ''}</SubTitle> });
  return out;
}

function criterionBlocks(c: CriterionFull, p: Pillar, opt: DocOptions, breakBefore: boolean): Block[] {
  const a = c.assessment;
  const k = `c-${c.code}`;
  const out: Block[] = [];
  out.push({
    key: k,
    breakBefore,
    keepWithNext: true,
    gap: 6,
    el: (
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', borderBottom: '2px solid var(--dp-700)', paddingBottom: 6 }}>
        <div style={{ background: 'var(--dp-700)', color: '#fff', borderRadius: 6, padding: '2px 10px', fontWeight: 700, whiteSpace: 'nowrap' }}>ข้อ {c.code}</div>
        <div style={{ flex: 1 }}>
          <div className="doc-h2" style={{ fontSize: '1.2em' }}>{c.title}</div>
          <div style={{ fontSize: '0.85em', color: '#475569' }}>ด้านที่ {p.code}: {p.name} • หมวด {c.groupCode} {c.groupName}</div>
        </div>
        {c.essentialScore > 0 && <div style={{ border: '1px solid var(--da-500)', color: 'var(--da-700)', borderRadius: 6, padding: '0 8px', fontSize: '0.85em', whiteSpace: 'nowrap', fontWeight: 600 }}>ข้อจำเป็น</div>}
      </div>
    ),
  });
  out.push({
    key: `${k}-info`,
    gap: 8,
    el: (
      <table className="doc-table">
        <colgroup><col style={{ width: '20%' }} /><col style={{ width: '30%' }} /><col style={{ width: '20%' }} /><col style={{ width: '30%' }} /></colgroup>
        <tbody>
          <tr><td style={{ background: 'var(--dp-50)', fontWeight: 700 }}>ประเภทการประเมิน</td><td>{CHOICE_TYPE_LABEL[c.choiceType]}</td><td style={{ background: 'var(--dp-50)', fontWeight: 700 }}>สถานะ</td><td><Status s={a.status} /></td></tr>
          <tr><td style={{ background: 'var(--dp-50)', fontWeight: 700 }}>คะแนนเต็ม / จำเป็น</td><td>{num(c.fullScore)} / {num(c.essentialScore)}</td><td style={{ background: 'var(--dp-50)', fontWeight: 700 }}>คะแนนที่ได้</td><td><b style={{ color: 'var(--dp-700)' }}>{num(a.score)}</b>{c.essentialScore > 0 && <> (จำเป็น {a.essentialEarned >= c.essentialScore ? 'ผ่าน' : 'ไม่ผ่าน'})</>}</td></tr>
          <tr><td style={{ background: 'var(--dp-50)', fontWeight: 700 }}>ผู้รับผิดชอบ</td><td>{a.responsible || '-'}</td><td style={{ background: 'var(--dp-50)', fontWeight: 700 }}>ปรับปรุงล่าสุด</td><td>{a.updatedAt ? thaiDateTime(a.updatedAt) : '-'}</td></tr>
        </tbody>
      </table>
    ),
  });
  if (c.description) {
    out.push({ key: `${k}-dt`, keepWithNext: true, gap: 2, el: <SubTitle>รายละเอียดเกณฑ์ / เงื่อนไข</SubTitle> });
    out.push(...paragraphs(c.description, `${k}-d`));
  }
  if (c.passCondition) {
    out.push({ key: `${k}-pct`, keepWithNext: true, gap: 2, el: <SubTitle>เงื่อนไขการให้คะแนน</SubTitle> });
    out.push(...paragraphs(c.passCondition, `${k}-pc`));
  }
  if (opt.includeChoices && c.choices.length) {
    out.push({ key: `${k}-cht`, keepWithNext: true, gap: 4, el: <SubTitle>ผลการเลือกตัวเลือกมาตรฐาน</SubTitle> });
    out.push(
      ...tableBlocks(
        `${k}-ch`,
        [{ label: '✓', width: '7%', align: 'center' }, { label: 'รหัส', width: '13%' }, { label: 'ตัวเลือก', width: '64%' }, { label: 'คะแนน', width: '16%', align: 'center' }],
        c.choices.map((ch) => {
          const on = a.selectedChoices.includes(ch.code);
          return [
            <span key="m" style={{ color: on ? 'var(--dp-700)' : '#cbd5e1', fontWeight: 700 }}>{on ? '☑' : '☐'}</span>,
            ch.code, <span key="l" style={{ fontWeight: on ? 700 : 400 }}>{ch.label}</span>, num(ch.value),
          ];
        }),
        true,
      ),
    );
  }
  if (opt.includeGuide && c.evidenceGuide) {
    out.push({ key: `${k}-gt`, keepWithNext: true, gap: 2, el: <SubTitle>แนวทางหลักฐานประกอบ</SubTitle> });
    out.push(...paragraphs(c.evidenceGuide, `${k}-g`));
  }
  out.push({ key: `${k}-rt`, keepWithNext: true, gap: 2, el: <SubTitle>ผลการดำเนินงาน</SubTitle> });
  out.push(...(a.resultNote ? paragraphs(a.resultNote, `${k}-r`) : [{ key: `${k}-r0`, el: <div style={{ color: '#94a3b8' }}>- ยังไม่ได้บันทึกผลการดำเนินงาน -</div> }]));
  if (a.suggestion) {
    out.push({ key: `${k}-st`, keepWithNext: true, gap: 2, el: <SubTitle>ข้อเสนอแนะ / แผนพัฒนา</SubTitle> });
    out.push(...paragraphs(a.suggestion, `${k}-s`));
  }
  const imgs = c.evidence.filter((e) => e.showInDocument);
  if (imgs.length) {
    out.push({ key: `${k}-et`, keepWithNext: true, gap: 4, el: <SubTitle>ภาพหลักฐานประกอบ ({imgs.length} ภาพ)</SubTitle> });
    const per = opt.imagesPerRow;
    const boxH = per === 1 ? 400 : per === 2 ? 245 : 165;
    chunk(imgs, per).forEach((row, ri) =>
      out.push({
        key: `${k}-img${ri}`,
        gap: 10,
        el: (
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${per}, 1fr)`, gap: 12 }}>
            {row.map((e, i) => (
              <figure key={e.id} style={{ margin: 0, border: '1px solid #e2e8f0', borderRadius: 6, padding: 6, background: '#fff' }}>
                <div style={{ height: boxH, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc' }}>
                  <img src={e.url} alt="" style={{ maxWidth: '100%', maxHeight: boxH, objectFit: 'contain' }} />
                </div>
                <figcaption style={{ marginTop: 4, fontSize: '0.85em', lineHeight: 1.35 }}>
                  <b>ภาพที่ {c.code}-{ri * per + i + 1}</b> {e.title}
                  {e.caption && <div style={{ color: '#475569' }}>{e.caption}</div>}
                </figcaption>
              </figure>
            ))}
          </div>
        ),
      }),
    );
  }
  out.push({ key: `${k}-end`, gap: 14, el: <div style={{ borderBottom: '1px dashed #cbd5e1' }} /> });
  return out;
}

/** ตารางสถานะรายข้อของด้าน (แทรกหลัง pillarBlocks) */
export function pillarCriteriaTable(ps: PillarSummary, list: CriterionFull[]): Block[] {
  return tableBlocks(
    `pc-${ps.pillar.code}`,
    [{ label: 'ข้อ', width: '10%' }, { label: 'ประเด็นการประเมิน', width: '46%' }, { label: 'เต็ม', width: '8%', align: 'center' }, { label: 'ได้', width: '8%', align: 'center' }, { label: 'จำเป็น', width: '10%', align: 'center' }, { label: 'สถานะ', width: '11%', align: 'center' }, { label: 'ภาพ', width: '7%', align: 'center' }],
    list.map((c) => [
      <b key="c">{c.code}</b>, c.title, num(c.fullScore), <b key="s" style={{ color: 'var(--dp-700)' }}>{num(c.assessment.score)}</b>,
      c.essentialScore ? (c.assessment.essentialEarned >= c.essentialScore ? '✓' : `✗ (${num(c.essentialScore)})`) : '-',
      <Status key="st" s={c.assessment.status} />, c.evidence.length,
    ]),
  );
}
