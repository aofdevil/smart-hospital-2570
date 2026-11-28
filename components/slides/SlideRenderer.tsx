/* eslint-disable @next/next/no-img-element */
/**
 * เนื้อหาสไลด์แต่ละประเภท (ใช้ร่วมกันทุก template) — ขนาดพื้นที่เนื้อหา 1760 × 804 px
 */
import type { ReactNode } from 'react';
import { DonutSvg, GroupedBarsSvg, HBar } from '@/components/charts/svg';
import { STATUS_HEX } from '@/components/ui/badges';
import { num } from '@/lib/format';
import { STATUS_LABEL, STATUS_ORDER } from '@/lib/types';
import type { SlideSpec } from '@/components/slides/deck';
import type { SlideCtx, SlideTemplate } from '@/components/slides/templates';

const card = (extra: React.CSSProperties = {}): React.CSSProperties => ({
  background: '#fff', border: '2px solid #e2e8f0', borderRadius: 18, padding: 28, boxShadow: '0 6px 24px -12px rgba(15,23,42,.18)', ...extra,
});

export function SlideRenderer({ slide, ctx, template, index }: { slide: SlideSpec; ctx: SlideCtx; template: SlideTemplate; index: number }) {
  if (slide.type === 'cover') return <template.Cover ctx={ctx} />;
  const badge = 'pillarCode' in slide ? `ด้านที่ ${slide.pillarCode} • สไลด์ ${index + 1}` : undefined;
  let title = slide.title;
  let body: ReactNode = null;
  const { C, summary: s } = ctx;
  const fy = ctx.settings.hospital.fiscalYear;

  switch (slide.type) {
    case 'overview': {
      title = `สรุปผลการประเมินโรงพยาบาลอัจฉริยะ 5 ด้าน ปีงบประมาณ ${fy}`;
      const data = s.pillars.map((p) => ({ label: `ด้านที่ ${p.pillar.code}`, full: p.fullScore, score: p.score, essential: p.essentialScore, earned: p.essentialEarned }));
      body = (
        <div style={{ display: 'flex', gap: 36, height: '100%' }}>
          <div style={card({ flex: 1, padding: '24px 20px 10px' })}>
            <GroupedBarsSvg
              width={1080}
              height={760}
              fontSize={24}
              data={data}
              series={[
                { key: 'full', label: 'คะแนนเต็ม', color: C.m[500] },
                { key: 'score', label: 'คะแนนที่ได้', color: C.p[700] },
                { key: 'essential', label: 'คะแนนจำเป็น', color: C.a[300] },
                { key: 'earned', label: 'ผ่านจำเป็น', color: C.a[600] },
              ]}
            />
          </div>
          <div style={{ width: 600, display: 'flex', flexDirection: 'column', gap: 22 }}>
            <div style={card({ borderColor: s.level.passed ? s.level.color : '#fca5a5', background: s.level.passed ? '#fff' : '#fef2f2' })}>
              <div style={{ fontSize: 24, color: '#64748b' }}>ระดับการรับรองปัจจุบัน</div>
              <div style={{ fontSize: 54, fontWeight: 700, color: s.level.passed ? s.level.color : '#dc2626' }}>{s.level.name}</div>
              {s.level.next && <div style={{ fontSize: 22, color: '#475569' }}>เป้าหมาย{s.level.next.name}: {s.level.next.missing.join(' • ') || 'พร้อมยื่น'}</div>}
            </div>
            <div style={card({ background: C.m[50], borderColor: C.m[300] })}>
              <div style={{ fontSize: 24, color: '#475569' }}>คะแนนรวมจริง 5 ด้าน</div>
              <div style={{ fontSize: 64, fontWeight: 700, color: C.p[800] }}>{num(s.score)} <span style={{ fontSize: 30, color: '#64748b', fontWeight: 400 }}>/ {num(s.fullScore)}</span></div>
            </div>
            <div style={card({ background: C.a[50], borderColor: C.a[200] })}>
              <div style={{ fontSize: 24, color: C.a[700] }}>เกณฑ์จำเป็น ({s.essentialPassed}/{s.essentialCount} ข้อ)</div>
              <div style={{ fontSize: 64, fontWeight: 700, color: C.a[600] }}>{num(s.essentialEarned)} <span style={{ fontSize: 30, color: '#64748b', fontWeight: 400 }}>/ {num(s.essentialScore)}</span></div>
            </div>
            <div style={card({ background: C.m[50], borderColor: C.m[300], flex: 1 })}>
              <div style={{ fontSize: 24, color: C.p[700] }}>AI Maturity & CTAM+</div>
              <div style={{ fontSize: 34, fontWeight: 700, color: C.p[900] }}>{s.ai.band} • CTAM+ {s.ctam.passed ? 'ผ่าน' : 'ไม่ผ่าน'} ({s.ctam.passedItems}/{s.ctam.totalItems})</div>
            </div>
          </div>
        </div>
      );
      break;
    }
    case 'matrix': {
      const cols = ['ด้านการประเมิน', 'ข้อ', 'ผ่าน', 'ไม่ผ่าน', 'กำลังทำ', 'รอตรวจ', 'ยังไม่เริ่ม', 'สัดส่วนสถานะ', 'คะแนน', 'จำเป็น'];
      const widths = ['26%', '5%', '6%', '6%', '6%', '6%', '7%', '20%', '9%', '9%'];
      body = (
        <div style={card({ padding: 0, overflow: 'hidden' })}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 26, tableLayout: 'fixed' }}>
            <colgroup>{widths.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
            <thead>
              <tr style={{ background: C.p[800], color: '#fff' }}>{cols.map((c, i) => <th key={c} style={{ padding: '20px 16px', textAlign: i === 0 ? 'left' : 'center', fontWeight: 600 }}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {s.pillars.map((p, ri) => (
                <tr key={p.pillar.code} style={{ background: ri % 2 ? '#f8fafc' : '#fff', borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '18px 16px', fontWeight: 600, color: C.p[900] }}>ด้านที่ {p.pillar.code}: {p.pillar.name}</td>
                  <td style={{ textAlign: 'center' }}>{p.count}</td>
                  <td style={{ textAlign: 'center', color: STATUS_HEX.passed, fontWeight: 700 }}>{p.status.passed}</td>
                  <td style={{ textAlign: 'center', color: STATUS_HEX.failed, fontWeight: 700 }}>{p.status.failed}</td>
                  <td style={{ textAlign: 'center' }}>{p.status.in_progress}</td>
                  <td style={{ textAlign: 'center' }}>{p.status.pending_review}</td>
                  <td style={{ textAlign: 'center', color: '#94a3b8' }}>{p.status.not_started}</td>
                  <td style={{ padding: '0 16px' }}>
                    <div style={{ display: 'flex', height: 22, borderRadius: 12, overflow: 'hidden', background: '#eef2f7' }}>
                      {STATUS_ORDER.map((k) => <div key={k} style={{ width: `${(p.status[k] / Math.max(1, p.count)) * 100}%`, background: STATUS_HEX[k] }} />)}
                    </div>
                    <div style={{ fontSize: 18, color: '#64748b', marginTop: 4 }}>ผ่าน {p.passPercent}%</div>
                  </td>
                  <td style={{ textAlign: 'center', fontWeight: 700, color: C.p[700] }}>{num(p.score)}<span style={{ fontSize: 18, color: '#94a3b8' }}>/{num(p.fullScore)}</span></td>
                  <td style={{ textAlign: 'center', fontWeight: 700, color: C.a[600] }}>{num(p.essentialEarned)}<span style={{ fontSize: 18, color: '#94a3b8' }}>/{num(p.essentialScore)}</span></td>
                </tr>
              ))}
              <tr style={{ background: C.p[50], fontWeight: 700 }}>
                <td style={{ padding: '18px 16px', color: C.p[900] }}>รวมทั้ง 5 ด้าน</td>
                <td style={{ textAlign: 'center' }}>{s.count}</td>
                <td style={{ textAlign: 'center', color: STATUS_HEX.passed }}>{s.status.passed}</td>
                <td style={{ textAlign: 'center', color: STATUS_HEX.failed }}>{s.status.failed}</td>
                <td style={{ textAlign: 'center' }}>{s.status.in_progress}</td>
                <td style={{ textAlign: 'center' }}>{s.status.pending_review}</td>
                <td style={{ textAlign: 'center' }}>{s.status.not_started}</td>
                <td style={{ padding: '0 16px', color: C.p[800] }}>ผ่านรวม {s.passPercent}%</td>
                <td style={{ textAlign: 'center', color: C.p[700] }}>{num(s.score)}</td>
                <td style={{ textAlign: 'center', color: C.a[600] }}>{num(s.essentialEarned)}</td>
              </tr>
            </tbody>
          </table>
          <div style={{ display: 'flex', gap: 28, padding: '18px 24px', fontSize: 22, color: '#475569' }}>
            {STATUS_ORDER.map((k) => <span key={k} style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ width: 18, height: 18, borderRadius: 4, background: STATUS_HEX[k] }} />{STATUS_LABEL[k]}</span>)}
          </div>
        </div>
      );
      break;
    }
    case 'pillar': {
      const ps = slide.ps;
      title = `ด้านที่ ${ps.pillar.code}: ${ps.pillar.name}`;
      const strengths = ps.groups.filter((g) => g.passed > 0).sort((a, b) => b.score / Math.max(1, b.fullScore) - a.score / Math.max(1, a.fullScore)).slice(0, 4);
      const urgent = ps.essentialPending.slice(0, 4);
      body = (
        <div style={{ display: 'flex', gap: 32, height: '100%' }}>
          <div style={card({ width: 480, display: 'flex', flexDirection: 'column', alignItems: 'center' })}>
            <div style={{ fontSize: 28, fontWeight: 600, color: C.p[900], alignSelf: 'flex-start' }}>สถานะรายข้อ ({ps.count} ข้อ)</div>
            <div style={{ marginTop: 16 }}>
              <DonutSvg size={360} thickness={58} parts={STATUS_ORDER.map((k) => ({ value: ps.status[k], color: STATUS_HEX[k] }))} centerTop={`${Math.round(ps.passPercent)}%`} centerBottom="ผ่านเกณฑ์" />
            </div>
            <div style={{ marginTop: 18, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 26px', fontSize: 22, width: '100%' }}>
              {STATUS_ORDER.map((k) => (
                <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ width: 18, height: 18, borderRadius: 4, background: STATUS_HEX[k] }} />{STATUS_LABEL[k]} <b style={{ marginLeft: 'auto' }}>{ps.status[k]}</b>
                </div>
              ))}
            </div>
          </div>
          <div style={{ width: 520, display: 'grid', gridTemplateRows: 'repeat(4, 1fr)', gap: 20 }}>
            {[
              { l: 'คะแนนที่ได้', v: `${num(ps.score)}`, t: `/ ${num(ps.fullScore)}`, c: C.p[800], pct: ps.scorePercent, bar: C.p[600] },
              { l: `คะแนนจำเป็น (ผ่าน ${ps.essentialPassed}/${ps.essentialCount} ข้อ)`, v: `${num(ps.essentialEarned)}`, t: `/ ${num(ps.essentialScore)}`, c: C.a[600], pct: ps.essentialScore ? (ps.essentialEarned / ps.essentialScore) * 100 : 100, bar: C.a[500] },
              { l: 'ข้อที่ยังไม่ผ่าน', v: `${ps.count - ps.status.passed}`, t: `ข้อ (จำเป็นค้าง ${ps.essentialPending.length})`, c: '#dc2626', pct: 100 - ps.passPercent, bar: '#f87171' },
              { l: 'ภาพหลักฐาน', v: `${ps.evidenceCount}`, t: `ไฟล์ • ${ps.withEvidence}/${ps.count} ข้อ`, c: C.p[700], pct: (ps.withEvidence / Math.max(1, ps.count)) * 100, bar: C.m[500] },
            ].map((x) => (
              <div key={x.l} style={card({ padding: '18px 26px' })}>
                <div style={{ fontSize: 22, color: '#64748b' }}>{x.l}</div>
                <div style={{ fontSize: 50, fontWeight: 700, color: x.c, lineHeight: 1.15 }}>{x.v} <span style={{ fontSize: 24, color: '#64748b', fontWeight: 400 }}>{x.t}</span></div>
                <div style={{ marginTop: 8 }}><HBar value={x.pct} max={100} color={x.bar} height={12} /></div>
              </div>
            ))}
          </div>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={card({ flex: 1, background: '#f0fdf4', borderColor: '#bbf7d0' })}>
              <div style={{ fontSize: 28, fontWeight: 700, color: '#047857' }}>✔ จุดเด่น (หมวดที่ทำได้ดี)</div>
              {strengths.length === 0 && <div style={{ fontSize: 22, color: '#64748b', marginTop: 10 }}>ยังไม่มีหมวดที่ผ่านเกณฑ์</div>}
              {strengths.map((g) => (
                <div key={g.code} style={{ marginTop: 12, fontSize: 22 }}>
                  <div style={{ display: 'flex', gap: 10 }}><b style={{ color: '#065f46' }}>{g.code}</b><span style={{ flex: 1, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{g.name}</span><b>{num(g.score)}/{num(g.fullScore)}</b></div>
                </div>
              ))}
            </div>
            <div style={card({ flex: 1, background: '#fff7ed', borderColor: '#fed7aa' })}>
              <div style={{ fontSize: 28, fontWeight: 700, color: '#c2410c' }}>⚠ เร่งดำเนินการ (ข้อจำเป็นที่ยังไม่ผ่าน)</div>
              {urgent.length === 0 && <div style={{ fontSize: 22, color: '#047857', marginTop: 10 }}>ผ่านข้อจำเป็นครบทุกข้อแล้ว 🎉</div>}
              {urgent.map((c) => (
                <div key={c.id} style={{ marginTop: 12, fontSize: 22, display: 'flex', gap: 10 }}>
                  <b style={{ color: '#9a3412', width: 90, flexShrink: 0 }}>{c.code}</b>
                  <span style={{ flex: 1, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{c.title}</span>
                </div>
              ))}
              {ps.essentialPending.length > 4 && <div style={{ marginTop: 10, fontSize: 20, color: '#9a3412' }}>และอีก {ps.essentialPending.length - 4} ข้อ</div>}
            </div>
          </div>
        </div>
      );
      break;
    }
    case 'pillar-groups': {
      body = (
        <div style={card({ height: '100%', padding: '26px 36px' })}>
          <div style={{ display: 'flex', fontSize: 22, color: '#64748b', marginBottom: 10 }}>
            <span style={{ width: 760 }}>หมวด</span><span style={{ flex: 1 }}>คะแนนที่ได้ / คะแนนเต็ม</span><span style={{ width: 200, textAlign: 'right' }}>จำเป็น</span><span style={{ width: 130, textAlign: 'right' }}>ผ่าน</span>
          </div>
          {slide.groups.map((g) => (
            <div key={g.code} style={{ display: 'flex', alignItems: 'center', gap: 18, padding: '11px 0', borderTop: '1px solid #eef2f7', fontSize: 24 }}>
              <span style={{ width: 742, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}><b style={{ color: C.p[800] }}>{g.code}</b> {g.name}</span>
              <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 14 }}>
                <HBar value={g.score} max={g.fullScore} color={C.p[600]} height={18} />
                <b style={{ width: 120, textAlign: 'right', color: C.p[800] }}>{num(g.score)}/{num(g.fullScore)}</b>
              </div>
              <span style={{ width: 200, textAlign: 'right', color: g.essentialScore ? (g.essentialEarned >= g.essentialScore ? '#047857' : C.a[600]) : '#94a3b8', fontWeight: 600 }}>
                {g.essentialScore ? `${num(g.essentialEarned)}/${num(g.essentialScore)}` : '—'}
              </span>
              <span style={{ width: 130, textAlign: 'right' }}>{g.passed}/{g.count} ข้อ</span>
            </div>
          ))}
        </div>
      );
      break;
    }
    case 'pillar-failed': {
      const rows = slide.items;
      const rh = Math.min(96, Math.floor(700 / Math.max(rows.length, 1)));
      body = (
        <div style={card({ padding: 0, overflow: 'hidden', height: '100%', position: 'relative' })}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 24, tableLayout: 'fixed' }}>
            <colgroup><col style={{ width: '9%' }} /><col style={{ width: '49%' }} /><col style={{ width: '11%' }} /><col style={{ width: '10%' }} /><col style={{ width: '10%' }} /><col style={{ width: '11%' }} /></colgroup>
            <thead><tr style={{ background: C.p[800], color: '#fff' }}>{['ข้อ', 'ประเด็นที่ยังไม่ผ่าน', 'ประเภท', 'คะแนน', 'สถานะ', 'ภาพหลักฐาน'].map((h, i) => <th key={h} style={{ padding: '18px 16px', textAlign: i < 2 ? 'left' : 'center', fontWeight: 600 }}>{h}</th>)}</tr></thead>
            <tbody>
              {rows.map((c, i) => (
                <tr key={c.id} style={{ height: rh, background: i % 2 ? '#f8fafc' : '#fff', borderBottom: '1px solid #e2e8f0' }}>
                  <td style={{ padding: '0 16px', fontWeight: 700, color: C.p[800] }}>{c.code}</td>
                  <td style={{ padding: '6px 16px' }}>
                    <div style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: 1.3 }}>{c.title}</div>
                    {c.assessment.responsible && <div style={{ fontSize: 18, color: '#64748b' }}>ผู้รับผิดชอบ: {c.assessment.responsible}</div>}
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    {c.essentialScore > 0 ? <span style={{ background: C.a[50], color: C.a[700], border: `1px solid ${C.a[200]}`, borderRadius: 8, padding: '2px 12px', fontWeight: 600 }}>จำเป็น</span> : <span style={{ color: '#94a3b8' }}>ข้อเสริม</span>}
                  </td>
                  <td style={{ textAlign: 'center', fontWeight: 700 }}>{num(c.assessment.score)}<span style={{ color: '#94a3b8', fontWeight: 400 }}>/{num(c.fullScore)}</span></td>
                  <td style={{ textAlign: 'center' }}><span style={{ color: STATUS_HEX[c.assessment.status], fontWeight: 700 }}>{STATUS_LABEL[c.assessment.status]}</span></td>
                  <td style={{ textAlign: 'center', color: c.evidence.length ? C.p[700] : '#94a3b8' }}>{c.evidence.length} ภาพ</td>
                </tr>
              ))}
            </tbody>
          </table>
          {slide.parts > 1 && <div style={{ position: 'absolute', right: 24, bottom: 16, fontSize: 20, color: '#64748b' }}>ส่วนที่ {slide.part}/{slide.parts}</div>}
        </div>
      );
      break;
    }
    case 'pillar-evidence': {
      const n = slide.items.length;
      const per = ctx.settings.slides.evidencePerSlide;
      const cols = per === 6 ? 3 : 2;
      const rowsN = per === 2 ? 1 : 2;
      body = (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rowsN}, 1fr)`, gap: 26, height: '100%' }}>
          {slide.items.map(({ c, e }) => (
            <div key={e.id} style={card({ padding: 14, display: 'flex', flexDirection: 'column', minHeight: 0, borderColor: e.isHighlight ? C.a[300] : '#e2e8f0' })}>
              <div style={{ flex: 1, minHeight: 0, background: '#f1f5f9', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                <img src={e.url} alt="" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
              </div>
              <div style={{ paddingTop: 10, fontSize: 22, lineHeight: 1.3 }}>
                <div style={{ overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}><b style={{ color: C.p[800] }}>ข้อ {c.code}</b> • {e.title || c.title}</div>
                {e.caption && <div style={{ fontSize: 19, color: '#64748b', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{e.caption}</div>}
              </div>
            </div>
          ))}
          {n === 0 && <div style={{ fontSize: 28, color: '#94a3b8' }}>ยังไม่มีภาพหลักฐาน</div>}
        </div>
      );
      break;
    }
    case 'closing': {
      title = 'สรุปผลและแผนการดำเนินงานต่อ';
      const pending = s.pillars.flatMap((p) => p.essentialPending).sort((a, b) => b.essentialScore - a.essentialScore).slice(0, 7);
      body = (
        <div style={{ display: 'flex', gap: 32, height: '100%' }}>
          <div style={card({ width: 560, background: C.p[800], color: '#fff', borderColor: C.p[800] })}>
            <div style={{ fontSize: 26, opacity: 0.85 }}>ผลการประเมินปัจจุบัน</div>
            <div style={{ fontSize: 60, fontWeight: 700, lineHeight: 1.2 }}>{s.level.name}</div>
            <div style={{ marginTop: 18, fontSize: 28 }}>คะแนนรวม <b>{num(s.score)}</b> / {num(s.fullScore)}</div>
            <div style={{ fontSize: 28 }}>คะแนนจำเป็น <b>{num(s.essentialEarned)}</b> / {num(s.essentialScore)}</div>
            <div style={{ fontSize: 28 }}>ผ่าน <b>{s.status.passed}</b> / {s.count} ข้อ ({s.passPercent}%)</div>
            {s.level.next && (
              <div style={{ marginTop: 26, background: 'rgba(255,255,255,.12)', borderRadius: 14, padding: 20, fontSize: 24 }}>
                <div style={{ fontWeight: 700 }}>เป้าหมาย: {s.level.next.name}</div>
                {s.level.next.missing.map((m) => <div key={m}>• {m}</div>)}
              </div>
            )}
          </div>
          <div style={card({ width: 520 })}>
            <div style={{ fontSize: 28, fontWeight: 700, color: C.p[900] }}>ข้อจำเป็นคงค้างรายด้าน</div>
            {s.pillars.filter((p) => p.essentialScore > 0).map((p) => (
              <div key={p.pillar.code} style={{ marginTop: 22 }}>
                <div style={{ display: 'flex', fontSize: 22 }}><span>ด้านที่ {p.pillar.code}</span><b style={{ marginLeft: 'auto', color: p.essentialPending.length ? C.a[700] : '#047857' }}>{p.essentialPending.length ? `ค้าง ${p.essentialPending.length} ข้อ` : 'ครบ ✓'}</b></div>
                <div style={{ marginTop: 6 }}><HBar value={p.essentialEarned} max={p.essentialScore} color={C.a[500]} height={16} /></div>
              </div>
            ))}
          </div>
          <div style={card({ flex: 1 })}>
            <div style={{ fontSize: 28, fontWeight: 700, color: C.p[900] }}>แผนเร่งด่วนลำดับถัดไป</div>
            {pending.length === 0 && <div style={{ marginTop: 16, fontSize: 24, color: '#047857' }}>ผ่านข้อจำเป็นครบทุกข้อแล้ว — มุ่งเพิ่มคะแนนข้อเสริมและ AI Maturity</div>}
            {pending.map((c, i) => (
              <div key={c.id} style={{ marginTop: 16, display: 'flex', gap: 14, fontSize: 22 }}>
                <span style={{ width: 38, height: 38, borderRadius: 999, background: C.a[500], color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, flexShrink: 0 }}>{i + 1}</span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}><b style={{ color: C.p[800] }}>{c.code}</b> {c.title}</div>
                  <div style={{ fontSize: 18, color: '#64748b' }}>จำเป็น {num(c.essentialScore)} คะแนน{c.assessment.responsible ? ` • ${c.assessment.responsible}` : ''}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
      break;
    }
  }

  return (
    <template.Frame ctx={ctx} title={title} badge={badge} index={index}>
      {body}
    </template.Frame>
  );
}
