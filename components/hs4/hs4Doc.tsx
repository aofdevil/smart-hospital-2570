/* eslint-disable @next/next/no-img-element */
/**
 * เอกสาร HS4 ด้านที่ 9 (A4): หน้าปกพร้อมตารางสรุปครบ 28 ข้อ (คะแนน + เลขหน้า) และเนื้อหารายข้อ
 */
import type { ReactNode } from 'react';
import { paragraphs, SubTitle, type Block } from '@/components/doc/blocks';
import { imagePageBlocks, type ImagesPerPage } from '@/components/doc/imagePages';
import { DefaultLogo } from '@/components/ui/Logo';
import { fileUrl } from '@/lib/storage-url';
import { thaiDate, thaiDateTime } from '@/lib/format';
import { fillTemplate, type AppSettings } from '@/lib/settings-schema';
import { HS4_CATEGORIES, HS4_SCORES, fmtScore, hs4Category, summarizeHs4, type Hs4Item } from '@/lib/hs4-schema';
import { STATUS_LABEL, type AssessmentStatus } from '@/lib/types';

export interface Hs4DocOptions {
  code: string; // '' = ทุกข้อ
  includeCover: boolean;
  includeCriteria: boolean;
  includeEvidenceGuide: boolean;
  includeSuggestion: boolean;
  newPagePerItem: boolean;
  /** จำนวนรูปต่อหน้า — รูปขยายเต็มพื้นที่หน้า (หน้าที่เหลือรูปน้อยกว่าจะขยายใหญ่ขึ้นตามจำนวนจริง) */
  imagesPerPage: ImagesPerPage;
  coverTitle: string;
  coverSubtitle: string;
}

const STATUS_COLOR: Record<AssessmentStatus, string> = {
  passed: '#047857', failed: '#dc2626', in_progress: '#0369a1', pending_review: '#b45309', not_started: '#64748b',
};
const scoreColor = (s: number | null) => (s === null ? '#64748b' : s >= 1 ? '#047857' : s > 0 ? '#b45309' : '#dc2626');
const scoreText = (s: number | null) => (s === null ? 'ยังไม่ประเมิน' : `${fmtScore(s)} คะแนน`);

const headKey = (code: string) => `hs4-${code}-head`;

function Logo({ path, size, color }: { path?: string; size: number; color: string }) {
  return path ? <img src={fileUrl(path)} alt="" style={{ width: size, height: size, objectFit: 'contain' }} /> : <DefaultLogo size={size} color={color} />;
}

