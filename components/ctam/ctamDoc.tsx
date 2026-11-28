/* eslint-disable @next/next/no-img-element */
/**
 * เอกสาร CTAM+ (A4): หน้าปกแสดงครบ 17 ประเด็น (สถานะ + เลขหน้า) และเนื้อหารายประเด็น (ข้อความ + รูปภาพ)
 */
import type { ReactNode } from 'react';
import { paragraphs, SubTitle, type Block } from '@/components/doc/blocks';
import { DefaultLogo } from '@/components/ui/Logo';
import { fileUrl } from '@/lib/storage-url';
import { chunk, thaiDate, thaiDateTime } from '@/lib/format';
import { fillTemplate, type AppSettings } from '@/lib/settings-schema';
import { ctamCategory, summarizeCtam, type CtamItem } from '@/lib/ctam-schema';
import { STATUS_LABEL, type AssessmentStatus } from '@/lib/types';

export interface CtamDocOptions {
  code: string; // '' = ทุกประเด็น
  includeCover: boolean;
  includeGuide: boolean;
  newPagePerItem: boolean;
  imagesPerRow: 1 | 2 | 3;
  coverTitle: string;
  coverSubtitle: string;
}

const STATUS_COLOR: Record<AssessmentStatus, string> = {
  passed: '#047857', failed: '#dc2626', in_progress: '#0369a1', pending_review: '#b45309', not_started: '#64748b',
};

const headKey = (code: string) => `ct-${code}-head`;

function Logo({ path, size, color }: { path?: string; size: number; color: string }) {
  return path ? <img src={fileUrl(path)} alt="" style={{ width: size, height: size, objectFit: 'contain' }} /> : <DefaultLogo size={size} color={color} />;
}

