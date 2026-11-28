'use client';
import { useRef, useState } from 'react';
import { DatabaseBackup, Download, Upload, ShieldCheck, Building2, FileArchive, AlertTriangle, History } from 'lucide-react';
import { api } from '@/lib/client/api';
import { alertError, progress, swal } from '@/lib/client/swal';
import { fileSize, thaiDateTime, cn } from '@/lib/format';
import type { HospitalSettings } from '@/lib/settings-schema';
import type { BackupManifest } from '@/lib/backup';

interface Inspect {
  token: string;
  manifest: BackupManifest;
  hospital: Partial<HospitalSettings> | null;
  pillars: string[];
  files: number;
}

export function BackupCenter({ hospital, stored }: { hospital: HospitalSettings; stored: Array<{ name: string; size: number; rel: string }> }) {
  const [includeFiles, setIncludeFiles] = useState(true);
  const [insp, setInsp] = useState<Inspect | null>(null);
  const [restoreAssessments, setRA] = useState(true);
  const [restoreSettings, setRS] = useState(true);
  const [hospitalMode, setHM] = useState<'backup' | 'keep' | 'new'>('backup');
  const [nh, setNh] = useState({ nameTh: '', nameEn: '', code: '', province: '', hospitalType: '' });
  const fileRef = useRef<HTMLInputElement>(null);

  const download = async (kind: 'full' | 'template') => {
    const p = progress(kind === 'full' ? 'กำลังสร้างไฟล์ Backup' : 'กำลังสร้างไฟล์แม่แบบ', 'รวบรวมข้อมูล การตั้งค่า และไฟล์รูปภาพ...');
    p.update(40);
    try {
      const res = await fetch(`/api/backup?kind=${kind}&files=${includeFiles ? 1 : 0}`);
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `HTTP ${res.status}`);
      p.update(85, 'กำลังดาวน์โหลด...');
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'backup.zip';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
      p.close();
      swal.fire({ icon: 'success', title: 'สร้างไฟล์ Backup สำเร็จ', html: `<b>${name}</b><br/>ขนาด ${fileSize(blob.size)}` });
    } catch (e) {
      p.close();
      alertError(e, 'Backup ไม่สำเร็จ');
    }
  };

  const inspect = async (file: File) => {
    const fd = new FormData();
    fd.set('file', file);
    const p = progress('กำลังตรวจสอบไฟล์ Backup', `${file.name} (${fileSize(file.size)})`);
    try {
      const r = await api<Inspect>('/api/backup/restore', { method: 'POST', body: fd });
      p.close();
      setInsp(r);
      setHM(r.manifest.kind === 'template' ? 'new' : 'backup');
      setRA(r.manifest.kind === 'full');
      if (r.hospital) setNh({ nameTh: '', nameEn: '', code: '', province: r.hospital.province ?? '', hospitalType: r.hospital.hospitalType ?? '' });
      swal.fire({ icon: 'success', title: 'ไฟล์ถูกต้อง ✓', text: 'ตรวจสอบ checksum และโครงสร้างแล้ว — เลือกตัวเลือกการกู้คืนด้านล่าง', timer: 2200, showConfirmButton: false });
    } catch (e) {
      p.close();
      alertError(e, 'ไฟล์ Backup ไม่ถูกต้อง');
    }
  };

  const apply = async () => {
    if (!insp) return;
    if (hospitalMode === 'new' && !nh.nameTh.trim()) return alertError(new Error('กรุณากรอกชื่อโรงพยาบาลปลายทาง'));
    const ok = await swal.fire({
      icon: 'warning',
      title: 'ยืนยันการกู้คืนข้อมูล?',
      html: `${restoreAssessments ? '<b style="color:#dc2626">ผลการประเมินและหลักฐานปัจจุบันทั้งหมดจะถูกแทนที่</b><br/>' : ''}ระบบจะสร้าง auto-backup ของข้อมูลปัจจุบันไว้ก่อนเสมอ`,
      showCancelButton: true,
      confirmButtonText: 'กู้คืนข้อมูล',
      confirmButtonColor: '#dc2626',
      input: 'text',
      inputPlaceholder: 'พิมพ์คำว่า RESTORE เพื่อยืนยัน',
      inputValidator: (v) => (v !== 'RESTORE' ? 'กรุณาพิมพ์ RESTORE' : null),
    });
    if (!ok.isConfirmed) return;
    const p = progress('กำลังกู้คืนข้อมูล', 'นำเข้าเกณฑ์ ผลประเมิน หลักฐาน และไฟล์รูปภาพ...');
    p.update(50);
    try {
      const r = await api<{ assessments: number; evidence: number; files: number; safetyBackup: string }>('/api/backup/restore', {
        method: 'POST',
        json: { token: insp.token, options: { restoreAssessments, restoreSettings, hospitalMode, newHospital: hospitalMode === 'new' ? nh : undefined } },
      });
      p.close();
      await swal.fire({
        icon: 'success',
        title: 'กู้คืนข้อมูลสำเร็จ',
        html: `ผลประเมิน ${r.assessments} ข้อ • หลักฐาน ${r.evidence} รายการ • ไฟล์ ${r.files} ไฟล์${r.safetyBackup ? `<br/><small>สำรองข้อมูลเดิมไว้ที่ storage/${r.safetyBackup}</small>` : ''}${hospitalMode === 'new' ? '<br/><br/>อย่าลืมอัปโหลดโลโก้โรงพยาบาลใหม่ที่หน้า "ตั้งค่าระบบ"' : ''}`,
      });
      window.location.href = hospitalMode === 'new' ? '/settings' : '/';
    } catch (e) {
      p.close();
      alertError(e, 'กู้คืนไม่สำเร็จ');
    }
  };

  return (
    <div className="space-y-5">
      <section className="card card-pad">
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-primary-900"><DatabaseBackup /> Backup & Restore — ย้ายระบบข้ามโรงพยาบาล</h1>
        <p className="mt-1 text-sm text-slate-500">
          สำรองข้อมูลทั้งหมด (การตั้งค่า, เกณฑ์ 5 ด้าน, ผลประเมิน, บันทึก, รูปหลักฐาน, โลโก้, ฟอนต์) เป็นไฟล์ .zip ไฟล์เดียว พร้อมตรวจสอบความถูกต้องด้วย SHA-256 —
          นำไป Restore ที่เครื่องเดิมหรือ <b>ติดตั้งให้โรงพยาบาลอื่น</b> แล้วเปลี่ยนชื่อ/โลโก้ได้ทันที
        </p>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="card card-pad space-y-4">
          <div className="flex items-center gap-2 section-title"><Download size={18} /> สร้างไฟล์ Backup</div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" className="h-4 w-4 accent-primary-700" checked={includeFiles} onChange={(e) => setIncludeFiles(e.target.checked)} />
            รวมไฟล์รูปภาพหลักฐาน / โลโก้ / ฟอนต์ ในไฟล์ Backup (แนะนำ)
          </label>
          <div className="grid gap-3 md:grid-cols-2">
            <button onClick={() => download('full')} className="rounded-2xl border-2 border-primary-200 bg-primary-50 p-5 text-left transition hover:border-primary-500">
              <FileArchive className="text-primary-700" />
              <div className="mt-2 font-semibold text-primary-900">Backup ข้อมูลทั้งหมด</div>
              <div className="mt-1 text-sm text-slate-600">ของ {hospital.nameTh} — ตั้งค่า + เกณฑ์ + ผลประเมิน + หลักฐานครบ ใช้กู้คืน/ย้ายเครื่อง</div>
            </button>
            <button onClick={() => download('template')} className="rounded-2xl border-2 border-accent-200 bg-accent-50 p-5 text-left transition hover:border-accent-500">
              <Building2 className="text-accent-700" />
              <div className="mt-2 font-semibold text-accent-800">แม่แบบสำหรับโรงพยาบาลอื่น</div>
              <div className="mt-1 text-sm text-slate-600">เฉพาะเกณฑ์ + ธีม + รูปแบบเอกสาร/สไลด์ (ไม่มีข้อมูลโรงพยาบาลและผลประเมิน)</div>
            </button>
          </div>
          {stored.length > 0 && (
            <div>
              <div className="mt-2 flex items-center gap-2 text-sm font-medium text-slate-600"><History size={15} /> Auto-backup ก่อนการกู้คืน (เก็บในเครื่อง)</div>
              <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 text-sm">
                {stored.slice(0, 8).map((b) => (
                  <li key={b.name} className="flex items-center gap-3 px-3 py-2">
                    <span className="flex-1 truncate">{b.name}</span>
                    <span className="text-slate-500">{fileSize(b.size)}</span>
                    <a className="text-primary-700 hover:underline" href={`/api/backup?stored=${encodeURIComponent(b.rel)}`}>ดาวน์โหลด</a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="card card-pad space-y-4">
          <div className="flex items-center gap-2 section-title"><Upload size={18} /> Restore / Import จากไฟล์ Backup</div>
          <div
            onClick={() => fileRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) inspect(f); }}
            className="flex cursor-pointer flex-col items-center rounded-2xl border-2 border-dashed border-slate-300 p-8 text-center hover:border-primary-400"
          >
            <Upload className="text-primary-600" size={34} />
            <div className="mt-2 font-medium text-slate-700">เลือกหรือลากไฟล์ Backup (.zip) มาวาง</div>
            <div className="text-xs text-slate-500">ระบบจะตรวจสอบรูปแบบ เวอร์ชัน และ checksum ก่อนกู้คืน</div>
            <input ref={fileRef} type="file" accept=".zip,application/zip" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) inspect(f); e.target.value = ''; }} />
          </div>

          {insp && (
            <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
              <div className="flex items-center gap-2 font-medium text-emerald-700"><ShieldCheck size={18} /> ไฟล์ถูกต้อง ({insp.manifest.kind === 'full' ? 'Backup ข้อมูลทั้งหมด' : 'แม่แบบ'})</div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <dt className="text-slate-500">โรงพยาบาลต้นทาง</dt><dd>{insp.manifest.hospital.nameTh || '—'} ({insp.manifest.hospital.code || '—'})</dd>
                <dt className="text-slate-500">สร้างเมื่อ</dt><dd>{thaiDateTime(insp.manifest.createdAt)}</dd>
                <dt className="text-slate-500">ข้อเกณฑ์</dt><dd>{insp.manifest.counts.criteria} ข้อ</dd>
                <dt className="text-slate-500">ผลประเมิน / หลักฐาน</dt><dd>{insp.manifest.counts.assessments} ข้อ / {insp.manifest.counts.evidence} รายการ</dd>
                <dt className="text-slate-500">ไฟล์แนบ</dt><dd>{insp.files} ไฟล์ ({fileSize(insp.manifest.counts.bytes)})</dd>
              </dl>
              <div className="space-y-2 text-sm">
                <label className={cn('flex items-center gap-2', insp.manifest.kind !== 'full' && 'opacity-50')}>
                  <input type="checkbox" className="h-4 w-4 accent-primary-700" disabled={insp.manifest.kind !== 'full'} checked={restoreAssessments} onChange={(e) => setRA(e.target.checked)} />
                  กู้คืนผลการประเมิน บันทึก และรูปหลักฐาน (แทนที่ข้อมูลปัจจุบัน)
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" className="h-4 w-4 accent-primary-700" checked={restoreSettings} onChange={(e) => setRS(e.target.checked)} />
                  กู้คืนการตั้งค่าธีม / รูปแบบเอกสาร / สไลด์ / เกณฑ์การรับรอง
                </label>
              </div>
              <div>
                <div className="label">ข้อมูลโรงพยาบาลหลังกู้คืน</div>
                <div className="grid gap-2 md:grid-cols-3">
                  {([
                    ['backup', 'ใช้ข้อมูลจากไฟล์', insp.manifest.hospital.nameTh || 'ตามไฟล์ Backup'],
                    ['keep', 'คงข้อมูลปัจจุบัน', hospital.nameTh],
                    ['new', 'ตั้งเป็นโรงพยาบาลใหม่', 'กรอกชื่อ/รหัสใหม่'],
                  ] as const).map(([k, t, d]) => (
                    <button key={k} onClick={() => setHM(k)} className={cn('rounded-xl border-2 p-3 text-left text-sm', hospitalMode === k ? 'border-primary-600 bg-white' : 'border-slate-200 bg-white/60')}>
                      <div className="font-medium">{t}</div>
                      <div className="truncate text-xs text-slate-500">{d}</div>
                    </button>
                  ))}
                </div>
              </div>
              {hospitalMode === 'new' && (
                <div className="grid gap-3 md:grid-cols-2">
                  <input className="input" placeholder="ชื่อโรงพยาบาล (ไทย) *" value={nh.nameTh} onChange={(e) => setNh({ ...nh, nameTh: e.target.value })} />
                  <input className="input" placeholder="ชื่อภาษาอังกฤษ" value={nh.nameEn} onChange={(e) => setNh({ ...nh, nameEn: e.target.value })} />
                  <input className="input" placeholder="รหัสหน่วยบริการ" value={nh.code} onChange={(e) => setNh({ ...nh, code: e.target.value })} />
                  <input className="input" placeholder="จังหวัด" value={nh.province} onChange={(e) => setNh({ ...nh, province: e.target.value })} />
                  <input className="input md:col-span-2" placeholder="ประเภท/ระดับ เช่น M2 - โรงพยาบาลชุมชนแม่ข่าย" value={nh.hospitalType} onChange={(e) => setNh({ ...nh, hospitalType: e.target.value })} />
                </div>
              )}
              <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" /> ระบบจะสร้าง auto-backup ของข้อมูลปัจจุบันไว้ใน storage/backups ก่อนกู้คืนทุกครั้ง
              </div>
              <div className="flex gap-2">
                <button className="btn-outline" onClick={() => setInsp(null)}>ยกเลิก</button>
                <button className="btn-primary ml-auto" onClick={apply}><Upload size={16} /> เริ่มกู้คืนข้อมูล</button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
