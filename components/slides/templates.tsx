/* eslint-disable @next/next/no-img-element */
/**
 * Slide templates (16:9 — 1920×1080)
 * แต่ละ template กำหนด "ปก" และ "กรอบสไลด์เนื้อหา" — เนื้อหาแต่ละประเภทใช้ร่วมกัน (SlideRenderer.tsx)
 * เพิ่มรูปแบบสไลด์ใหม่: สร้าง object ตาม SlideTemplate แล้วเพิ่มใน SLIDE_TEMPLATES
 */
import type { ReactNode } from 'react';
import { fileUrl } from '@/lib/storage-url';
import { DefaultLogo } from '@/components/ui/Logo';
import { fillTemplate, type AppSettings } from '@/lib/settings-schema';
import type { Palette } from '@/lib/theme';
import type { OverallSummary } from '@/lib/scoring';
import { num, thaiDate } from '@/lib/format';

export interface SlideCtx {
  settings: AppSettings;
  summary: OverallSummary;
  C: { p: Palette; a: Palette; m: Palette };
  total: number;
}

export interface SlideTemplate {
  key: string;
  name: string;
  description: string;
  Cover: (p: { ctx: SlideCtx }) => ReactNode;
  Frame: (p: { ctx: SlideCtx; title: string; badge?: string; index: number; children: ReactNode }) => ReactNode;
}

export function SLogo({ path, size, color }: { path?: string; size: number; color: string }) {
  return path ? <img src={fileUrl(path)} alt="" style={{ width: size, height: size, objectFit: 'contain' }} /> : <DefaultLogo size={size} color={color} />;
}

function Logos({ ctx, size, ring }: { ctx: SlideCtx; size: number; ring?: boolean }) {
  const h = ctx.settings.hospital;
  const wrap = (n: ReactNode) => (ring ? <div style={{ background: '#fff', borderRadius: 999, padding: 4, display: 'flex' }}>{n}</div> : n);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      {h.secondaryLogoPath && wrap(<SLogo path={h.secondaryLogoPath} size={size} color={ctx.C.p[700]} />)}
      {h.secondaryLogoPath && !ring && <div style={{ width: 2, height: size * 0.8, background: ctx.C.p[200] }} />}
      {wrap(<SLogo path={h.logoPath} size={size} color={ctx.C.p[700]} />)}
    </div>
  );
}

/**
 * ภาพพื้นหลังโปร่งใส (ภาพโรงพยาบาล) — ปก: เห็นชัดทางด้านขวาและจางไปทางข้อความ / สไลด์เนื้อหา: จางมาก
 */
function BgPhoto({ ctx, variant, fade = 'left' }: { ctx: SlideCtx; variant: 'cover' | 'content'; fade?: 'left' | 'none' }) {
  const s = ctx.settings.slides;
  if (!s.backgroundPath) return null;
  const op = variant === 'cover' ? s.backgroundOpacityCover : s.backgroundOpacityContent;
  return (
    <>
      <img src={fileUrl(s.backgroundPath)} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: op }} />
      {variant === 'cover' && fade === 'left' && (
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(255,255,255,.92) 0%, rgba(255,255,255,.75) 38%, rgba(255,255,255,0) 75%)' }} />
      )}
    </>
  );
}

function presenterLine(ctx: SlideCtx) {
  const s = ctx.settings.slides;
  const h = ctx.settings.hospital;
  return {
    left: `${h.director ? `${h.directorPosition || 'ผู้อำนวยการ'}: ${h.director} • ` : ''}${s.presentDate || thaiDate(new Date())}`,
    name: s.presenterName || h.coordinator,
    pos: s.presenterPosition || h.coordinatorPosition,
  };
}

