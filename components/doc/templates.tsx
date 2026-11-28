/* eslint-disable @next/next/no-img-element */
/**
 * Document templates (A4) — แต่ละ template กำหนด "ปก" และ "กรอบหน้า (หัว/ท้ายกระดาษ)"
 * เพิ่มรูปแบบเอกสารใหม่: สร้าง object ตาม DocTemplate แล้วเพิ่มใน DOC_TEMPLATES (ไม่ต้องแก้ส่วนอื่น)
 */
import type { ReactNode } from 'react';
import { fileUrl } from '@/lib/storage-url';
import { DefaultLogo } from '@/components/ui/Logo';
import { effectiveDocColors, fillTemplate, type AppSettings } from '@/lib/settings-schema';
import { buildPalette } from '@/lib/theme';
import { num, thaiDate } from '@/lib/format';
import type { OverallSummary } from '@/lib/scoring';

export interface DocContext {
  settings: AppSettings;
  summary: OverallSummary;
  docTitle: string;
  scopeLabel: string;
  generatedAt: Date;
}

export interface DocTemplate {
  key: string;
  name: string;
  description: string;
  Cover: (p: { ctx: DocContext }) => ReactNode;
  Frame: (p: { ctx: DocContext; page: number; total: number; children: ReactNode }) => ReactNode;
}

/** palette HEX ของเอกสาร (ใช้กับ SVG attribute ที่ไม่รองรับ CSS var) */
function pal(ctx: DocContext) {
  const c = effectiveDocColors(ctx.settings);
  return { p: buildPalette(c.primary), a: buildPalette(c.accent), m: buildPalette(c.mint) };
}

function Logo({ path, size, color = '#136c3a' }: { path?: string; size: number; color?: string }) {
  return path ? (
    <img src={fileUrl(path)} alt="" style={{ width: size, height: size, objectFit: 'contain' }} />
  ) : (
    <DefaultLogo size={size} color={color} />
  );
}

function Logos({ ctx, size }: { ctx: DocContext; size: number }) {
  const h = ctx.settings.hospital;
  const d = ctx.settings.document;
  const c = pal(ctx).p[700];
  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
      {d.showSecondaryLogo && h.secondaryLogoPath && <Logo path={h.secondaryLogoPath} size={size} color={c} />}
      {d.showLogo && <Logo path={h.logoPath} size={size} color={c} />}
    </div>
  );
}

/**
 * ชื่อเอกสารบนปก — ขึ้นบรรทัดใหม่ตาม Enter (\n) และไม่ตัดคำกลางบรรทัด
 * (ถ้าบรรทัดยาวเกินความกว้างหน้า จะย่อขนาดตัวอักษรลงอัตโนมัติ)
 */
function CoverTitle({ ctx, em, lineHeight, marginTop }: { ctx: DocContext; em: number; lineHeight: number; marginTop: number }) {
  let text = fillTemplate(ctx.settings.document.coverTitle, ctx.settings.hospital).replace(/\r/g, '');
  // ชื่อเดิมแบบบรรทัดเดียว: ขึ้นบรรทัดใหม่ก่อน "โรงพยาบาลอัจฉริยะ" ให้อัตโนมัติ
  if (!text.includes('\n') && /.+โรงพยาบาลอัจฉริยะ/.test(text)) text = text.replace('โรงพยาบาลอัจฉริยะ', '\nโรงพยาบาลอัจฉริยะ');
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const basePx = ((ctx.settings.document.baseFontSize || 12) * 4) / 3;
  const maxWidth = 640;
  // ความกว้างโดยประมาณ: ไม่นับสระบน/ล่างและวรรณยุกต์ (ไม่กินที่แนวนอน)
  const visible = (l: string) => l.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length;
  const longest = Math.max(1, ...lines.map(visible));
  const fontPx = Math.min(em * basePx, maxWidth / (longest * 0.56));
  return (
    <div className="doc-h1" style={{ marginTop, fontSize: fontPx, lineHeight }}>
      {lines.map((l, i) => <div key={i} style={{ whiteSpace: 'nowrap' }}>{l}</div>)}
    </div>
  );
}

