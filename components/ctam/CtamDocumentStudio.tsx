'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileDown, Printer, ShieldCheck, ZoomIn, ZoomOut, ArrowLeft, Palette, Save } from 'lucide-react';
import { PaginatedDocument } from '@/components/doc/Paginator';
import { DOC_TEMPLATES, getDocTemplate, type DocContext } from '@/components/doc/templates';
import { docThemeCss } from '@/components/doc/DocTheme';
import { buildCtamBlocks, type CtamDocOptions } from '@/components/ctam/ctamDoc';
import { effectiveDocColors, type AppSettings } from '@/lib/settings-schema';
import { buildPalette } from '@/lib/theme';
import { exportPdf } from '@/lib/client/exporter';
import { api } from '@/lib/client/api';
import { alertError, progress, toast } from '@/lib/client/swal';
import { summarizeCtam, type CtamItem } from '@/lib/ctam-schema';
import type { OverallSummary } from '@/lib/scoring';

export function CtamDocumentStudio({ settings, items, summary, initialCode }: { settings: AppSettings; items: CtamItem[]; summary: OverallSummary; initialCode: string }) {
  const ctamSet = settings.certification.ctam;
  const [templateKey, setTemplateKey] = useState(settings.document.template);
  const [zoom, setZoom] = useState(0.8);
  const [pageCount, setPageCount] = useState(0);
  const [pages, setPages] = useState<Record<string, number>>({});
  const validCode = items.some((i) => i.code === initialCode) ? initialCode : '';
  const [opt, setOpt] = useState<CtamDocOptions>({
    code: validCode,
    includeCover: !validCode,
    includeGuide: false,
    newPagePerItem: true,
    imagesPerPage: settings.document.imagesPerPage,
    coverTitle: ctamSet.coverTitle,
    coverSubtitle: ctamSet.coverSubtitle,
  });
  const set = <K extends keyof CtamDocOptions>(k: K, v: CtamDocOptions[K]) => setOpt((o) => ({ ...o, [k]: v }));
  // จำค่า "จำนวนรูปต่อหน้า" ไว้ในเบราว์เซอร์ (ไม่บังคับ — ถ้าไม่มีใช้ค่าเริ่มต้นจากตั้งค่าระบบ)
  const PER_KEY = 'ctam-doc-images-per-page';
  useEffect(() => {
    try {
      const v = Number(localStorage.getItem(PER_KEY));
      if (v >= 1 && v <= 4) setOpt((o) => ({ ...o, imagesPerPage: v as 1 | 2 | 3 | 4 }));
    } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(PER_KEY, String(opt.imagesPerPage)); } catch { /* ignore */ }
  }, [opt.imagesPerPage]);

  const s = useMemo(() => summarizeCtam(items), [items]);
  const item = items.find((i) => i.code === opt.code);
  const scopeLabel = item ? `CTAM+ ข้อ ${item.no}: ${item.title}` : `CTAM+ ${items.length} ข้อ`;
  const docSettings = useMemo(() => ({ ...settings, document: { ...settings.document, template: templateKey } }), [settings, templateKey]);
  const ctx: DocContext = useMemo(
    () => ({ settings: docSettings, summary, docTitle: item ? `CTAM+ ข้อ ${item.no}` : 'แบบประเมิน CTAM+ ความมั่นคงปลอดภัยไซเบอร์', scopeLabel, generatedAt: new Date() }),
    [docSettings, summary, scopeLabel],
  );
  const primary = buildPalette(effectiveDocColors(settings).primary)[700];
  const blocks = useMemo(() => buildCtamBlocks({ settings: docSettings, items, opt, pages, primary }), [docSettings, items, opt, pages, primary]);
  const onLayout = useCallback(({ pageOf, total }: { pageOf: Record<string, number>; total: number }) => {
    setPageCount(total);
    setPages((prev) => (JSON.stringify(prev) === JSON.stringify(pageOf) ? prev : pageOf));
  }, []);
  const css = useMemo(() => docThemeCss(effectiveDocColors(settings), settings.document), [settings]);

  const saveCover = async () => {
    try {
      await api('/api/settings', { method: 'PUT', json: { key: 'certification', value: { ...settings.certification, ctam: { ...ctamSet, coverTitle: opt.coverTitle, coverSubtitle: opt.coverSubtitle } } } });
      toast('บันทึกข้อความหน้าปกเป็นค่าเริ่มต้นแล้ว');
    } catch (e) {
      alertError(e, 'บันทึกไม่สำเร็จ');
    }
  };

  const doExport = async () => {
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-doc-page] > .doc-page'));
    if (!nodes.length) return;
    const p = progress('กำลังส่งออก PDF (A4)', `${nodes.length} หน้า`);
    try {
      await exportPdf(nodes, {
        kind: 'a4',
        filename: `${settings.hospital.code}-CTAM+${item ? `-ข้อ${item.no}` : ''}-${settings.hospital.fiscalYear}.pdf`,
        onProgress: (d, t) => p.update((d / t) * 100, `เรนเดอร์หน้า ${d} / ${t}`),
      });
      p.close();
      toast('ส่งออก PDF สำเร็จ');
    } catch (e) {
      p.close();
      alertError(e, 'ส่งออก PDF ไม่สำเร็จ');
    }
  };

  return (
    <div className="doc-root space-y-5">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <section className="no-print card card-pad">
        <div className="flex flex-wrap items-start gap-4">
          <div className="min-w-[260px] flex-1">
            <h1 className="flex items-center gap-2 text-2xl font-semibold text-primary-900"><ShieldCheck /> เอกสาร CTAM+ ความมั่นคงปลอดภัยไซเบอร์ (A4 / PDF)</h1>
            <p className="mt-1 text-sm text-slate-500">
              หน้าปกแสดงครบ {items.length} ข้อ พร้อมผลและเลขหน้า • ผ่าน {s.passedItems}/{s.totalItems} • หลักฐาน {s.evidenceCount} ภาพ • {pageCount} หน้า
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/ctam" className="btn-ghost"><ArrowLeft size={17} /> กลับ CTAM+</Link>
            <button className="btn-outline" onClick={() => window.print()}><Printer size={17} /> พิมพ์</button>
            <button className="btn-primary" onClick={doExport}><FileDown size={17} /> ส่งออก PDF (A4)</button>
          </div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="md:col-span-2">
            <label className="label">ขอบเขตเอกสาร</label>
            <select className="input" value={opt.code} onChange={(e) => setOpt((o) => ({ ...o, code: e.target.value, includeCover: !e.target.value }))}>
              <option value="">รวมเล่มทั้ง {items.length} ข้อ (พร้อมหน้าปก)</option>
              {items.map((i) => <option key={i.code} value={i.code}>ข้อ {i.no}: {i.title} ({i.titleEn})</option>)}
            </select>
          </div>
          <div>
            <label className="label flex items-center gap-1"><Palette size={14} /> รูปแบบหน้าเนื้อหา</label>
            <select className="input" value={templateKey} onChange={(e) => setTemplateKey(e.target.value)}>
              {DOC_TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.name}</option>)}
            </select>
          </div>
          <div>
            <label className="label">จำนวนรูปต่อหน้า</label>
            <select className="input" value={opt.imagesPerPage} onChange={(e) => set('imagesPerPage', Number(e.target.value) as 1 | 2 | 3 | 4)}>
              <option value={1}>1 รูป / หน้า (เต็มหน้า)</option><option value={2}>2 รูป / หน้า</option><option value={3}>3 รูป / หน้า</option><option value={4}>4 รูป / หน้า (2×2)</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="label">ชื่อเอกสารบนปก <span className="font-normal text-slate-400">(Enter = ขึ้นบรรทัดใหม่)</span></label>
            <textarea className="input min-h-[64px]" value={opt.coverTitle} onChange={(e) => set('coverTitle', e.target.value)} />
          </div>
          <div className="md:col-span-2">
            <label className="label">คำอธิบายใต้ชื่อ <span className="font-normal text-slate-400">({'{fiscalYear}'} = ปีงบประมาณ)</span></label>
            <input className="input" value={opt.coverSubtitle} onChange={(e) => set('coverSubtitle', e.target.value)} />
            <button className="btn-ghost btn-sm mt-1" onClick={saveCover}><Save size={14} /> บันทึกข้อความปกเป็นค่าเริ่มต้น</button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-700">
          {([['includeCover', 'หน้าปก (ครบทุกข้อ)'], ['newPagePerItem', 'ขึ้นหน้าใหม่ทุกข้อ'], ['includeGuide', 'แนวทางหลักฐาน']] as Array<[keyof CtamDocOptions, string]>).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2">
              <input type="checkbox" className="h-4 w-4 accent-primary-700" checked={!!opt[k]} onChange={(e) => set(k, e.target.checked as never)} /> {label}
            </label>
          ))}
          <div className="ml-auto flex items-center gap-2">
            <button className="btn-ghost btn-sm" onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(2)))}><ZoomOut size={16} /></button>
            <span className="w-12 text-center">{Math.round(zoom * 100)}%</span>
            <button className="btn-ghost btn-sm" onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.1).toFixed(2)))}><ZoomIn size={16} /></button>
          </div>
        </div>
      </section>

      <section className="print-area overflow-x-auto rounded-2xl bg-slate-200/70 py-8">
        <PaginatedDocument blocks={blocks} ctx={ctx} template={getDocTemplate(templateKey)} zoom={zoom} onLayout={onLayout} />
      </section>
    </div>
  );
}