function CtamCover({ settings, items, opt, pages, primary }: { settings: AppSettings; items: CtamItem[]; opt: CtamDocOptions; pages: Record<string, number>; primary: string }) {
  const h = settings.hospital;
  const d = settings.document;
  const s = summarizeCtam(items);
  const lines = fillTemplate(opt.coverTitle, h).replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean);
  const visible = (l: string) => l.replace(/[ัิ-ฺ็-๎]/g, '').length;
  const titlePx = Math.min(30, 640 / (Math.max(1, ...lines.map(visible)) * 0.56));
  const cell: React.CSSProperties = { borderBottom: '1px solid #e2e8f0', padding: '2px 8px', verticalAlign: 'middle' };
  return (
    <div className="doc-page" style={{ padding: 0 }}>
      <div style={{ position: 'absolute', inset: 24, border: '3px double var(--dp-700)', borderRadius: 4 }} />
      <div style={{ position: 'absolute', left: 52, right: 52, top: 48, textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
          {d.showSecondaryLogo && h.secondaryLogoPath && <Logo path={h.secondaryLogoPath} size={74} color={primary} />}
          {d.showLogo && <Logo path={h.logoPath} size={74} color={primary} />}
        </div>
        <div style={{ marginTop: 6, fontSize: '1.25em', fontWeight: 700, color: '#0f172a' }}>{h.nameTh}</div>
        <div style={{ fontSize: '0.9em', color: '#475569' }}>รหัสหน่วยบริการ {h.code} • {[h.hospitalType, h.province].filter(Boolean).join(' • ')}</div>
        <div style={{ margin: '12px auto 0', width: 110, height: 3, background: 'var(--dp-700)' }} />
        <div className="doc-h1" style={{ marginTop: 10, fontSize: titlePx, lineHeight: 1.3, color: 'var(--dp-900)' }}>
          {lines.map((l, i) => <div key={i} style={{ whiteSpace: 'nowrap' }}>{l}</div>)}
        </div>
        <div style={{ marginTop: 4, fontSize: '1.05em', color: '#334155' }}>{fillTemplate(opt.coverSubtitle, h)}</div>
        <div style={{ marginTop: 12, display: 'flex', justifyContent: 'center', gap: 10 }}>
          <div style={{ border: `2px solid ${s.passed ? '#047857' : '#dc2626'}`, borderRadius: 8, padding: '2px 18px', fontWeight: 700, color: s.passed ? '#047857' : '#dc2626', fontSize: '1.1em' }}>
            ผลการประเมิน CTAM+ : {s.passed ? 'ผ่าน' : 'ยังไม่ผ่าน'} ({s.passedItems}/{s.totalItems} ข้อ)
          </div>
          <div style={{ border: '1px solid var(--dp-300)', borderRadius: 8, padding: '2px 14px', color: 'var(--dp-800)', fontSize: '1.1em' }}>หลักฐาน {s.evidenceCount} ภาพ</div>
        </div>
      </div>

      <div style={{ position: 'absolute', left: 52, right: 52, top: 380 }}>
        <div style={{ fontWeight: 700, color: 'var(--dp-900)', fontSize: '1.05em', marginBottom: 4 }}>คำอธิบายหัวข้อประเมิน ({items.length} ข้อ CTAM+)</div>
        <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', fontSize: '0.82em', lineHeight: 1.3 }}>
          <colgroup><col style={{ width: '6%' }} /><col style={{ width: '53%' }} /><col style={{ width: '15%' }} /><col style={{ width: '19%' }} /><col style={{ width: '7%' }} /></colgroup>
          <thead>
            <tr style={{ background: 'var(--dp-800)', color: '#fff' }}>
              <th style={{ ...cell, textAlign: 'center' }}>ข้อ</th><th style={{ ...cell, textAlign: 'left' }}>หัวข้อประเมิน</th>
              <th style={{ ...cell, textAlign: 'left' }}>หมวด</th><th style={{ ...cell, textAlign: 'center' }}>ผลการประเมิน</th><th style={{ ...cell, textAlign: 'center' }}>หน้า</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it, i) => {
              const cat = ctamCategory(it.category);
              return (
                <tr key={it.code} style={{ background: i % 2 ? '#f8fafc' : '#fff' }}>
                  <td style={{ ...cell, textAlign: 'center', fontWeight: 700, color: 'var(--dp-800)' }}>{it.no}</td>
                  <td style={{ ...cell, padding: '4px 8px' }}>
                    <span style={{ fontWeight: 600 }}>{it.title}</span>
                    {it.titleEn && <span style={{ color: '#64748b', fontSize: '0.85em' }}> ({it.titleEn})</span>}
                  </td>
                  <td style={{ ...cell, color: cat.color, fontSize: '0.85em', whiteSpace: 'nowrap' }}>{cat.short}</td>
                  <td style={{ ...cell, textAlign: 'center', color: STATUS_COLOR[it.status], fontWeight: 700, whiteSpace: 'nowrap' }}>{it.status === 'passed' ? '☑' : '☐'} {STATUS_LABEL[it.status]}</td>
                  <td style={{ ...cell, textAlign: 'center' }}>{pages[headKey(it.code)] ?? '-'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div style={{ position: 'absolute', left: 52, right: 52, bottom: 40, textAlign: 'center', fontSize: '0.85em', color: '#475569' }}>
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

export function buildCtamBlocks(args: { settings: AppSettings; items: CtamItem[]; opt: CtamDocOptions; pages: Record<string, number>; primary: string }): Block[] {
  const { items, opt } = args;
  const blocks: Block[] = [];
  if (opt.includeCover) blocks.push({ key: 'cover', cover: true, el: <CtamCover {...args} /> });
  const list = opt.code ? items.filter((i) => i.code === opt.code) : items;
  list.forEach((it, idx) => {
    const k = `ct-${it.code}`;
    const cat = ctamCategory(it.category);
    blocks.push({
      key: headKey(it.code),
      breakBefore: opt.newPagePerItem || idx === 0,
      keepWithNext: true,
      gap: 6,
      el: (
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', borderBottom: '2px solid var(--dp-700)', paddingBottom: 4 }}>
          <div style={{ background: 'var(--dp-700)', color: '#fff', borderRadius: 6, padding: '2px 10px', fontWeight: 700, whiteSpace: 'nowrap' }}>ข้อ {it.no}</div>
          <div style={{ flex: 1 }}>
            <div className="doc-h2" style={{ fontSize: '1.2em' }}>{it.title}</div>
            <div style={{ fontSize: '0.85em', color: '#475569' }}>{it.titleEn && <>{it.titleEn} • </>}หมวดที่ {cat.no} {cat.name}</div>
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
            <tr><Row label="ผลการประเมิน"><b style={{ color: STATUS_COLOR[it.status] }}>{STATUS_LABEL[it.status]}</b></Row><Row label="ผู้รับผิดชอบ">{it.responsible || '-'}</Row></tr>
            <tr><Row label="หลักฐานภาพ">{it.evidence.filter((e) => e.showInDocument).length} ภาพ</Row><Row label="ปรับปรุงล่าสุด">{it.updatedAt ? thaiDateTime(it.updatedAt) : '-'}</Row></tr>
          </tbody>
        </table>
      ),
    });
    if (opt.includeGuide && it.guide) {
      blocks.push({ key: `${k}-gt`, keepWithNext: true, gap: 2, el: <SubTitle>แนวทางหลักฐานประกอบ</SubTitle> });
      blocks.push(...paragraphs(it.guide, `${k}-g`));
    }
    blocks.push({ key: `${k}-ct`, keepWithNext: true, gap: 2, el: <SubTitle>รายละเอียด / ผลการดำเนินงาน</SubTitle> });
    blocks.push(...(it.content.trim() ? paragraphs(it.content, `${k}-c`) : [{ key: `${k}-c0`, el: <div style={{ color: '#94a3b8' }}>- ยังไม่ได้บันทึกรายละเอียด -</div> }]));
    const imgs = it.evidence.filter((e) => e.showInDocument);
    if (imgs.length) {
      blocks.push({ key: `${k}-et`, keepWithNext: true, gap: 4, el: <SubTitle>ภาพหลักฐานประกอบ ({imgs.length} ภาพ)</SubTitle> });
      const per = opt.imagesPerRow;
      const boxH = per === 1 ? 400 : per === 2 ? 245 : 165;
      chunk(imgs, per).forEach((row, ri) =>
        blocks.push({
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
                    <b>ภาพที่ {it.no}-{ri * per + i + 1}</b> {e.title}
                    {e.caption && <div style={{ color: '#475569' }}>{e.caption}</div>}
                  </figcaption>
                </figure>
              ))}
            </div>
          ),
        }),
      );
    }
    blocks.push({ key: `${k}-end`, gap: 14, el: <div style={{ borderBottom: '1px dashed #cbd5e1' }} /> });
  });
  return blocks;
}
