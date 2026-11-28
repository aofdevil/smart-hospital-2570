'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Expand, FileDown, Presentation, ImagePlus, Image as ImageIcon, X, Settings2 } from 'lucide-react';
import { summarize } from '@/lib/scoring';
import { buildDeck, type SlideSpec } from '@/components/slides/deck';
import { SlideRenderer } from '@/components/slides/SlideRenderer';
import { SLIDE_TEMPLATES, getSlideTemplate, type SlideCtx } from '@/components/slides/templates';
import { effectiveSlideColors, type AppSettings } from '@/lib/settings-schema';
import { buildPalette } from '@/lib/theme';
import { exportPdf, exportPng, exportPptx } from '@/lib/client/exporter';
import { alertError, progress, toast } from '@/lib/client/swal';
import { cn } from '@/lib/format';
import type { CriterionFull, Pillar } from '@/lib/types';

/** แสดงสไลด์ 1920×1080 ย่อ/ขยายให้พอดีกับกล่อง */
function Fit({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setScale(Math.min(r.width / 1920, r.height ? r.height / 1080 : Infinity));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className={cn('relative w-full', className)} style={{ aspectRatio: '16 / 9' }}>
      <div style={{ position: 'absolute', left: '50%', top: '50%', width: 1920, height: 1080, transform: `translate(-50%, -50%) scale(${scale})` }}>{children}</div>
    </div>
  );
}