function StatusPills({ ctx }: { ctx: SlideCtx }) {
  const s = ctx.summary;
  const pill = (bg: string, text: string) => (
    <div style={{ background: bg, color: '#fff', padding: '10px 24px', borderRadius: 8, fontSize: 30, fontWeight: 600 }}>{text}</div>
  );
  return (
    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
      {pill(s.level.passed ? s.level.color : '#dc2626', `${s.level.name} (${num(s.score)}/${num(s.fullScore)})`)}
      {pill(ctx.C.a[600], `ข้อจำเป็น ${num(s.essentialEarned)}/${num(s.essentialScore)}`)}
      {pill(ctx.C.p[500], `CTAM+ ${s.ctam.passed ? 'ผ่าน' : 'ไม่ผ่าน'} (${s.ctam.passedItems}/${s.ctam.totalItems})`)}
    </div>
  );
}

// ======================= Template 1: MOPH Wave =======================
const wave: SlideTemplate = {
  key: 'wave',
  name: 'MOPH Wave (คลื่นสีเขียว)',
  description: 'ปกพื้นสว่าง คลื่นโค้งด้านขวา หัวสไลด์แถบสีเข้ม',
  Cover: ({ ctx }) => {
    const { C } = ctx;
    const h = ctx.settings.hospital;
    const pl = presenterLine(ctx);
    return (
      <div className="slide" style={{ background: C.m[50] }}>
        <BgPhoto ctx={ctx} variant="cover" />
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 14, display: 'flex' }}>
          <div style={{ width: '34%', background: C.p[700] }} /><div style={{ width: '16%', background: C.m[500] }} /><div style={{ width: '10%', background: C.a[600] }} /><div style={{ flex: 1, background: C.p[700] }} />
        </div>
        <svg style={{ position: 'absolute', right: 0, top: 0 }} width={620} height={1080} viewBox="0 0 620 1080">
          <path d="M120 0 C 380 260, 160 640, 420 1080 L620 1080 L620 0Z" fill={C.m[200]} />
          <path d="M260 0 C 500 300, 300 700, 520 1080 L620 1080 L620 0Z" fill={C.m[500]} />
          <path d="M400 0 C 600 320, 420 760, 600 1080 L620 1080 L620 0Z" fill={C.p[500]} />
        </svg>
        <svg style={{ position: 'absolute', left: 50, top: 50 }} width={240} height={150}>
          {Array.from({ length: 24 }, (_, i) => <circle key={i} cx={(i % 8) * 30 + 6} cy={Math.floor(i / 8) * 30 + 6} r={3} fill={C.p[200]} />)}
        </svg>
        <div style={{ position: 'absolute', left: 105, top: 92, display: 'flex', alignItems: 'center', gap: 24 }}>
          <Logos ctx={ctx} size={96} />
          <div>
            <div style={{ fontSize: 30, fontWeight: 600, color: C.p[800] }}>{h.parentOrg} • {h.healthRegion}</div>
            <div style={{ fontSize: 24, color: '#475569' }}>{h.department} • รหัสหน่วยบริการ {h.code}</div>
          </div>
        </div>
        <div style={{ position: 'absolute', left: 105, top: 370, width: 1250 }}>
          <div style={{ display: 'inline-block', border: `2px solid ${C.p[700]}`, borderRadius: 8, padding: '6px 18px', fontSize: 26, fontWeight: 600, color: C.p[900] }}>
            การประเมินโรงพยาบาลอัจฉริยะ ประจำปีงบประมาณ พ.ศ. {h.fiscalYear}
          </div>
          <div style={{ marginTop: 22, fontSize: 96, fontWeight: 700, lineHeight: 1.18, color: C.p[800] }}>
            โรงพยาบาลอัจฉริยะ<br />{h.nameTh}
          </div>
          <div style={{ marginTop: 22, display: 'flex', gap: 12 }}>
            <div style={{ width: 150, height: 8, borderRadius: 8, background: C.p[700] }} /><div style={{ width: 90, height: 8, borderRadius: 8, background: C.a[500] }} /><div style={{ width: 55, height: 8, borderRadius: 8, background: C.a[600] }} />
          </div>
          <div style={{ marginTop: 26, fontSize: 36, color: '#334155' }}>{h.province} • {h.hospitalType}</div>
          <div style={{ marginTop: 30 }}><StatusPills ctx={ctx} /></div>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 96, background: C.p[800], color: '#fff', display: 'flex', alignItems: 'center', padding: '0 105px' }}>
          <div style={{ position: 'absolute', top: -6, left: 0, width: '39%', height: 6, background: C.a[600] }} />
          <div style={{ position: 'absolute', top: -6, left: '39%', right: 0, height: 6, background: C.p[500] }} />
          <div style={{ fontSize: 26, fontWeight: 600 }}>{pl.left}</div>
          <div style={{ marginLeft: 'auto', textAlign: 'right', lineHeight: 1.25 }}>
            <div style={{ fontSize: 26, fontWeight: 600 }}>{[pl.name, pl.pos].filter(Boolean).join(' - ')}</div>
            <div style={{ fontSize: 20, opacity: 0.8 }}>{h.department} {h.nameTh}</div>
          </div>
        </div>
      </div>
    );
  },
  Frame: ({ ctx, title, badge, index, children }) => {
    const { C } = ctx;
    const h = ctx.settings.hospital;
    return (
      <div className="slide" style={{ background: '#ffffff' }}>
        <BgPhoto ctx={ctx} variant="content" />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 128, background: C.p[800], display: 'flex', alignItems: 'center', gap: 24, padding: '0 70px', color: '#fff' }}>
          <Logos ctx={ctx} size={78} ring />
          <div style={{ fontSize: 46, fontWeight: 600, lineHeight: 1.15, flex: 1 }}>{title}</div>
          <div style={{ alignSelf: 'stretch', display: 'flex', alignItems: 'center', background: C.p[900], margin: '0 -70px 0 0', padding: '0 60px', fontSize: 24, fontWeight: 600, clipPath: 'polygon(40px 0, 100% 0, 100% 100%, 0 100%)' }}>
            {badge ?? `${h.shortName || h.nameTh} • สไลด์ ${index + 1}`}
          </div>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 128, height: 8, display: 'flex' }}>
          <div style={{ width: `${Math.max(4, ((index + 1) / ctx.total) * 100)}%`, background: C.a[500] }} /><div style={{ flex: 1, background: C.m[300] }} />
        </div>
        <div style={{ position: 'absolute', left: 80, right: 80, top: 172, bottom: 104 }}>{children}</div>
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 72, background: C.m[50], borderTop: `3px solid ${C.m[300]}`, display: 'flex', alignItems: 'center', padding: '0 80px', fontSize: 24, color: C.p[900] }}>
          <span style={{ fontWeight: 600 }}>{fillTemplate(ctx.settings.slides.footerText, h)}</span>
          <span style={{ marginLeft: 'auto', fontWeight: 600 }}>หน้า {index + 1} / {ctx.total}</span>
        </div>
      </div>
    );
  },
};