function SummaryBox({ ctx, border }: { ctx: DocContext; border: string }) {
  const s = ctx.summary;
  const cell = (label: string, value: ReactNode, color: string) => (
    <div style={{ flex: 1, textAlign: 'center', padding: '10px 6px' }}>
      <div style={{ fontSize: '0.85em', color: '#475569' }}>{label}</div>
      <div style={{ fontSize: '1.6em', fontWeight: 700, color, lineHeight: 1.3 }}>{value}</div>
    </div>
  );
  return (
    <div style={{ display: 'flex', border: `2px solid ${border}`, borderRadius: 10, background: '#fff' }}>
      {cell('คะแนนประเมินจริง', <>{num(s.score)}<span style={{ fontSize: '0.55em', color: '#64748b' }}>/{num(s.fullScore)}</span></>, 'var(--dp-700)')}
      <div style={{ width: 1, background: '#e2e8f0', margin: '10px 0' }} />
      {cell(`ข้อจำเป็น (${s.essentialCount} ข้อ)`, <>{num(s.essentialEarned)}<span style={{ fontSize: '0.55em', color: '#64748b' }}>/{num(s.essentialScore)}</span></>, 'var(--da-600)')}
      <div style={{ width: 1, background: '#e2e8f0', margin: '10px 0' }} />
      {cell('ผ่านเกณฑ์รายข้อ', <>{s.status.passed}<span style={{ fontSize: '0.55em', color: '#64748b' }}>/{s.count}</span></>, 'var(--dp-700)')}
      <div style={{ width: 1, background: '#e2e8f0', margin: '10px 0' }} />
      {cell('ผลการรับรอง (สด)', <span style={{ fontSize: '0.8em' }}>{s.level.name}</span>, s.level.passed ? s.level.color : '#dc2626')}
    </div>
  );
}

// ======================= Template 1: ราชการ (Official) =======================
const official: DocTemplate = {
  key: 'official',
  name: 'เอกสารราชการ (Official)',
  description: 'พื้นขาว เส้นคู่สีหลัก เรียบ เป็นทางการ เหมาะกับเอกสารยื่นประเมิน',
  Cover: ({ ctx }) => {
    const h = ctx.settings.hospital;
    const d = ctx.settings.document;
    return (
      <div className="doc-page" style={{ padding: 0 }}>
        <div style={{ position: 'absolute', inset: 28, border: '3px double var(--dp-700)', borderRadius: 4 }} />
        <div style={{ position: 'absolute', inset: 36, border: '1px solid var(--dp-200)' }} />
        <div style={{ position: 'absolute', left: 70, right: 70, top: 90, textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center' }}><Logos ctx={ctx} size={118} /></div>
          <div style={{ marginTop: 22, fontSize: '1.05em', color: 'var(--dp-800)', fontWeight: 600 }}>{fillTemplate(d.headerText, h)}</div>
          <div style={{ margin: '26px auto 0', width: 120, height: 3, background: 'var(--dp-700)' }} />
          <CoverTitle ctx={ctx} em={2.15} lineHeight={1.35} marginTop={26} />
          <div style={{ marginTop: 12, fontSize: '1.2em', color: '#334155' }}>{fillTemplate(d.coverSubtitle, h)}</div>
          {ctx.scopeLabel && <div style={{ marginTop: 14, display: 'inline-block', padding: '4px 18px', border: '1px solid var(--dp-300)', borderRadius: 6, color: 'var(--dp-800)', fontWeight: 600 }}>{ctx.scopeLabel}</div>}
          <div style={{ marginTop: 56, fontSize: '1.9em', fontWeight: 700, color: '#0f172a' }}>{h.nameTh}</div>
          {h.nameEn && <div style={{ fontSize: '1.1em', color: '#475569' }}>{h.nameEn}</div>}
          <div style={{ marginTop: 8, color: '#334155' }}>รหัสหน่วยบริการ {h.code} • {h.hospitalType}</div>
          <div style={{ color: '#334155' }}>{[h.department, h.province].filter(Boolean).join(' • ')}</div>
          <div style={{ marginTop: 44 }}><SummaryBox ctx={ctx} border="var(--dp-700)" /></div>
        </div>
        <div style={{ position: 'absolute', left: 70, right: 70, bottom: 86, textAlign: 'center', color: '#334155' }}>
          {h.address && <div>{h.address}</div>}
          <div>ข้อมูล ณ วันที่ {thaiDate(ctx.generatedAt)}</div>
        </div>
      </div>
    );
  },
  Frame: ({ ctx, page, total, children }) => {
    const h = ctx.settings.hospital;
    return (
      <div className="doc-page">
        <div style={{ position: 'absolute', left: 64, right: 56, top: 34, display: 'flex', alignItems: 'center', gap: 12 }}>
          <Logos ctx={ctx} size={44} />
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ fontWeight: 700, color: 'var(--dp-900)' }}>{h.nameTh}</div>
            <div style={{ fontSize: '0.85em', color: '#475569' }}>{ctx.docTitle}</div>
          </div>
          <div style={{ marginLeft: 'auto', textAlign: 'right', fontSize: '0.85em', color: '#475569', lineHeight: 1.3 }}>
            <div>รหัสหน่วยบริการ {h.code}</div>
            <div>ปีงบประมาณ พ.ศ. {h.fiscalYear}</div>
          </div>
        </div>
        <div style={{ position: 'absolute', left: 64, right: 56, top: 92, borderTop: '2px solid var(--dp-700)' }} />
        <div style={{ position: 'absolute', left: 64, right: 56, top: 96, borderTop: '1px solid var(--da-500)' }} />
        <div className="doc-body">{children}</div>
        <div style={{ position: 'absolute', left: 64, right: 56, bottom: 50, borderTop: '1px solid #cbd5e1' }} />
        <div style={{ position: 'absolute', left: 64, right: 56, bottom: 22, display: 'flex', fontSize: '0.85em', color: '#475569' }}>
          <span>{fillTemplate(ctx.settings.document.footerText, h)}</span>
          <span style={{ marginLeft: 'auto' }}>หน้า {page} / {total}</span>
        </div>
      </div>
    );
  },
};