function Hs4Cover({ settings, items, opt, pages, primary }: { settings: AppSettings; items: Hs4Item[]; opt: Hs4DocOptions; pages: Record<string, number>; primary: string }) {
  const h = settings.hospital;
  const d = settings.document;
  const s = summarizeHs4(items);
  const lines = fillTemplate(opt.coverTitle, h).replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  const visible = (l: string) => l.replace(/[ัิ-ฺ็-๎]/g, '').length;
  const titlePx = Math.min(28, 640 / (Math.max(1, ...lines.map(visible)) * 0.56));
  const cell: React.CSSProperties = { borderBottom: '1px solid #e2e8f0', padding: '1px 6px', verticalAlign: 'middle' };
  return (
    <div className="doc-page" style={{ padding: 0 }}>
      <div style={{ position: 'absolute', inset: 24, border: '3px double var(--dp-700)', borderRadius: 4 }} />
      <div style={{ position: 'absolute', left: 52, right: 52, top: 40, textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
          {d.showSecondaryLogo && h.secondaryLogoPath && <Logo path={h.secondaryLogoPath} size={64} color={primary} />}
          {d.showLogo && <Logo path={h.logoPath} size={64} color={primary} />}
        </div>
        <div style={{ marginTop: 4, fontSize: '1.2em', fontWeight: 700, color: '#0f172a' }}>{h.nameTh}</div>
        <div style={{ fontSize: '0.88em', color: '#475569' }}>รหัสหน่วยบริการ {h.code} • {[h.hospitalType, h.province].filter(Boolean).join(' • ')}</div>
        <div style={{ margin: '8px auto 0', width: 110, height: 3, background: 'var(--dp-700)' }} />
        <div className="doc-h1" style={{ marginTop: 6, fontSize: titlePx, lineHeight: 1.3, color: 'var(--dp-900)' }}>
          {lines.map((l, i) => <div key={i} style={{ whiteSpace: 'nowrap' }}>{l}</div>)}
        </div>
        <div style={{ marginTop: 2, fontSize: '1em', color: '#334155' }}>{fillTemplate(opt.coverSubtitle, h)}</div>
        <div style={{ marginTop: 8, display: 'flex', justifyContent: 'center', gap: 10 }}>
          <div style={{ border: '2px solid var(--dp-700)', borderRadius: 8, padding: '1px 16px', fontWeight: 700, color: 'var(--dp-800)', fontSize: '1.05em' }}>
            คะแนนรวม {fmtScore(s.score)} / {s.fullScore} ({Math.round(s.percent)}%)
          </div>
          <div style={{ border: '1px solid var(--dp-300)', borderRadius: 8, padding: '1px 14px', color: 'var(--dp-800)', fontSize: '1.05em' }}>ประเมินแล้ว {s.assessed}/{s.totalItems} ข้อ • หลักฐาน {s.evidenceCount} ภาพ</div>
        </div>
      </div>

      <div style={{ position: 'absolute', left: 48, right: 48, top: 330 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontSize: '0.72em', lineHeight: 1.22 }}>
          <colgroup><col style={{ width: '9%' }} /><col style={{ width: '63%' }} /><col style={{ width: '9%' }} /><col style={{ width: '13%' }} /><col style={{ width: '6%' }} /></colgroup>
          <thead>
            <tr style={{ background: 'var(--dp-800)', color: '#fff' }}>
              <th style={{ ...cell, textAlign: 'center' }}>ข้อ</th><th style={{ ...cell, textAlign: 'left' }}>หัวข้อประเมิน</th>
              <th style={{ ...cell, textAlign: 'center' }}>คะแนน</th><th style={{ ...cell, textAlign: 'center' }}>สถานะ</th><th style={{ ...cell, textAlign: 'center' }}>หน้า</th>
            </tr>
          </thead>
          <tbody>
            {HS4_CATEGORIES.map((cat) => {
              const list = items.filter((i) => i.category === cat.key);
              const cs = s.categories.find((c) => c.key === cat.key)!;
              return [
                <tr key={cat.key} style={{ background: 'var(--dp-50)' }}>
                  <td colSpan={2} style={{ ...cell, fontWeight: 700, color: 'var(--dp-900)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>หมวดที่ {cat.no} {cat.name}</td>
                  <td style={{ ...cell, textAlign: 'center', fontWeight: 700 }}>{fmtScore(cs.score)}/{cs.full}</td>
                  <td colSpan={2} style={cell} />
                </tr>,
                ...list.map((it) => (
                  <tr key={it.code}>
                    <td style={{ ...cell, textAlign: 'center', fontWeight: 700, color: 'var(--dp-800)' }}>{it.code}</td>
                    <td style={{ ...cell, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.title}</td>
                    <td style={{ ...cell, textAlign: 'center', fontWeight: 700, color: scoreColor(it.score) }}>{it.score === null ? '-' : fmtScore(it.score)}</td>
                    <td style={{ ...cell, textAlign: 'center', color: STATUS_COLOR[it.status], whiteSpace: 'nowrap' }}>{STATUS_LABEL[it.status]}</td>
                    <td style={{ ...cell, textAlign: 'center' }}>{pages[headKey(it.code)] ?? '-'}</td>
                  </tr>
                )),
              ];
            })}
          </tbody>
        </table>
      </div>

      <div style={{ position: 'absolute', left: 52, right: 52, bottom: 34, textAlign: 'center', fontSize: '0.8em', color: '#475569' }}>
        {h.address && <div>{h.address}</div>}
        <div>ข้อมูล ณ วันที่ {thaiDate(new Date())}</div>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <td style={{ background: 'var(--dp-50)', fontWeight: 700 }}>{label}</td>
      <td>{children}</td>
    </>
  );
}

export function buildHs4Blocks(args: { settings: AppSettings; items: Hs4Item[]; opt: Hs4DocOptions; pages: Record<string, number>; primary: string }): Block[] {
  const { items, opt } = args;
  const blocks: Block[] = [];
  if (opt.includeCover) blocks.push({ key: 'cover', cover: true, el: <Hs4Cover {...args} /> });
  const list = opt.code ? items.filter((i) => i.code === opt.code) : items;
  list.forEach((it, idx) => {
    const k = `hs4-${it.code}`;
    const cat = hs4Category(it.category);
    blocks.push({
      key: headKey(it.code),
      breakBefore: opt.newPagePerItem || idx === 0,
      keepWithNext: true,
      gap: 6,
      el: (
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', borderBottom: '2px solid var(--dp-700)', paddingBottom: 4 }}>
          <div style={{ background: 'var(--dp-700)', color: '#fff', borderRadius: 6, padding: '2px 10px', fontWeight: 700, whiteSpace: 'nowrap' }}>{it.code}</div>
          <div style={{ flex: 1 }}>
            <div className="doc-h2" style={{ fontSize: '1.1em', lineHeight: 1.35 }}>{it.title}</div>
            <div style={{ fontSize: '0.85em', color: '#475569' }}>HS4 ด้านที่ 9 • หมวดที่ {cat.no} {cat.name}</div>
          </div>
        </div>
      ),
    });
    blocks.push({
      key: `${k}-info`,
      gap: 8,
      el: (
        <table className="doc-table">
          <colgroup><col style={{ width: '18%' }} /><col style={{ width: '32%' }} /><col style={{ width: '18%' }} /><col style={{ width: '32%' }} /></colgroup>
          <tbody>
            <tr><Row label="คะแนนที่ได้"><b style={{ color: scoreColor(it.score) }}>{scoreText(it.score)}</b> (เต็ม 1)</Row><Row label="สถานะ"><b style={{ color: STATUS_COLOR[it.status] }}>{STATUS_LABEL[it.status]}</b></Row></tr>
            <tr><Row label="ผู้รับผิดชอบ">{it.responsible || '-'}</Row><Row label="ปรับปรุงล่าสุด">{it.updatedAt ? thaiDateTime(it.updatedAt) : '-'}</Row></tr>
            {(it.law || it.standard) && <tr><Row label="อ้างอิงกฎหมาย">{it.law || '-'}</Row><Row label="อ้างอิงมาตรฐาน">{it.standard || '-'}</Row></tr>}
          </tbody>
        </table>
      ),
    });
    if (opt.includeCriteria) {
      blocks.push({ key: `${k}-lt`, keepWithNext: true, gap: 2, el: <SubTitle>วิธีการให้คะแนน</SubTitle> });
      blocks.push({
        key: `${k}-levels`,
        gap: 8,
        el: (
          <table className="doc-table">
            <colgroup><col style={{ width: '17%' }} /><col style={{ width: '83%' }} /></colgroup>
            <tbody>
              {HS4_SCORES.map((v, i) => {
                const on = it.score === v;
                return (
                  <tr key={v} style={on ? { background: 'var(--dp-50)' } : undefined}>
                    <td style={{ textAlign: 'center', fontWeight: 700, whiteSpace: 'nowrap' }}>{on ? '☑' : '☐'} {fmtScore(v)} คะแนน</td>
                    <td style={on ? { fontWeight: 600 } : undefined}>{it.levels[i]}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ),
      });
    }
    if (opt.includeEvidenceGuide && it.evidenceGuide) {
      blocks.push({ key: `${k}-gt`, keepWithNext: true, gap: 2, el: <SubTitle>เอกสารประกอบ/เอกสารตัวอย่าง</SubTitle> });
      blocks.push(...paragraphs(it.evidenceGuide, `${k}-g`, 3));
    }
    blocks.push({ key: `${k}-ct`, keepWithNext: true, gap: 2, el: <SubTitle>ผลการดำเนินงาน</SubTitle> });
    blocks.push(...(it.content.trim() ? paragraphs(it.content, `${k}-c`) : [{ key: `${k}-c0`, el: <div style={{ color: '#94a3b8' }}>- ยังไม่ได้บันทึกผลการดำเนินงาน -</div> }]));
    if (opt.includeSuggestion && it.suggestion.trim()) {
      blocks.push({ key: `${k}-st`, keepWithNext: true, gap: 2, el: <SubTitle>ข้อเสนอแนะ / แผนพัฒนา</SubTitle> });
      blocks.push(...paragraphs(it.suggestion, `${k}-s`));
    }
    const imgs = it.evidence.filter((e) => e.showInDocument);
    if (imgs.length) {
      blocks.push(...imagePageBlocks({ keyPrefix: k, label: it.code, contLabel: it.code, images: imgs, perPage: opt.imagesPerPage }));
    } else {
      blocks.push({ key: `${k}-end`, gap: 14, el: <div style={{ borderBottom: '1px dashed #cbd5e1' }} /> });
    }
  });
  return blocks;
}

