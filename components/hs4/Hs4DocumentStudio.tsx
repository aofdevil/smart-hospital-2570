'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FileDown, Printer, ShieldHalf, ZoomIn, ZoomOut, ArrowLeft, Palette, Save } from 'lucide-react';
import { PaginatedDocument } from '@/components/doc/Paginator';
import { DOC_TEMPLATES, getDocTemplate, type DocContext } from '@/components/doc/templates';
import { docThemeCss } from '@/components/doc/DocTheme';
import { buildHs4Blocks, type Hs4DocOptions } from '@/components/hs4/hs4Doc';
import { effectiveDocColors, type AppSettings } from '@/lib/settings-schema';
import { buildPalette } from '@/lib/theme';
import { exportPdf } from '@/lib/client/exporter';
import { api } from '@/lib/client/api';
import { alertError, progress, toast } from '@/lib/client/swal';
import { fmtScore, summarizeHs4, type Hs4Item } from '@/lib/hs4-schema';
import type { OverallSummary } from '@/lib/scoring';

export function Hs4DocumentStudio({ settings, items, summary, initialCode }: { settings: AppSettings; items: Hs4Item[]; summary: OverallSummary; initialCode: string }) {
  const hs4Set = settings.certification.hs4;
  const [templateKey, setTemplateKey] = useState(settings.document.template);
  const [zoom, setZoom] = useState(0.8);
  const [pageCount, setPageCount] = useState(0);
  const [pages, setPages] = useState<Record<string, number>>({});
  const validCode = items.some((i) => i.code === initialCode) ? initialCode : '';
  const [opt, setOpt] = useState<Hs4DocOptions>({
    code: validCode,
    includeCover: !validCode,
    includeCriteria: true,
    includeEvidenceGuide: false,
    includeSuggestion: true,
    newPagePerItem: true,
    imagesPerPage: settings.document.imagesPerPage,
    coverTitle: hs4Set.coverTitle,
    coverSubtitle: hs4Set.coverSubtitle,
  });
  const set = <K extends keyof Hs4DocOptions>(k: K, v: Hs4DocOptions[K]) => setOpt((o) => ({ ...o, [k]: v }));
  // จำค่า "จำนวนรูปต่อหน้า" ไว้ในเบราว์เซอร์ (ไม่บังคับ — ถ้าไม่มีใช้ค่าเริ่มต้นจากตั้งค่าระบบ)
  const PER_KEY = 'hs4-doc-images-per-page';
  useEffect(() => {
    try {
      const v = Number(localStorage.getItem(PER_KEY));
      if (v >= 1 && v <= 4) setOpt((o) => ({ ...o, imagesPerPage: v as 1 | 2 | 3 | 4 }));
    } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(PER_KEY, String(opt.imagesPerPage)); } catch { /* ignore */ }
  }, [opt.imagesPerPage]);

  const s = useMemo(() => summarizeHs4(items), [items]);
  const item = items.find((i) => i.code === opt.code);
  const scopeLabel = item ? `HS4 ด้านที่ 9 ข้อ ${item.code}` : `HS4 ด้านที่ 9 (${items.length} ข้อ)`;
  const docSettings = useMemo(() => ({ ...settings, document: { ...settings.document, template: templateKey } }), [settings, templateKey]);
  const ctx: DocContext = useMemo(
    () => ({ settings: docSettings, summary, docTitle: item ? `HS4 ด้านที่ 9 • ${item.code}` : 'HS4 ด้านที่ 9 ด้านการรักษาความมั่นคงปลอดภัยไซเบอร์', scopeLabel, generatedAt: new Date() }),
    [docSettings, summary, scopeLabel],
  );
  const primary = buildPalette(effectiveDocColors(settings).primary)[700];
  const blocks = useMemo(() => buildHs4Blocks({ settings: docSettings, items, opt, pages, primary }), [docSettings, items, opt, pages, primary]);
  const onLayout = useCallback(({ pageOf, total }: { pageOf: Record<string, number>; total: number }) => {
    setPageCount(total);
    setPages((prev) => (JSON.stringify(prev) === JSON.stringify(pageOf) ? prev : pageOf));
  }, []);
  const css = useMemo(() => docThemeCss(effectiveDocColors(settings), settings.document), [settings]);

  const saveCover = async () => {
    try {
      await api('/api/settings', { method: 'PUT', json: { key: 'certification', value: { ...settings.certification, hs4: { ...hs4Set, coverTitle: opt.coverTitle, coverSubtitle: opt.coverSubtitle } } } });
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
        filename: `${settings.hospital.code}-HS4-ด้าน9${item ? `-${item.code}` : ''}-${settings.hospital.fiscalYear}.pdf`,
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
            <h1 className="flex items-center gap-2 text-2xl font-semibold text-primary-900"><ShieldHalf /> เอกสาร HS4 ด้านที่ 9 ความมั่นคงปลอดภัยไซเบอร์ (A4 / PDF)</h1>
            <p className="mt-1 text-sm text-slate-500">
              หน้าปกแสดงครบ {items.length} ข้อ พร้อมคะแนนและเลขหน้า • คะแนนรวม {fmtScore(s.score)}/{s.fullScore} • หลักฐาน {s.evidenceCount} ภาพ • {pageCount} หน้า
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/hs4" className="btn-ghost"><ArrowLeft size={17} /> กลับ HS4</Link>
            <button className="btn-outline" onClick={() => window.print()}><Printer size={17} /> พิมพ์</button>
            <button className="btn-primary" onClick={doExport}><FileDown size={17} /> ส่งออก PDF (A4)</button>
          </div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="md:col-span-2">
            <label className="label">ขอบเขตเอกสาร</label>
            <select className="input" value={opt.code} onChange={(e) => setOpt((o) => ({ ...o, code: e.target.value, includeCover: !e.target.value }))}>
              <option value="">รวมเล่มทั้ง {items.length} ข้อ (พร้อมหน้าปก)</option>
              {items.map((i) => <option key={i.code} value={i.code}>{i.code}: {i.title.length > 90 ? `${i.title.slice(0, 90)}…` : i.title}</option>)}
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
          {([['includeCover', 'หน้าปก (ครบทุกข้อ)'], ['newPagePerItem', 'ขึ้นหน้าใหม่ทุกข้อ'], ['includeCriteria', 'วิธีการให้คะแนน'], ['includeEvidenceGuide', 'เอกสารประกอบ/ตัวอย่าง'], ['includeSuggestion', 'ข้อเสนอแนะ']] as Array<[keyof Hs4DocOptions, string]>).map(([k, label]) => (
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