// ======================= Template 2: Modern (แถบสี) =======================
const modern: DocTemplate = {
  key: 'modern',
  name: 'Modern Green Band',
  description: 'หัวกระดาษแถบสีเต็มความกว้าง ปกโค้งคลื่น ทันสมัย (Provider ID / MOPH style)',
  Cover: ({ ctx }) => {
    const h = ctx.settings.hospital;
    const d = ctx.settings.document;
    const C = pal(ctx);
    return (
      <div className="doc-page">
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 200, background: 'var(--dp-800)' }} />
        <svg style={{ position: 'absolute', left: 0, top: 150 }} width={794} height={70} viewBox="0 0 794 70">
          <path d="M0 50 L794 0 L794 70 L0 70Z" fill={C.p[900]} opacity=".55" />
        </svg>
        <div style={{ position: 'absolute', left: 0, top: 200, height: 6, width: 794, display: 'flex' }}>
          <div style={{ flex: 1, background: 'var(--da-500)' }} /><div style={{ flex: 1, background: 'var(--da-600)' }} /><div style={{ flex: 1.4, background: 'var(--dm-300)' }} />
        </div>
        <div style={{ position: 'absolute', left: 52, right: 52, top: 48, display: 'flex', alignItems: 'center', gap: 16, color: '#fff' }}>
          <div style={{ background: '#fff', borderRadius: 999, padding: 4 }}><Logo path={h.secondaryLogoPath || h.logoPath} size={70} color={C.p[700]} /></div>
          <div style={{ lineHeight: 1.35 }}>
            <div style={{ fontWeight: 600 }}>{fillTemplate(d.headerText, h)}</div>
            <div style={{ fontSize: '1.2em', fontWeight: 700 }}>{h.department || h.nameTh}</div>
          </div>
          <div style={{ marginLeft: 'auto', textAlign: 'right', fontWeight: 600, lineHeight: 1.35 }}>
            <div>รหัสหน่วยบริการ {h.code}</div>
            <div style={{ fontSize: '0.9em', opacity: 0.85 }}>Smart Hospital FY {h.fiscalYear}</div>
          </div>
        </div>
        <div style={{ position: 'absolute', left: 60, right: 60, top: 270, textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center' }}><Logo path={h.logoPath} size={140} color={C.p[700]} /></div>
          <div style={{ display: 'inline-block', marginTop: 22, padding: '4px 20px', border: '1px solid var(--dp-700)', borderRadius: 6, fontWeight: 600, color: 'var(--dp-900)' }}>
            {fillTemplate(d.coverSubtitle, h)}
          </div>
          <CoverTitle ctx={ctx} em={2.2} lineHeight={1.3} marginTop={18} />
          <div style={{ margin: '14px auto 0', display: 'flex', gap: 8, justifyContent: 'center' }}>
            <span style={{ width: 70, height: 4, background: 'var(--dp-700)', borderRadius: 4 }} /><span style={{ width: 40, height: 4, background: 'var(--da-500)', borderRadius: 4 }} /><span style={{ width: 24, height: 4, background: 'var(--da-600)', borderRadius: 4 }} />
          </div>
          <div style={{ marginTop: 20, fontSize: '1.7em', fontWeight: 700, color: '#0f172a' }}>{h.nameTh}</div>
          <div style={{ color: '#334155' }}>รหัสหน่วยบริการ {h.code} • {h.hospitalType}</div>
          <div style={{ color: '#475569' }}>{[h.department, h.province].filter(Boolean).join(' • ')}</div>
          {ctx.scopeLabel && <div style={{ marginTop: 6, fontWeight: 600, color: 'var(--dp-800)' }}>{ctx.scopeLabel}</div>}
          <div style={{ marginTop: 22 }}><SummaryBox ctx={ctx} border="var(--dp-800)" /></div>
        </div>
        <svg style={{ position: 'absolute', left: 0, bottom: 0 }} width={794} height={250} viewBox="0 0 794 250">
          <path d="M0 40 Q397 -20 794 40 L794 250 L0 250Z" fill={C.m[100]} />
          <path d="M0 80 Q397 20 794 80 L794 250 L0 250Z" fill={C.m[300]} />
          <path d="M0 125 Q397 70 794 125 L794 250 L0 250Z" fill={C.p[600]} />
          <rect x="0" y="200" width="794" height="6" fill={C.a[600]} />
          <rect x="0" y="206" width="794" height="44" fill={C.p[800]} />
          <text x="397" y="234" textAnchor="middle" fill="#fff" fontSize="15" fontFamily="inherit">ข้อมูล ณ วันที่ {thaiDate(ctx.generatedAt)}</text>
        </svg>
      </div>
    );
  },
  Frame: ({ ctx, page, total, children }) => {
    const h = ctx.settings.hospital;
    const C = pal(ctx);
    return (
      <div className="doc-page">
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 78, background: 'var(--dp-800)', color: '#fff', display: 'flex', alignItems: 'center', gap: 12, padding: '0 56px 0 64px' }}>
          <div style={{ background: '#fff', borderRadius: 999, padding: 2, display: 'flex' }}><Logo path={h.logoPath} size={46} color={C.p[700]} /></div>
          <div style={{ lineHeight: 1.3 }}>
            <div style={{ fontWeight: 700 }}>{h.nameTh} ({h.code})</div>
            <div style={{ fontSize: '0.85em', opacity: 0.85 }}>{ctx.docTitle}</div>
          </div>
          <div style={{ marginLeft: 'auto', fontSize: '0.85em', fontWeight: 600 }}>Smart Hospital {h.fiscalYear}</div>
        </div>
        <div style={{ position: 'absolute', left: 0, top: 78, width: 794, height: 4, display: 'flex' }}>
          <div style={{ width: '30%', background: 'var(--da-500)' }} /><div style={{ flex: 1, background: 'var(--dm-300)' }} />
        </div>
        <div className="doc-body">{children}</div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 46, background: 'var(--dm-50)', borderTop: '2px solid var(--dm-300)', display: 'flex', alignItems: 'center', padding: '0 56px 0 64px', fontSize: '0.85em', color: 'var(--dp-900)' }}>
          <span>{fillTemplate(ctx.settings.document.footerText, h)}</span>
          <span style={{ marginLeft: 'auto', fontWeight: 600 }}>หน้า {page} / {total}</span>
        </div>
      </div>
    );
  },
};

export const DOC_TEMPLATES: DocTemplate[] = [official, modern];
export const getDocTemplate = (key: string) => DOC_TEMPLATES.find((t) => t.key === key) ?? official;