export function SlideStudio({ settings, pillars, criteria }: { settings: AppSettings; pillars: Pillar[]; criteria: CriterionFull[] }) {
  const summary = useMemo(() => summarize(pillars, criteria, settings.certification), [pillars, criteria, settings.certification]);
  const [templateKey, setTemplateKey] = useState(settings.slides.template);
  const [filter, setFilter] = useState('all');
  const [idx, setIdx] = useState(0);
  const [present, setPresent] = useState(false);
  const [exporting, setExporting] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const exportJob = useRef<((nodes: HTMLElement[]) => Promise<void>) | null>(null);

  const fullDeck = useMemo(() => buildDeck(summary, criteria, settings.slides), [summary, criteria, settings.slides]);
  const deck: SlideSpec[] = useMemo(() => {
    if (filter === 'all') return fullDeck;
    if (filter === 'overview') return fullDeck.filter((s) => !('pillarCode' in s));
    return fullDeck.filter((s) => s.type === 'cover' || ('pillarCode' in s && s.pillarCode === filter));
  }, [fullDeck, filter]);
  useEffect(() => setIdx((i) => Math.min(i, deck.length - 1)), [deck.length]);

  const template = getSlideTemplate(templateKey);
  const colors = effectiveSlideColors(settings);
  const ctx: SlideCtx = useMemo(
    () => ({ settings, summary, C: { p: buildPalette(colors.primary), a: buildPalette(colors.accent), m: buildPalette(colors.mint) }, total: deck.length }),
    [settings, summary, colors.primary, colors.accent, colors.mint, deck.length],
  );

  const go = useCallback((d: number) => setIdx((i) => Math.max(0, Math.min(deck.length - 1, i + d))), [deck.length]);

  // ===== Export: render ทุกสไลด์ขนาดจริงนอกจอ แล้วแปลงเป็นภาพ =====
  const runExport = (job: (nodes: HTMLElement[]) => Promise<void>) => {
    exportJob.current = job;
    setExporting(true);
  };
  useEffect(() => {
    if (!exporting || !exportRef.current) return;
    const t = setTimeout(async () => {
      const nodes = Array.from(exportRef.current!.querySelectorAll<HTMLElement>('.slide'));
      try {
        await exportJob.current?.(nodes);
      } finally {
        setExporting(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [exporting]);

  const baseName = `${settings.hospital.code}-SmartHospital${settings.hospital.fiscalYear}-slides${filter === 'all' ? '' : filter === 'overview' ? '-overview' : `-ด้าน${filter}`}`;

  const toPdf = () =>
    runExport(async (nodes) => {
      const p = progress('กำลังสร้าง PDF 16:9', `${nodes.length} สไลด์`);
      try {
        await exportPdf(nodes, { kind: 'slide', filename: `${baseName}.pdf`, onProgress: (d, t) => p.update((d / t) * 100, `สไลด์ ${d} / ${t}`) });
        p.close();
        toast('ส่งออก PDF 16:9 สำเร็จ');
      } catch (e) {
        p.close();
        alertError(e, 'ส่งออกไม่สำเร็จ');
      }
    });

  const toPptx = () =>
    runExport(async (nodes) => {
      const p = progress('กำลังสร้าง PowerPoint (.pptx)', `${nodes.length} สไลด์`);
      try {
        await exportPptx(nodes, { filename: `${baseName}.pptx`, title: `Smart Hospital ${settings.hospital.nameTh}`, onProgress: (d, t) => p.update((d / t) * 100, `สไลด์ ${d} / ${t}`) });
        p.close();
        toast('ส่งออก PPTX สำเร็จ');
      } catch (e) {
        p.close();
        alertError(e, 'ส่งออกไม่สำเร็จ');
      }
    });

  const toPng = async () => {
    const node = document.querySelector<HTMLElement>('[data-current-slide] .slide');
    if (!node) return;
    try {
      await exportPng(node, `${baseName}-${idx + 1}.png`);
    } catch (e) {
      alertError(e);
    }
  };

  const cur = deck[idx];

  return (
    <div className="space-y-5">
      <section className="card card-pad">
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-[260px] flex-1">
            <h1 className="flex items-center gap-2 text-2xl font-semibold text-primary-900"><Presentation /> ระบบสร้างสไลด์นำเสนอ 16:9 อัตโนมัติ (Auto Slide Generator)</h1>
            <p className="mt-1 text-sm text-slate-500">
              สร้างจากข้อมูลจริงทั้งหมด <b>{fullDeck.length} สไลด์</b> — ภาพรวม + ชุดสไลด์แยกแต่ละด้าน (สรุป • คะแนนรายหมวด • ข้อที่ยังไม่ผ่าน • ภาพหลักฐาน) สไลด์ภาพหลักฐานเพิ่มอัตโนมัติเมื่ออัปโหลดรูป
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <select className="input w-auto" value={filter} onChange={(e) => { setFilter(e.target.value); setIdx(0); }}>
            <option value="all">ทุกด้าน ({fullDeck.length} สไลด์)</option>
            <option value="overview">เฉพาะภาพรวม</option>
            {pillars.map((p) => <option key={p.code} value={p.code}>ชุดสไลด์ด้านที่ {p.code}: {p.name}</option>)}
          </select>
          <select className="input w-auto" value={templateKey} onChange={(e) => setTemplateKey(e.target.value)}>
            {SLIDE_TEMPLATES.map((t) => <option key={t.key} value={t.key}>รูปแบบ: {t.name}</option>)}
          </select>
          <Link href="/criteria" className="btn-outline"><ImagePlus size={17} /> แนบภาพลงสไลด์</Link>
          <Link href="/settings?tab=slides" className="btn-outline"><Settings2 size={17} /> ตั้งค่าสไลด์</Link>
          <div className="ml-auto flex flex-wrap gap-2">
            <button className="btn-mint" onClick={() => setPresent(true)}><Expand size={17} /> โหมดนำเสนอเต็มจอ</button>
            <button className="btn-outline" onClick={toPng}><ImageIcon size={17} /> PNG</button>
            <button className="btn-outline" onClick={toPptx}><FileDown size={17} /> PPTX</button>
            <button className="btn-primary" onClick={toPdf}><FileDown size={17} /> ส่งออก PDF 16:9</button>
          </div>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[340px_1fr]">
        <aside className="card thin-scroll max-h-[calc(100vh-260px)] overflow-y-auto p-3">
          <div className="px-2 py-2 text-sm font-semibold text-slate-700">ลำดับสไลด์ ({deck.length} หน้า)</div>
          <ol className="space-y-1.5">
            {deck.map((s, i) => (
              <li key={s.id}>
                <button onClick={() => setIdx(i)} className={cn('flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-sm transition',
                  i === idx ? 'border-primary-800 bg-primary-800 text-white' : 'border-slate-200 hover:border-primary-300')}>
                  <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold', i === idx ? 'bg-white/20' : 'bg-slate-100 text-slate-600')}>{i + 1}</span>
                  <span className="truncate">{s.title}</span>
                </button>
              </li>
            ))}
          </ol>
        </aside>
        <div className="space-y-4">
          <div className="card overflow-hidden p-2" data-current-slide>
            {cur && (
              <Fit>
                <SlideRenderer slide={cur} ctx={ctx} template={template} index={idx} />
              </Fit>
            )}
          </div>
          <div className="card flex items-center gap-3 px-4 py-3">
            <button className="btn-outline" disabled={idx === 0} onClick={() => go(-1)}><ChevronLeft size={17} /> สไลด์ก่อนหน้า</button>
            <div className="flex-1 truncate text-center text-sm font-medium text-slate-700">สไลด์ที่ {idx + 1} / {deck.length} — {cur?.title}</div>
            <button className="btn-primary" disabled={idx >= deck.length - 1} onClick={() => go(1)}>สไลด์ถัดไป <ChevronRight size={17} /></button>
          </div>
        </div>
      </div>

      {present && <Presenter deck={deck} ctx={ctx} template={template} start={idx} onClose={(i) => { setPresent(false); setIdx(i); }} />}

      {exporting && typeof document !== 'undefined' &&
        createPortal(
          <div ref={exportRef} style={{ position: 'fixed', left: -30000, top: 0, width: 1920, pointerEvents: 'none' }} aria-hidden>
            {deck.map((s, i) => <SlideRenderer key={s.id} slide={s} ctx={ctx} template={template} index={i} />)}
          </div>,
          document.body,
        )}
    </div>
  );
}

function Presenter({ deck, ctx, template, start, onClose }: { deck: SlideSpec[]; ctx: SlideCtx; template: ReturnType<typeof getSlideTemplate>; start: number; onClose: (i: number) => void }) {
  const [i, setI] = useState(start);
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / 1920, window.innerHeight / 1080));
    fit();
    window.addEventListener('resize', fit);
    ref.current?.requestFullscreen?.().catch(() => undefined);
    const onFs = () => { if (!document.fullscreenElement) onCloseRef.current(); };
    document.addEventListener('fullscreenchange', onFs);
    return () => { window.removeEventListener('resize', fit); document.removeEventListener('fullscreenchange', onFs); };
  }, []);
  const iRef = useRef(i);
  iRef.current = i;
  const onCloseRef = useRef(() => onClose(iRef.current));
  onCloseRef.current = () => onClose(iRef.current);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) setI((x) => Math.min(deck.length - 1, x + 1));
      if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) setI((x) => Math.max(0, x - 1));
      if (e.key === 'Home') setI(0);
      if (e.key === 'End') setI(deck.length - 1);
      if (e.key === 'Escape') { if (document.fullscreenElement) document.exitFullscreen(); else onCloseRef.current(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deck.length]);

  return createPortal(
    <div ref={ref} className="fixed inset-0 z-[90] flex items-center justify-center bg-black" onClick={() => setI((x) => Math.min(deck.length - 1, x + 1))}>
      <div style={{ width: 1920 * scale, height: 1080 * scale }}>
        <div style={{ width: 1920, height: 1080, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
          <SlideRenderer slide={deck[i]} ctx={ctx} template={template} index={i} />
        </div>
      </div>
      <div className="group absolute inset-x-0 bottom-0 flex items-center justify-center gap-3 p-4 opacity-0 transition hover:opacity-100" onClick={(e) => e.stopPropagation()}>
        <button className="rounded-full bg-white/15 p-2 text-white hover:bg-white/25" onClick={() => setI((x) => Math.max(0, x - 1))}><ChevronLeft /></button>
        <span className="rounded-full bg-white/15 px-4 py-1.5 text-sm text-white">{i + 1} / {deck.length}</span>
        <button className="rounded-full bg-white/15 p-2 text-white hover:bg-white/25" onClick={() => setI((x) => Math.min(deck.length - 1, x + 1))}><ChevronRight /></button>
        <button className="rounded-full bg-white/15 p-2 text-white hover:bg-white/25" onClick={() => { if (document.fullscreenElement) document.exitFullscreen(); else onClose(i); }}><X /></button>
      </div>
    </div>,
    document.body,
  );
}
