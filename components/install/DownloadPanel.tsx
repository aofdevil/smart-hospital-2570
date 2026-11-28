'use client';
import { useState } from 'react';
import { Download, FileText, Printer, PackageCheck } from 'lucide-react';
import { alertError, progress, swal } from '@/lib/client/swal';
import { fileSize } from '@/lib/format';

export function DownloadPanel({ version }: { version: string }) {
  const [withTemplate, setWithTemplate] = useState(true);

  const download = async () => {
    const p = progress('กำลังเตรียมไฟล์ระบบ', 'รวบรวมซอร์สโค้ด คู่มือ และแม่แบบการตั้งค่า...');
    p.update(40);
    try {
      const res = await fetch(`/api/distribution?template=${withTemplate ? 1 : 0}`);
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `HTTP ${res.status}`);
      const blob = await res.blob();
      const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'smart-hospital-system.zip';
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
      p.close();
      swal.fire({ icon: 'success', title: 'ดาวน์โหลดไฟล์ระบบแล้ว', html: `<b>${name}</b> (${fileSize(blob.size)})<br/><small>ไม่มีรหัสผ่านฐานข้อมูล ข้อมูลการประเมิน หรือรูปหลักฐานของโรงพยาบาลนี้ติดไปด้วย</small>` });
    } catch (e) {
      p.close();
      alertError(e, 'ดาวน์โหลดไม่สำเร็จ');
    }
  };

  return (
    <section className="no-print card card-pad space-y-4">
      <div className="flex items-center gap-2 section-title"><PackageCheck size={20} /> ดาวน์โหลดไฟล์ระบบพร้อมคู่มือติดตั้ง (เวอร์ชัน {version})</div>
      <p className="muted">
        สำหรับส่งต่อให้โรงพยาบาลอื่นติดตั้งใช้งาน — ไฟล์ .zip ประกอบด้วยซอร์สโค้ดระบบ เกณฑ์ สธ. 2570 (189 ข้อ) คู่มือติดตั้ง สคริปต์ช่วยติดตั้ง และไฟล์ service
        <b> ไม่มี</b> รหัสผ่านฐานข้อมูล (.env) ข้อมูลการประเมิน หรือรูปหลักฐานของโรงพยาบาลนี้
      </p>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" className="h-4 w-4 accent-primary-700" checked={withTemplate} onChange={(e) => setWithTemplate(e.target.checked)} />
        แนบแม่แบบการตั้งค่า (ธีมสี รูปแบบเอกสาร/สไลด์ เกณฑ์การรับรอง) — โรงพยาบาลปลายทางนำไป Restore แบบ &quot;ตั้งเป็นโรงพยาบาลใหม่&quot; ได้
      </label>
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" onClick={download}><Download size={17} /> ดาวน์โหลดไฟล์ระบบ (.zip)</button>
        <a className="btn-outline" href="/api/distribution?guide=1"><FileText size={17} /> ดาวน์โหลดคู่มือ (.md)</a>
        <button className="btn-outline" onClick={() => window.print()}><Printer size={17} /> พิมพ์ / บันทึกคู่มือเป็น PDF</button>
      </div>
    </section>
  );
}
