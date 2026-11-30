'use client';
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UploadCloud, Trash2, GripVertical, ArrowUp, ArrowDown, Star, FileText, Presentation, ImagePlus, Maximize2, RectangleHorizontal } from 'lucide-react';
import { api } from '@/lib/client/api';
import { alertError, confirm, progress, toast } from '@/lib/client/swal';
import { Lightbox } from '@/components/ui/Lightbox';
import { cn, fileSize } from '@/lib/format';
import type { EvidenceFile } from '@/lib/types';

/** จัดการรูปภาพหลักฐานของแต่ละข้อ: อัปโหลดหลายรูป, คำอธิบายรูป, เรียงลำดับ, ดูขยาย, ลบ */
export function EvidenceManager({
  criterionId, criterionCode, initial, endpoint = '/api/evidence', ownerField = 'criterionId', simple = false, heading, orientation = false,
}: {
  criterionId: number;
  criterionCode: string;
  initial: EvidenceFile[];
  /** API ของรูปหลักฐาน (ใช้ร่วมกับ CTAM+: /api/ctam/evidence) */
  endpoint?: string;
  ownerField?: string;
  /** ซ่อนตัวเลือกสไลด์/ไฮไลต์ (ใช้กับเอกสารที่ไม่มีสไลด์) */
  simple?: boolean;
  heading?: string;
  /** แสดงปุ่มเลือกหน้าแนวนอนรายรูป (ต้องมี API PATCH รองรับ landscape) */
  orientation?: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState<EvidenceFile[]>(initial);
  const [pending, setPending] = useState<File[]>([]);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [inDoc, setInDoc] = useState(true);
  const [inSlide, setInSlide] = useState(true);
  const [drag, setDrag] = useState(false);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const addFiles = useCallback((list: FileList | File[]) => {
    const imgs = Array.from(list).filter((f) => f.type.startsWith('image/'));
    if (imgs.length < Array.from(list).length) toast('ข้ามไฟล์ที่ไม่ใช่รูปภาพ', 'warning');
    setPending((p) => [...p, ...imgs]);
  }, []);

  // วางรูปจาก Clipboard (Ctrl+V) ได้ทันที
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith('image/'));
      if (files.length) {
        addFiles(files.map((f, i) => new File([f], `clipboard-${Date.now()}-${i}.${f.type.split('/')[1] || 'png'}`, { type: f.type })));
        toast(`วางรูปจากคลิปบอร์ด ${files.length} รูป — กด "อัปโหลด" เพื่อบันทึก`, 'info');
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addFiles]);

  const upload = async () => {
    if (!pending.length) return;
    const fd = new FormData();
    fd.set(ownerField, String(criterionId));
    fd.set('title', title);
    fd.set('caption', caption);
    fd.set('showInDocument', inDoc ? '1' : '0');
    fd.set('showInSlide', inSlide ? '1' : '0');
    pending.forEach((f) => fd.append('files', f));
    const p = progress('กำลังอัปโหลดหลักฐาน', `${pending.length} ไฟล์`);
    try {
      const res = await new Promise<{ saved: EvidenceFile[]; errors: string[] }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', endpoint);
        xhr.upload.onprogress = (e) => e.lengthComputable && p.update((e.loaded / e.total) * 100, `${fileSize(e.loaded)} / ${fileSize(e.total)}`);
        xhr.onload = () => {
          const data = JSON.parse(xhr.responseText || '{}');
          xhr.status < 300 ? resolve(data) : reject(new Error(data.error || `HTTP ${xhr.status}`));
        };
        xhr.onerror = () => reject(new Error('เครือข่ายขัดข้อง'));
        xhr.send(fd);
      });
      p.close();
      setItems((x) => [...x, ...res.saved]);
      setPending([]);
      setTitle('');
      setCaption('');
      toast(`อัปโหลดสำเร็จ ${res.saved.length} ไฟล์${res.errors.length ? ` (ข้าม ${res.errors.length})` : ''}`);
      router.refresh();
    } catch (e) {
      p.close();
      alertError(e, 'อัปโหลดไม่สำเร็จ');
    }
  };

  const patch = async (id: number, data: Partial<EvidenceFile>) => {
    setItems((x) => x.map((i) => (i.id === id ? { ...i, ...data } : i)));
    try {
      await api(`${endpoint}/${id}`, { method: 'PATCH', json: data });
    } catch (e) {
      alertError(e);
    }
  };

  const remove = async (ev: EvidenceFile) => {
    if (!(await confirm({ title: 'ลบรูปหลักฐานนี้?', html: `<b>${ev.title || ev.originalName}</b><br/>ไฟล์จะถูกลบถาวรและหายจากเอกสาร/สไลด์`, confirmText: 'ลบรูป', danger: true }))) return;
    try {
      await api(`${endpoint}/${ev.id}`, { method: 'DELETE' });
      setItems((x) => x.filter((i) => i.id !== ev.id));
      toast('ลบรูปแล้ว');
      router.refresh();
    } catch (e) {
      alertError(e);
    }
  };

  const persistOrder = async (list: EvidenceFile[]) => {
    setItems(list);
    try {
      await api(`${endpoint}/reorder`, { method: 'POST', json: { [ownerField]: criterionId, ids: list.map((i) => i.id) } });
    } catch (e) {
      alertError(e);
    }
  };
  const move = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= items.length) return;
    const list = [...items];
    [list[idx], list[j]] = [list[j], list[idx]];
    persistOrder(list);
  };
  const dropOn = (targetId: number) => {
    if (dragId === null || dragId === targetId) return;
    const list = [...items];
    const from = list.findIndex((i) => i.id === dragId);
    const to = list.findIndex((i) => i.id === targetId);
    const [m] = list.splice(from, 1);
    list.splice(to, 0, m);
    setDragId(null);
    persistOrder(list);
  };

  return (
    <section className="card card-pad">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 section-title"><ImagePlus size={18} /> {heading ?? '3. แนบรูปภาพหลักฐาน (อัปโหลดได้หลายรูปพร้อมกัน)'}</div>
        <span className="text-xs text-slate-500">รูปจะเชื่อมไปยังเอกสาร PDF{simple ? '' : 'และสไลด์'}อัตโนมัติ • วางรูปด้วย Ctrl+V ได้</span>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); if (dragId === null) setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (dragId === null && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); }}
        onClick={() => inputRef.current?.click()}
        className={cn('mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition',
          drag ? 'border-primary-500 bg-primary-50' : 'border-primary-200 bg-mint-50/40 hover:border-primary-400')}
      >
        <UploadCloud size={38} className="text-primary-600" />
        <div className="mt-2 font-medium text-slate-700">คลิกเพื่อเลือกไฟล์ หรือลากไฟล์มาวางที่นี่ (เลือกได้หลายภาพพร้อมกัน)</div>
        <div className="text-xs text-slate-500">รองรับ PNG, JPG, WebP, GIF, SVG • สูงสุดไฟล์ละ {process.env.NEXT_PUBLIC_MAX_UPLOAD_MB ?? 20} MB</div>
        <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={(e) => { if (e.target.files) addFiles(e.target.files); e.target.value = ''; }} />
      </div>

      {pending.length > 0 && (
        <div className="mt-4 space-y-3 rounded-xl border border-primary-200 bg-primary-50/40 p-4">
          <div className="flex flex-wrap gap-2">
            {pending.map((f, i) => (
              <div key={i} className="relative">
                <img src={URL.createObjectURL(f)} alt="" className="h-20 w-28 rounded-lg border border-white object-cover shadow" />
                <button onClick={() => setPending((p) => p.filter((_, j) => j !== i))} className="absolute -right-2 -top-2 rounded-full bg-red-500 px-1.5 text-xs text-white">✕</button>
                <div className="w-28 truncate text-[11px] text-slate-500">{f.name}</div>
              </div>
            ))}
          </div>
          <div className="grid gap-3 md:grid-cols-[1fr_1.4fr_auto_auto]">
            <input className="input" placeholder={`ชื่อหัวข้อหลักฐาน (เว้นว่าง = ใช้ชื่อไฟล์) เช่น ภาพหน้าจอข้อ ${criterionCode}`} value={title} onChange={(e) => setTitle(e.target.value)} />
            <input className="input" placeholder="คำอธิบายใต้ภาพ (Caption ในเอกสารและสไลด์)" value={caption} onChange={(e) => setCaption(e.target.value)} />
            <div className="flex flex-col justify-center gap-1 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" className="accent-primary-700" checked={inDoc} onChange={(e) => setInDoc(e.target.checked)} /> ใส่ในเอกสาร</label>
              {!simple && <label className="flex items-center gap-2"><input type="checkbox" className="accent-primary-700" checked={inSlide} onChange={(e) => setInSlide(e.target.checked)} /> ใส่ในสไลด์ 16:9</label>}
            </div>
            <button className="btn-primary" onClick={upload}><UploadCloud size={17} /> อัปโหลด {pending.length} ไฟล์</button>
          </div>
        </div>
      )}

      <div className="mt-5 text-sm font-medium text-slate-600">หลักฐานที่แนบแล้วในข้อ {criterionCode} ({items.length} รายการ)</div>
      {items.length === 0 ? (
        <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
          ยังไม่มีไฟล์หลักฐานแนบ — อัปโหลดภาพหน้าจอหรือภาพถ่ายด้านบนเพื่อดึงไปสร้างเอกสาร{simple ? '' : 'และสไลด์'}อัตโนมัติ
        </div>
      ) : (
        <div className="mt-3 grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {items.map((ev, idx) => (
            <div
              key={ev.id}
              draggable
              onDragStart={() => setDragId(ev.id)}
              onDragEnd={() => setDragId(null)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => dropOn(ev.id)}
              className={cn('overflow-hidden rounded-xl border bg-white shadow-sm transition', dragId === ev.id ? 'opacity-50' : 'border-slate-200', ev.isHighlight && 'ring-2 ring-accent-400')}
            >
              <div className="group relative aspect-[4/3] bg-slate-100">
                <img src={ev.url} alt={ev.title} className="h-full w-full cursor-zoom-in object-contain" onClick={() => setLightbox(idx)} />
                <span className="absolute left-2 top-2 rounded-md bg-black/55 px-2 py-0.5 text-xs text-white">#{idx + 1}</span>
                <button onClick={() => setLightbox(idx)} className="absolute right-2 top-2 rounded-md bg-black/55 p-1 text-white opacity-0 transition group-hover:opacity-100"><Maximize2 size={14} /></button>
                <span className="absolute bottom-2 left-2 cursor-grab rounded-md bg-white/90 p-1 text-slate-500" title="ลากเพื่อเรียงลำดับ"><GripVertical size={14} /></span>
              </div>
              <div className="space-y-2 p-3">
                <input className="input py-1.5 text-sm font-medium" defaultValue={ev.title} placeholder="ชื่อหลักฐาน"
                  onBlur={(e) => e.target.value !== ev.title && patch(ev.id, { title: e.target.value })} />
                <textarea className="input min-h-[60px] py-1.5 text-sm" defaultValue={ev.caption} placeholder="คำอธิบายใต้ภาพ (Caption)"
                  onBlur={(e) => e.target.value !== ev.caption && patch(ev.id, { caption: e.target.value })} />
                <div className="flex flex-wrap items-center gap-1">
                  <Toggle on={ev.showInDocument} onClick={() => patch(ev.id, { showInDocument: !ev.showInDocument })} icon={<FileText size={13} />} label="เอกสาร" />
                  {orientation && <Toggle on={!!ev.landscape} onClick={() => patch(ev.id, { landscape: !ev.landscape })} icon={<RectangleHorizontal size={13} />} label={ev.landscape ? 'แนวนอน' : 'แนวตั้ง'} />}
                  {!simple && <Toggle on={ev.showInSlide} onClick={() => patch(ev.id, { showInSlide: !ev.showInSlide })} icon={<Presentation size={13} />} label="สไลด์" />}
                  {!simple && <Toggle on={ev.isHighlight} onClick={() => patch(ev.id, { isHighlight: !ev.isHighlight })} icon={<Star size={13} />} label="ไฮไลต์" accent />}
                  <div className="ml-auto flex gap-1">
                    <button className="rounded-md border border-slate-200 p-1 hover:bg-slate-50 disabled:opacity-30" disabled={idx === 0} onClick={() => move(idx, -1)} title="เลื่อนขึ้น"><ArrowUp size={14} /></button>
                    <button className="rounded-md border border-slate-200 p-1 hover:bg-slate-50 disabled:opacity-30" disabled={idx === items.length - 1} onClick={() => move(idx, 1)} title="เลื่อนลง"><ArrowDown size={14} /></button>
                    <button className="rounded-md border border-red-200 p-1 text-red-600 hover:bg-red-50" onClick={() => remove(ev)} title="ลบ"><Trash2 size={14} /></button>
                  </div>
                </div>
                <div className="truncate text-[11px] text-slate-400">{ev.originalName} • {fileSize(ev.fileSize)}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {lightbox !== null && (
        <Lightbox
          images={items.map((i) => ({ src: i.url, title: i.title, caption: i.caption }))}
          index={lightbox}
          onClose={() => setLightbox(null)}
          onIndex={setLightbox}
        />
      )}
    </section>
  );
}

function Toggle({ on, onClick, icon, label, accent }: { on: boolean; onClick: () => void; icon: React.ReactNode; label: string; accent?: boolean }) {
  return (
    <button onClick={onClick} className={cn('flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs transition',
      on ? (accent ? 'border-accent-300 bg-accent-50 text-accent-700' : 'border-primary-300 bg-primary-50 text-primary-700') : 'border-slate-200 text-slate-400')}>
      {icon} {label}
    </button>
  );
}