// ======================= Template 2: Clean Split =======================
const split: SlideTemplate = {
  key: 'split',
  name: 'Clean Split (แบ่งสองฝั่ง)',
  description: 'ปกแบ่งครึ่งสีเข้ม/ขาว หัวสไลด์มินิมอลมีแถบสีด้านซ้าย',
  Cover: ({ ctx }) => {
    const { C } = ctx;
    const h = ctx.settings.hospital;
    const pl = presenterLine(ctx);
    return (
      <div className="slide" style={{ background: '#fff' }}>
        <div style={{ position: 'absolute', left: 720, top: 0, right: 0, bottom: 0, overflow: 'hidden' }}>
          <BgPhoto ctx={ctx} variant="cover" />
          {ctx.settings.slides.backgroundPath && <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(255,255,255,.55), rgba(255,255,255,.85))' }} />}
        </div>
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 720, background: `linear-gradient(160deg, ${C.p[700]}, ${C.p[900]})` }} />
        <svg style={{ position: 'absolute', left: 0, top: 0 }} width={720} height={1080}>
          <circle cx={620} cy={140} r={260} fill={C.p[600]} opacity={0.35} />
          <circle cx={90} cy={980} r={300} fill={C.m[500]} opacity={0.18} />
        </svg>
        <div style={{ position: 'absolute', left: 90, top: 120, color: '#fff' }}>
          <div style={{ background: '#fff', borderRadius: 999, padding: 10, display: 'inline-flex' }}><SLogo path={h.logoPath} size={220} color={C.p[700]} /></div>
          <div style={{ marginTop: 50, fontSize: 40, fontWeight: 600 }}>{h.nameTh}</div>
          <div style={{ fontSize: 26, opacity: 0.85 }}>{h.nameEn}</div>
          <div style={{ marginTop: 26, fontSize: 24, opacity: 0.85, lineHeight: 1.5 }}>รหัสหน่วยบริการ {h.code}<br />{h.hospitalType}<br />{h.province} • {h.healthRegion}</div>
        </div>
        <div style={{ position: 'absolute', left: 820, right: 110, top: 250 }}>
          <div style={{ fontSize: 30, fontWeight: 600, color: C.a[600], letterSpacing: 1 }}>SMART HOSPITAL ASSESSMENT {h.fiscalYear}</div>
          <div style={{ marginTop: 18, fontSize: 84, fontWeight: 700, lineHeight: 1.18, color: C.p[900] }}>รายงานผลการประเมิน<br />โรงพยาบาลอัจฉริยะ</div>
          <div style={{ marginTop: 18, width: 160, height: 10, borderRadius: 8, background: C.a[500] }} />
          <div style={{ marginTop: 28, fontSize: 32, color: '#334155' }}>ปีงบประมาณ พ.ศ. {h.fiscalYear} • {h.parentOrg}</div>
          <div style={{ marginTop: 40 }}><StatusPills ctx={ctx} /></div>
          <div style={{ marginTop: 80, fontSize: 26, color: '#475569', lineHeight: 1.5 }}>
            <div><b style={{ color: C.p[800] }}>ผู้นำเสนอ:</b> {[pl.name, pl.pos].filter(Boolean).join(' — ') || '-'}</div>
            <div>{pl.left}</div>
          </div>
        </div>
      </div>
    );
  },
  Frame: ({ ctx, title, badge, index, children }) => {
    const { C } = ctx;
    const h = ctx.settings.hospital;
    return (
      <div className="slide" style={{ background: '#f8fafc' }}>
        <BgPhoto ctx={ctx} variant="content" />
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 22, background: C.p[700] }} />
        <div style={{ position: 'absolute', left: 80, right: 80, top: 46, display: 'flex', alignItems: 'center', gap: 26 }}>
          <div style={{ width: 10, height: 74, borderRadius: 6, background: C.a[500] }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 22, fontWeight: 600, color: C.a[700] }}>{badge ?? `${h.nameTh} • Smart Hospital ${h.fiscalYear}`}</div>
            <div style={{ fontSize: 48, fontWeight: 700, color: C.p[900], lineHeight: 1.15 }}>{title}</div>
          </div>
          <SLogo path={h.logoPath} size={86} color={C.p[700]} />
        </div>
        <div style={{ position: 'absolute', left: 80, right: 80, top: 172, bottom: 104 }}>{children}</div>
        <div style={{ position: 'absolute', left: 80, right: 80, bottom: 30, borderTop: '2px solid #e2e8f0', paddingTop: 14, display: 'flex', fontSize: 22, color: '#64748b' }}>
          <span>{fillTemplate(ctx.settings.slides.footerText, h)}</span>
          <span style={{ marginLeft: 'auto', fontWeight: 700, color: C.p[800] }}>{String(index + 1).padStart(2, '0')} / {String(ctx.total).padStart(2, '0')}</span>
        </div>
      </div>
    );
  },
};

export const SLIDE_TEMPLATES: SlideTemplate[] = [wave, split];
export const getSlideTemplate = (key: string) => SLIDE_TEMPLATES.find((t) => t.key === key) ?? wave;
